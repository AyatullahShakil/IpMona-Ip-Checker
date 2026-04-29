from fastapi import FastAPI, APIRouter, Request, Response
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import time
import io
import random
import asyncio
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'velocity_check')]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== Models ====================

class IPInfoResponse(BaseModel):
    ip: str
    isp: Optional[str] = None
    org: Optional[str] = None
    asn: Optional[str] = None
    country: Optional[str] = None
    country_code: Optional[str] = None
    region: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timezone: Optional[str] = None
    proxy: Optional[bool] = False
    hosting: Optional[bool] = False
    mobile: Optional[bool] = False
    connection_type: Optional[str] = None
    fraud_score: Optional[int] = 0
    risk_level: Optional[str] = "Low"
    risk_summary: Optional[str] = None

class IPLookupRequest(BaseModel):
    ip: str

class SpeedTestResult(BaseModel):
    download_speed: Optional[float] = None
    upload_speed: Optional[float] = None
    latency: Optional[float] = None
    isp: Optional[str] = None

class PingResponse(BaseModel):
    timestamp: float
    server_time: float

class UploadResponse(BaseModel):
    bytes_received: int
    elapsed_ms: float
    speed_mbps: float

# ==================== Helper Functions ====================

def get_client_ip(request: Request) -> str:
    """Extract real client IP from request headers."""
    # Check X-Forwarded-For first (common in proxies/load balancers)
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        # Take the first IP in the chain (original client)
        return forwarded_for.split(",")[0].strip()
    
    # Check X-Real-IP
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    
    # Fall back to direct connection
    return request.client.host if request.client else "unknown"

def get_client_port(request: Request) -> int:
    """Extract client's source port from request."""
    # The client port is available in request.client.port
    return request.client.port if request.client and request.client.port else 0

def calculate_risk_score(ip_data: dict) -> tuple:
    """Calculate a fraud/risk score based on IP data indicators."""
    score = 0
    factors = []
    
    # Proxy detection
    if ip_data.get("proxy", False):
        score += 30
        factors.append("Proxy connection detected")
    
    # Hosting/datacenter detection
    if ip_data.get("hosting", False):
        score += 25
        factors.append("Datacenter/hosting IP detected")
    
    # Mobile connection (slightly lower risk for mobile)
    if ip_data.get("mobile", False):
        score -= 5
    
    # VPN indicators from ASN
    asn_str = ip_data.get("as", "") or ""
    vpn_keywords = ["vpn", "proxy", "tunnel", "anonymo", "private", "hide"]
    for keyword in vpn_keywords:
        if keyword in asn_str.lower():
            score += 20
            factors.append("VPN-related ASN detected")
            break
    
    # ISP-based scoring
    isp = (ip_data.get("isp", "") or "").lower()
    hosting_keywords = ["hosting", "cloud", "server", "datacenter", "digital ocean", "aws", "azure", "google cloud", "linode", "vultr", "hetzner"]
    for keyword in hosting_keywords:
        if keyword in isp:
            score += 15
            factors.append("Hosting provider ISP detected")
            break
    
    # Clamp score
    score = max(0, min(100, score))
    
    # Determine risk level
    if score <= 20:
        level = "Low"
        summary = f"Low Risk - Your IP has a low risk score. Users on this IP address are likely clean. We have not seen abusive behavior from this IP address."
    elif score <= 50:
        level = "Medium"
        summary = f"Medium Risk - Your IP has a moderate risk score. Some indicators suggest this IP could be associated with proxy or hosting services."
    else:
        level = "High"
        summary = f"High Risk - Your IP has a high risk score. Multiple risk indicators detected including potential proxy or datacenter usage."
    
    if factors:
        summary += " Factors: " + "; ".join(factors) + "."
    else:
        summary += " No significant risk factors detected."
    
    return score, level, summary

def determine_connection_type(ip_data: dict) -> str:
    """Determine connection type from IP data."""
    if ip_data.get("mobile", False):
        return "Mobile"
    elif ip_data.get("hosting", False):
        return "Hosting/Datacenter"
    elif ip_data.get("proxy", False):
        return "Proxy"
    else:
        return "Residential/Business"

def is_private_ip(ip: str) -> bool:
    """Check if an IP is private/local."""
    private_prefixes = ["127.", "10.", "192.168.", "172.16.", "172.17.", "172.18.",
                        "172.19.", "172.20.", "172.21.", "172.22.", "172.23.",
                        "172.24.", "172.25.", "172.26.", "172.27.", "172.28.",
                        "172.29.", "172.30.", "172.31.", "0.", "::1", "localhost"]
    return any(ip.startswith(p) for p in private_prefixes)

async def fetch_ip_info(ip: str = None) -> dict:
    """Fetch IP information from ip-api.com."""
    # If IP is private/local, let ip-api auto-detect the public IP
    if ip and is_private_ip(ip):
        ip = None
    url = f"http://ip-api.com/json/{ip}" if ip else "http://ip-api.com/json/"
    params = {
        "fields": "status,message,query,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,proxy,hosting,mobile"
    }
    
    async with httpx.AsyncClient(timeout=10.0) as client_http:
        response = await client_http.get(url, params=params)
        data = response.json()
    
    if data.get("status") == "fail":
        return {"error": data.get("message", "Failed to fetch IP info"), "ip": ip or "unknown"}
    
    # Calculate risk
    fraud_score, risk_level, risk_summary = calculate_risk_score(data)
    connection_type = determine_connection_type(data)
    
    # Log timezone for debugging
    tz = data.get("timezone", "Unknown")
    logger.info(f"Timezone from ip-api: '{tz}' (type: {type(tz).__name__}, length: {len(str(tz))})")
    
    result = {
        "ip": data.get("query", ip or "unknown"),
        "isp": data.get("isp", "Unknown"),
        "org": data.get("org", "Unknown"),
        "asn": data.get("as", "Unknown"),
        "country": data.get("country", "Unknown"),
        "country_code": data.get("countryCode", ""),
        "region": data.get("regionName", "Unknown"),
        "city": data.get("city", "Unknown"),
        "zip": data.get("zip", ""),
        "latitude": data.get("lat", 0),
        "longitude": data.get("lon", 0),
        "timezone": tz,
        "proxy": data.get("proxy", False),
        "hosting": data.get("hosting", False),
        "mobile": data.get("mobile", False),
        "connection_type": connection_type,
        "fraud_score": fraud_score,
        "risk_level": risk_level,
        "risk_summary": risk_summary,
    }
    
    return result

# ==================== IP Endpoints ====================

@api_router.get("/ip/self")
async def get_self_ip(request: Request):
    """Get IP information for the requesting client."""
    client_ip = get_client_ip(request)
    client_port = get_client_port(request)
    logger.info(f"IP self lookup for: {client_ip}:{client_port}")
    
    ip_info = await fetch_ip_info(client_ip)
    
    # Add client port to the response
    ip_info["remote_port"] = client_port
    
    # Store in MongoDB
    try:
        doc = {
            **ip_info,
            "lookup_type": "self",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        await db.ip_lookups.insert_one(doc)
    except Exception as e:
        logger.error(f"Failed to store IP lookup: {e}")
    
    return ip_info

@api_router.get("/ip/lookup")
async def lookup_ip(ip: str, request: Request):
    """Look up information for a specific IP address."""
    logger.info(f"IP lookup for: {ip}")
    
    ip_info = await fetch_ip_info(ip)
    
    # Store in MongoDB
    try:
        doc = {
            **ip_info,
            "lookup_type": "manual",
            "queried_by": get_client_ip(request),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        await db.ip_lookups.insert_one(doc)
    except Exception as e:
        logger.error(f"Failed to store IP lookup: {e}")
    
    return ip_info

@api_router.get("/ip/history")
async def get_lookup_history():
    """Get recent IP lookup history."""
    try:
        history = await db.ip_lookups.find(
            {}, {"_id": 0}
        ).sort("timestamp", -1).limit(20).to_list(20)
        return {"history": history}
    except Exception as e:
        logger.error(f"Failed to fetch history: {e}")
        return {"history": []}

@api_router.get("/dns/browserleaks")
async def get_dns_from_browserleaks(request: Request):
    """
    Fetch real DNS resolver IPs from browserleaks.com by running their DNS test.
    Returns actual browser DNS servers with country info.
    """
    client_ip = get_client_ip(request)
    
    try:
        import subprocess
        import json
        import re
        
        logger.info(f"Running browserleaks DNS test for client {client_ip}")
        
        # Use playwright to run browserleaks.com/dns test
        playwright_script = """
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    await page.goto('https://browserleaks.com/dns', { waitUntil: 'networkidle', timeout: 30000 });
    
    // Wait for DNS test to complete (up to 20 seconds)
    await page.waitForTimeout(15000);
    
    // Extract DNS server data from the page
    const dnsServers = await page.evaluate(() => {
      const container = document.querySelector('#dns-container');
      if (!container) return [];
      
      const rows = container.querySelectorAll('tr');
      const servers = [];
      
      rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 3) {
          const ipCell = cells[0];
          const ispCell = cells[1];
          const locationCell = cells[2];
          
          const ipLink = ipCell.querySelector('a');
          const flagImg = ipCell.querySelector('img');
          
          if (ipLink && flagImg) {
            const ip = ipLink.textContent.trim();
            const isp = ispCell.textContent.trim();
            const location = locationCell.textContent.trim();
            const flagSrc = flagImg.src;
            const countryCode = flagSrc.match(/\\/flags\\/([A-Z]{2})\\.png/)?.[1] || '';
            
            servers.push({
              ip: ip,
              isp: isp,
              location: location,
              country_code: countryCode
            });
          }
        }
      });
      
      return servers;
    });
    
    console.log(JSON.stringify({ success: true, dns_servers: dnsServers }));
    
  } catch (error) {
    console.log(JSON.stringify({ success: false, error: error.message }));
  } finally {
    await browser.close();
  }
})();
"""
        
        # Write script to temp file
        import tempfile
        with tempfile.NamedTemporaryFile(mode='w', suffix='.js', delete=False) as f:
            f.write(playwright_script)
            script_path = f.name
        
        # Run playwright script
        result = subprocess.run(
            ['node', script_path],
            capture_output=True,
            text=True,
            timeout=40
        )
        
        # Clean up temp file
        import os
        os.unlink(script_path)
        
        if result.returncode == 0:
            # Parse output
            output_lines = result.stdout.strip().split('\n')
            for line in output_lines:
                if line.startswith('{'):
                    data = json.loads(line)
                    if data.get('success') and data.get('dns_servers'):
                        dns_servers = data['dns_servers']
                        
                        # Enhance with country names
                        enhanced_servers = []
                        for server in dns_servers[:10]:  # Limit to top 10
                            # Parse location to get country name
                            location_parts = server['location'].split(',')
                            country_name = location_parts[0].strip() if location_parts else 'Unknown'
                            
                            enhanced_servers.append({
                                'ip': server['ip'],
                                'isp': server['isp'],
                                'country': country_name,
                                'country_code': server['country_code']
                            })
                        
                        return {
                            'success': True,
                            'dns_servers': enhanced_servers,
                            'total_found': len(dns_servers)
                        }
        
        # If we get here, something went wrong
        logger.error(f"Browserleaks DNS test failed: {result.stderr}")
        return {
            'success': False,
            'error': 'DNS test failed',
            'dns_servers': []
        }
        
    except Exception as e:
        logger.error(f"Browserleaks DNS detection error: {e}")
        return {
            'success': False,
            'error': str(e),
            'dns_servers': []
        }
async def detect_browser_dns(request: Request):
    """
    Proxy to whoer.net's DNS finder service to detect actual browser DNS.
    This endpoint acts as a proxy to ab.dns-finder.com while adding proper headers.
    """
    client_ip = get_client_ip(request)
    
    try:
        # Call whoer.net's DNS finder service
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Referer': 'https://whoer.net/',
            'Origin': 'https://whoer.net',
            'Accept': 'application/json, text/plain, */*'
        }
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            dns_response = await client.get('https://ab.dns-finder.com/meta/dr', headers=headers)
            dns_data = dns_response.json()
        
        logger.info(f"DNS finder response for {client_ip}: {dns_data}")
        
        # Parse and return DNS server info
        if dns_data:
            return {
                "success": True,
                "raw_data": dns_data,
                "client_ip": client_ip
            }
        
        return {
            "success": False,
            "client_ip": client_ip,
            "error": "No DNS data returned"
        }
        
    except Exception as e:
        logger.error(f"DNS browser detection error: {e}")
        return {
            "success": False,
            "client_ip": client_ip,
            "error": str(e)
        }
async def detect_dns_resolver(request: Request):
    """
    Detect the client's DNS resolver using edns.ip-api.com service.
    Makes multiple queries to detect DNS leaks (multiple resolvers).
    Returns DNS server IP(s) with geolocation for leak detection.
    """
    client_ip = get_client_ip(request)
    
    try:
        import random
        import string
        
        # Make 3 DNS queries to detect potential leaks
        dns_servers_map = {}  # Use dict to deduplicate by IP
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            # Make 3 parallel queries with different random subdomains
            for _ in range(3):
                try:
                    # Generate random 32-char subdomain for edns.ip-api.com
                    random_subdomain = ''.join(random.choices(string.ascii_lowercase + string.digits, k=32))
                    edns_url = f"http://{random_subdomain}.edns.ip-api.com/json"
                    
                    logger.info(f"Detecting DNS for client {client_ip} via {edns_url}")
                    
                    # Fetch DNS resolver info from edns.ip-api.com
                    edns_response = await client.get(edns_url)
                    edns_data = edns_response.json()
                    
                    # Parse DNS resolver info from response
                    if edns_data.get("dns"):
                        dns_obj = edns_data["dns"]
                        dns_ip = dns_obj.get("ip", "Unknown")
                        
                        # Only process if we haven't seen this DNS IP before
                        if dns_ip != "Unknown" and dns_ip not in dns_servers_map:
                            # Fetch full geo info for the DNS IP
                            try:
                                dns_geo_info = await fetch_ip_info(dns_ip)
                                dns_servers_map[dns_ip] = {
                                    "ip": dns_ip,
                                    "name": dns_geo_info.get("isp", dns_obj.get("isp", dns_geo_info.get("org", "Unknown DNS"))),
                                    "country": dns_geo_info.get("country", dns_obj.get("country", "Unknown")),
                                    "country_code": dns_geo_info.get("country_code", dns_obj.get("countryCode", "")),
                                    "isp": dns_geo_info.get("isp", dns_obj.get("isp", ""))
                                }
                            except:
                                # Fallback to edns data only
                                dns_servers_map[dns_ip] = {
                                    "ip": dns_ip,
                                    "name": dns_obj.get("isp", dns_obj.get("org", "Unknown DNS")),
                                    "country": dns_obj.get("country", "Unknown"),
                                    "country_code": dns_obj.get("countryCode", ""),
                                    "isp": dns_obj.get("isp", "")
                                }
                except Exception as query_error:
                    logger.warning(f"Single DNS query failed: {query_error}")
                    continue
        
        # Convert dict to list
        dns_servers = list(dns_servers_map.values())
        
        # Get client's IP info for comparison
        client_info = await fetch_ip_info(client_ip)
        
        return {
            "client_ip": client_ip,
            "client_country": client_info.get("country_code", "Unknown"),
            "client_country_name": client_info.get("country", "Unknown"),
            "dns_servers": dns_servers,
            "method": "edns_detection",
            "queries_made": 3
        }
        
    except Exception as e:
        logger.error(f"DNS detection error: {e}")
        return {
            "client_ip": client_ip,
            "client_country": "Unknown",
            "client_country_name": "Unknown",
            "dns_servers": [],
            "error": str(e)
        }

@api_router.post("/dns/lookup")
async def dns_lookup_check(request: Request, domains: list = None):
    """
    Backend endpoint to help detect DNS resolver.
    Client sends domains to query, we log and return info.
    """
    client_ip = get_client_ip(request)
    body = await request.json()
    
    # In production, this would coordinate with authoritative DNS to detect resolver
    # For now, return client IP country as fallback
    try:
        client_info = await fetch_ip_info(client_ip)
        return {
            "client_ip": client_ip,
            "client_country": client_info.get("country_code", "Unknown"),
            "detected_dns": []
        }
    except:
        return {"client_ip": client_ip, "detected_dns": []}

# ==================== Speed Test Endpoints - REMOVED ====================
# Speed test functionality has been removed per user request

# ==================== General Endpoints ====================

@api_router.get("/")
async def root():
    return {"message": "IpMona API", "version": "1.0.0"}

# Include the router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
