import { useState, useEffect, useCallback } from "react";
import "@/App.css";
import "@/modern/modern.css";
import axios from "axios";
import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { IPInfoCards } from "@/components/IPInfoCards";
import { LocationPanel } from "@/components/LocationPanel";
import { NetworkPanel } from "@/components/NetworkPanel";
import { RiskScorePanel } from "@/components/RiskScorePanel";
import { Footer } from "@/components/Footer";
import { Toaster } from "@/components/ui/sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuroraBackground } from "@/modern/AuroraBackground";
import { ModernHero } from "@/modern/ModernHero";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [isDark, setIsDark] = useState(true);
  const [isModern, setIsModern] = useState(() => {
    try {
      return localStorage.getItem("vc_modern_mode") === "1";
    } catch {
      return false;
    }
  });
  const [ipData, setIpData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchIp, setSearchIp] = useState("");
  const [searching, setSearching] = useState(false);
  const [dnsServers, setDnsServers] = useState([]);
  const [dnsLoading, setDnsLoading] = useState(true);
  const [sunriseSunset, setSunriseSunset] = useState(null);

  // Toggle modern UI mode + persist
  // Key UX rule: whenever Modern UI is being turned ON while the site is in
  // light mode, dark mode is force-applied FIRST (synchronously on the DOM)
  // so the user never sees a light→dark flash mid-transition.
  const toggleModern = useCallback(() => {
    setIsModern((prev) => {
      const next = !prev;
      const root = document.documentElement;

      if (next) {
        // 1) Force dark BEFORE adding modern-mode class → single repaint, no flash
        if (!root.classList.contains("dark")) {
          root.classList.add("dark");
          try { localStorage.setItem("theme", "dark"); } catch { /* ignore */ }
          setIsDark(true);
        }
        root.classList.add("modern-mode");
      } else {
        root.classList.remove("modern-mode");
      }

      try { localStorage.setItem("vc_modern_mode", next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  // Apply/remove `modern-mode` class on <html> (safety net for initial mount
  // or any external state change). Also ensures dark mode is active whenever
  // modern mode is active.
  useEffect(() => {
    const root = document.documentElement;
    if (isModern) {
      if (!root.classList.contains("dark")) {
        root.classList.add("dark");
        try { localStorage.setItem("theme", "dark"); } catch { /* ignore */ }
        setIsDark(true);
      }
      root.classList.add("modern-mode");
    } else {
      root.classList.remove("modern-mode");
    }
    return () => root.classList.remove("modern-mode");
  }, [isModern]);

  // Request high entropy User-Agent Client Hints for accurate OS detection
  useEffect(() => {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      navigator.userAgentData.getHighEntropyValues([
        'platform',
        'platformVersion',
        'architecture',
        'model',
        'uaFullVersion'
      ]).then(ua => {
        console.log('User-Agent Client Hints:', ua);
      }).catch(err => {
        console.warn('Failed to get high entropy UA hints:', err);
      });
    }
  }, []);

  // Scroll to top on page load/reload and prevent browser scroll restoration
  useEffect(() => {
    // Disable browser's automatic scroll restoration
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    // Scroll to top immediately
    window.scrollTo(0, 0);
  }, []);

  // Fetch Sunrise/Sunset based on IP location
  useEffect(() => {
    if (!ipData || !ipData.latitude || !ipData.longitude) {
      setSunriseSunset(null);
      return;
    }

    const fetchSunriseSunset = async () => {
      try {
        const response = await axios.get(
          `https://api.sunrise-sunset.org/json?lat=${ipData.latitude}&lng=${ipData.longitude}&formatted=0`
        );
        
        if (response.data.status === 'OK') {
          const results = response.data.results;
          
          // Convert UTC times to IP location timezone
          const ipTimezone = ipData.timezone || 'UTC';
          
          const sunriseUTC = new Date(results.sunrise);
          const sunsetUTC = new Date(results.sunset);
          
          const formatTime = (date) => {
            return date.toLocaleTimeString('en-US', {
              timeZone: ipTimezone,
              hour: '2-digit',
              minute: '2-digit',
              hour12: true
            });
          };
          
          setSunriseSunset({
            sunrise: formatTime(sunriseUTC),
            sunset: formatTime(sunsetUTC),
            sunriseUTC: results.sunrise,
            sunsetUTC: results.sunset
          });
          
          console.log('✓ Sunrise/Sunset fetched:', {
            sunrise: formatTime(sunriseUTC),
            sunset: formatTime(sunsetUTC)
          });
        }
      } catch (error) {
        console.error('Failed to fetch sunrise/sunset:', error);
        setSunriseSunset(null);
      }
    };

    fetchSunriseSunset();
  }, [ipData?.latitude, ipData?.longitude, ipData?.timezone]);

  // DNS Detection - Using BrowserLeaks method
  useEffect(() => {
    if (!ipData) {
      setDnsLoading(false);
      return;
    }

    const detectDNS = async () => {
      try {
        setDnsLoading(true);
        
        console.log("Starting DNS leak test via BrowserLeaks method...");
        
        // Generate random subdomain (12 chars)
        const generateRandomSubdomain = () => {
          const chars = "abcdefghijkmnopqrstuvwyz0123456789";
          let subdomain = "";
          
          if (window.crypto && window.crypto.getRandomValues) {
            const randomBytes = new Uint8Array(12);
            window.crypto.getRandomValues(randomBytes);
            for (let i = 0; i < 12; i++) {
              subdomain += chars[randomBytes[i] % chars.length];
            }
          } else {
            for (let i = 0; i < 12; i++) {
              subdomain += chars[Math.floor(Math.random() * chars.length)];
            }
          }
          
          return subdomain;
        };
        
        // Generate queries
        const queries = [];
        for (let i = 0; i < 10; i++) {  // Use 10 queries instead of 50 for faster results
          const subdomain = generateRandomSubdomain();
          const domain = i % 2 === 0 ? "dns4.browserleaks.net" : "dns6.browserleaks.org";
          queries.push(`https://${subdomain}.${domain}`);
        }
        
        console.log("Generated DNS query subdomains:", queries);
        
        // Make parallel fetch requests
        const detectedServers = {};
        const fetchPromises = queries.slice(0, 5).map(async (url) => {
          try {
            const response = await fetch(url);
            const data = await response.json();
            
            console.log("DNS response from", url, ":", data);
            
            // Merge detected servers
            for (const ip in data) {
              if (ip !== "error" && !detectedServers[ip]) {
                detectedServers[ip] = data[ip];
              }
            }
          } catch (e) {
            console.log("DNS query failed:", url, e.message);
          }
        });
        
        await Promise.all(fetchPromises);
        
        // Parse results
        if (Object.keys(detectedServers).length > 0) {
          const serversList = [];
          
          for (const ip in detectedServers) {
            const info = detectedServers[ip];
            // Format: [country_code, location, isp]
            serversList.push({
              ip: ip,
              country_code: info[0] || '',
              country: info[1] ? info[1].split(',')[0].trim() : 'Unknown',
              isp: info[2] || 'Unknown',
              name: info[2] || 'Unknown DNS'
            });
          }
          
          setDnsServers(serversList);
          console.log(`✓ Detected ${serversList.length} DNS servers:`, serversList);
        } else {
          // Fallback
          console.log("⚠ No DNS servers detected, using ISP fallback");
          setDnsServers([{
            ip: null,
            name: `${ipData.isp}`,
            country: ipData.country,
            country_code: ipData.country_code,
            isp: ipData.isp
          }]);
        }
      } catch (e) {
        console.error("DNS detection error:", e);
        // Fallback
        setDnsServers([{
          ip: null,
          name: `${ipData.isp || 'Unknown'}`,
          country: ipData.country,
          country_code: ipData.country_code,
          isp: ipData.isp
        }]);
      }
      
      setDnsLoading(false);
    };

    detectDNS();
  }, [ipData?.ip]);

  // Theme toggle
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const dark = saved ? saved === "dark" : true;
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  // Fetch own IP data
  const fetchSelfIP = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`${API}/ip/self`);
      setIpData(response.data);
    } catch (e) {
      console.error("Failed to fetch IP data:", e);
      setError("Failed to fetch your IP information. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Lookup specific IP
  const lookupIP = useCallback(async (ip) => {
    if (!ip || !ip.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const response = await axios.get(`${API}/ip/lookup`, { params: { ip: ip.trim() } });
      if (response.data.error) {
        setError(response.data.error);
      } else {
        setIpData(response.data);
      }
    } catch (e) {
      console.error("Failed to lookup IP:", e);
      setError("Failed to lookup IP address. Please check the format and try again.");
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    fetchSelfIP();
  }, [fetchSelfIP]);

  const handleSearch = (ip) => {
    setSearchIp(ip);
    lookupIP(ip);
  };

  return (
    <div className="min-h-screen bg-background relative noise-overlay flex flex-col">
      {/* Classic hero gradient (hidden in modern mode via CSS) */}
      <div className="hero-gradient fixed inset-0 pointer-events-none" />
      {/* Modern aurora background (only mounted when active) */}
      {isModern && <AuroraBackground />}

      <div className="relative z-10 flex-1">
        <Header
          isDark={isDark}
          toggleTheme={toggleTheme}
          searchIp={searchIp}
          setSearchIp={setSearchIp}
          onSearch={handleSearch}
          searching={searching}
          onScanSelf={fetchSelfIP}
          isModern={isModern}
          toggleModern={toggleModern}
        />

        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-8 pt-6">
          {/* Error Alert */}
          {error && (
            <div
              data-testid="global-error-alert"
              className="mb-6 p-4 rounded-[var(--radius)] bg-destructive/10 border border-destructive/20 text-destructive flex items-center justify-between"
            >
              <span className="text-sm">{error}</span>
              <button
                data-testid="retry-button"
                onClick={fetchSelfIP}
                className="ml-4 text-sm font-medium underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* Hero: IP + Speedometer */}
          <section className="mb-6">
            {isModern ? (
              <ModernHero
                ipData={ipData}
                loading={loading}
                dnsServers={dnsServers}
                dnsLoading={dnsLoading}
                sunriseSunset={sunriseSunset}
              />
            ) : (
              <HeroSection
                ipData={ipData}
                loading={loading}
                dnsServers={dnsServers}
                dnsLoading={dnsLoading}
                sunriseSunset={sunriseSunset}
              />
            )}
          </section>

          {/* IP Info Cards */}
          <section className="mb-6">
            <IPInfoCards ipData={ipData} loading={loading} dnsServers={dnsServers} dnsLoading={dnsLoading} />
          </section>

          {/* Risk Score + Location + Network */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
            <RiskScorePanel ipData={ipData} loading={loading} />
            <LocationPanel ipData={ipData} loading={loading} />
            <NetworkPanel ipData={ipData} loading={loading} />
          </section>

          {/* Tab Navigation Section */}
          <section className="mb-8">
            <Tabs defaultValue="extended" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6 h-auto gap-1 p-1">
                <TabsTrigger
                  value="extended"
                  className="text-[10px] sm:text-xs md:text-sm px-1.5 sm:px-2.5 md:px-3 py-2 md:py-1.5 whitespace-normal sm:whitespace-nowrap leading-tight text-center min-w-0"
                >
                  <span className="sm:hidden">Extended</span>
                  <span className="hidden sm:inline">Extended Version</span>
                </TabsTrigger>
                <TabsTrigger
                  value="fingerprint"
                  className="text-[10px] sm:text-xs md:text-sm px-1.5 sm:px-2.5 md:px-3 py-2 md:py-1.5 whitespace-normal sm:whitespace-nowrap leading-tight text-center min-w-0"
                >
                  <span className="sm:hidden">Fingerprint</span>
                  <span className="hidden sm:inline">Browser Fingerprint</span>
                </TabsTrigger>
                <TabsTrigger
                  value="display"
                  className="text-[10px] sm:text-xs md:text-sm px-1.5 sm:px-2.5 md:px-3 py-2 md:py-1.5 whitespace-normal sm:whitespace-nowrap leading-tight text-center min-w-0"
                >
                  <span className="sm:hidden">Display</span>
                  <span className="hidden sm:inline">Display Information</span>
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="extended" className="space-y-6">
                {/* IP ADDRESS & LOCATION - Side by side on desktop */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* IP ADDRESS Section */}
                  <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                    <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                      <div className="w-1 h-6 bg-primary rounded-full"></div>
                      IP ADDRESS
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Hostname</span>
                        <span className="text-sm font-medium text-right">{ipData?.ip || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Reversed</span>
                        <span className="text-sm font-medium text-right">{ipData?.ip ? ipData.ip.split('.').reverse().join('.') : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Mail server</span>
                        <span className="text-sm font-medium text-right">N/A</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">IP range</span>
                        <span className="text-sm font-medium text-right">{ipData?.ip ? ipData.ip.split('.').slice(0, 3).join('.') + '.0/24' : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">ISP</span>
                        <span className="text-sm font-medium text-right">{ipData?.isp || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Organization</span>
                        <span className="text-sm font-medium text-right">{ipData?.org || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">AS Organization</span>
                        <span className="text-sm font-medium text-right">{ipData?.org || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">AS Number</span>
                        <span className="text-sm font-medium text-right">{ipData?.asn || 'Unknown'}</span>
                      </div>
                    </div>
                  </div>

                  {/* TIME Section */}
                  <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                    <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                      <div className="w-1 h-6 bg-primary rounded-full"></div>
                      TIME
                    </h3>
                    <div className="space-y-3">
                      {(() => {
                        // Get timezones
                        const ipTimezone = ipData?.timezone || 'UTC';
                        const systemTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
                        
                        // Check if timezones match
                        const timezonesMatch = ipTimezone.toLowerCase() === systemTimezone.toLowerCase();
                        const bgColor = timezonesMatch ? 'bg-green-500/30' : 'bg-red-500/30';
                        
                        // Format dates in different timezones
                        const now = new Date();
                        const localTime = now.toLocaleString('en-US', { timeZone: ipTimezone, dateStyle: 'full', timeStyle: 'long' });
                        const systemTime = now.toLocaleString('en-US', { timeZone: systemTimezone, dateStyle: 'full', timeStyle: 'long' });
                        
                        // Check DST
                        const isDST = now.getTimezoneOffset() < new Date(now.getFullYear(), 0, 1).getTimezoneOffset();
                        
                        return (
                          <>
                            <div className={`space-y-3 rounded-lg p-2 ${bgColor}`}>
                              <div className="flex justify-between items-start py-2 border-b border-border/20">
                                <span className="text-xs text-muted-foreground uppercase tracking-wider">Zone</span>
                                <span className="text-sm font-medium text-right">{ipTimezone}</span>
                              </div>
                              <div className="flex justify-between items-start py-2 border-b border-border/20">
                                <span className="text-xs text-muted-foreground uppercase tracking-wider">Local</span>
                                <span className="text-sm font-medium text-right">{localTime}</span>
                              </div>
                              <div className="flex justify-between items-start py-2">
                                <span className="text-xs text-muted-foreground uppercase tracking-wider">System</span>
                                <span className="text-sm font-medium text-right">{systemTime} ({systemTimezone})</span>
                              </div>
                            </div>
                            <div className="flex justify-between items-start py-2 border-b border-border/20">
                              <span className="text-xs text-muted-foreground uppercase tracking-wider">UTC</span>
                              <span className="text-sm font-medium text-right">{now.toUTCString()}</span>
                            </div>
                            <div className="flex justify-between items-start py-2 border-b border-border/20">
                              <span className="text-xs text-muted-foreground uppercase tracking-wider">GMT</span>
                              <span className="text-sm font-medium text-right">{now.toGMTString()}</span>
                            </div>
                            <div className="flex justify-between items-start py-2 border-b border-border/20">
                              <span className="text-xs text-muted-foreground uppercase tracking-wider">DST</span>
                              <span className="text-sm font-medium text-right">{isDST ? 'Yes' : 'No'}</span>
                            </div>
                            <div className="flex justify-between items-start py-2 border-b border-border/20">
                              <span className="text-xs text-muted-foreground uppercase tracking-wider">Sunrise</span>
                              <span className="text-sm font-medium text-right">
                                {sunriseSunset?.sunrise || 'N/A'}
                              </span>
                            </div>
                            <div className="flex justify-between items-start py-2">
                              <span className="text-xs text-muted-foreground uppercase tracking-wider">Sunset</span>
                              <span className="text-sm font-medium text-right">
                                {sunriseSunset?.sunset || 'N/A'}
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* LOCATION & INTERACTIVE DETECTION - Side by side with equal width */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* LOCATION Section */}
                  <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                    <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                      <div className="w-1 h-6 bg-primary rounded-full"></div>
                      LOCATION
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Country</span>
                        <span className="text-sm font-medium text-right">{ipData?.country || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Continent</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const countryCode = ipData?.country_code;
                            if (!countryCode) return 'Unknown';
                            
                            // Comprehensive continent mapping by country code
                            const continentMap = {
                              // Asia
                              'AF': 'Asia', 'AM': 'Asia', 'AZ': 'Asia', 'BH': 'Asia', 'BD': 'Asia', 'BT': 'Asia', 
                              'BN': 'Asia', 'KH': 'Asia', 'CN': 'Asia', 'GE': 'Asia', 'HK': 'Asia', 'IN': 'Asia',
                              'ID': 'Asia', 'IR': 'Asia', 'IQ': 'Asia', 'IL': 'Asia', 'JP': 'Asia', 'JO': 'Asia',
                              'KZ': 'Asia', 'KW': 'Asia', 'KG': 'Asia', 'LA': 'Asia', 'LB': 'Asia', 'MO': 'Asia',
                              'MY': 'Asia', 'MV': 'Asia', 'MN': 'Asia', 'MM': 'Asia', 'NP': 'Asia', 'KP': 'Asia',
                              'OM': 'Asia', 'PK': 'Asia', 'PS': 'Asia', 'PH': 'Asia', 'QA': 'Asia', 'SA': 'Asia',
                              'SG': 'Asia', 'KR': 'Asia', 'LK': 'Asia', 'SY': 'Asia', 'TW': 'Asia', 'TJ': 'Asia',
                              'TH': 'Asia', 'TL': 'Asia', 'TR': 'Asia', 'TM': 'Asia', 'AE': 'Asia', 'UZ': 'Asia',
                              'VN': 'Asia', 'YE': 'Asia',
                              
                              // Europe
                              'AL': 'Europe', 'AD': 'Europe', 'AT': 'Europe', 'BY': 'Europe', 'BE': 'Europe', 'BA': 'Europe',
                              'BG': 'Europe', 'HR': 'Europe', 'CY': 'Europe', 'CZ': 'Europe', 'DK': 'Europe', 'EE': 'Europe',
                              'FI': 'Europe', 'FR': 'Europe', 'DE': 'Europe', 'GR': 'Europe', 'HU': 'Europe', 'IS': 'Europe',
                              'IE': 'Europe', 'IT': 'Europe', 'XK': 'Europe', 'LV': 'Europe', 'LI': 'Europe', 'LT': 'Europe',
                              'LU': 'Europe', 'MK': 'Europe', 'MT': 'Europe', 'MD': 'Europe', 'MC': 'Europe', 'ME': 'Europe',
                              'NL': 'Europe', 'NO': 'Europe', 'PL': 'Europe', 'PT': 'Europe', 'RO': 'Europe', 'RU': 'Europe',
                              'SM': 'Europe', 'RS': 'Europe', 'SK': 'Europe', 'SI': 'Europe', 'ES': 'Europe', 'SE': 'Europe',
                              'CH': 'Europe', 'UA': 'Europe', 'GB': 'Europe', 'VA': 'Europe',
                              
                              // North America
                              'AG': 'North America', 'BS': 'North America', 'BB': 'North America', 'BZ': 'North America',
                              'CA': 'North America', 'CR': 'North America', 'CU': 'North America', 'DM': 'North America',
                              'DO': 'North America', 'SV': 'North America', 'GD': 'North America', 'GT': 'North America',
                              'HT': 'North America', 'HN': 'North America', 'JM': 'North America', 'MX': 'North America',
                              'NI': 'North America', 'PA': 'North America', 'KN': 'North America', 'LC': 'North America',
                              'VC': 'North America', 'TT': 'North America', 'US': 'North America',
                              
                              // South America
                              'AR': 'South America', 'BO': 'South America', 'BR': 'South America', 'CL': 'South America',
                              'CO': 'South America', 'EC': 'South America', 'GY': 'South America', 'PY': 'South America',
                              'PE': 'South America', 'SR': 'South America', 'UY': 'South America', 'VE': 'South America',
                              
                              // Africa
                              'DZ': 'Africa', 'AO': 'Africa', 'BJ': 'Africa', 'BW': 'Africa', 'BF': 'Africa', 'BI': 'Africa',
                              'CM': 'Africa', 'CV': 'Africa', 'CF': 'Africa', 'TD': 'Africa', 'KM': 'Africa', 'CG': 'Africa',
                              'CD': 'Africa', 'CI': 'Africa', 'DJ': 'Africa', 'EG': 'Africa', 'GQ': 'Africa', 'ER': 'Africa',
                              'ET': 'Africa', 'GA': 'Africa', 'GM': 'Africa', 'GH': 'Africa', 'GN': 'Africa', 'GW': 'Africa',
                              'KE': 'Africa', 'LS': 'Africa', 'LR': 'Africa', 'LY': 'Africa', 'MG': 'Africa', 'MW': 'Africa',
                              'ML': 'Africa', 'MR': 'Africa', 'MU': 'Africa', 'MA': 'Africa', 'MZ': 'Africa', 'NA': 'Africa',
                              'NE': 'Africa', 'NG': 'Africa', 'RW': 'Africa', 'ST': 'Africa', 'SN': 'Africa', 'SC': 'Africa',
                              'SL': 'Africa', 'SO': 'Africa', 'ZA': 'Africa', 'SS': 'Africa', 'SD': 'Africa', 'SZ': 'Africa',
                              'TZ': 'Africa', 'TG': 'Africa', 'TN': 'Africa', 'UG': 'Africa', 'ZM': 'Africa', 'ZW': 'Africa',
                              
                              // Oceania
                              'AU': 'Oceania', 'FJ': 'Oceania', 'KI': 'Oceania', 'MH': 'Oceania', 'FM': 'Oceania',
                              'NR': 'Oceania', 'NZ': 'Oceania', 'PW': 'Oceania', 'PG': 'Oceania', 'WS': 'Oceania',
                              'SB': 'Oceania', 'TO': 'Oceania', 'TV': 'Oceania', 'VU': 'Oceania'
                            };
                            
                            return continentMap[countryCode] || 'Unknown';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Region</span>
                        <span className="text-sm font-medium text-right">{ipData?.region || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">City</span>
                        <span className="text-sm font-medium text-right">{ipData?.city || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">ZIP</span>
                        <span className="text-sm font-medium text-right">
                          {ipData?.zip && ipData.zip.trim() !== '' ? ipData.zip : 'Not available'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Timezone</span>
                        <span className="text-sm font-medium text-right">{ipData?.timezone || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Latitude</span>
                        <span className="text-sm font-medium text-right">{ipData?.latitude || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Longitude</span>
                        <span className="text-sm font-medium text-right">{ipData?.longitude || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">AS Number</span>
                        <span className="text-sm font-medium text-right">{ipData?.asn || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">AS Organization</span>
                        <span className="text-sm font-medium text-right truncate">{ipData?.org || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Map</span>
                        <a href={`https://www.google.com/maps?q=${ipData?.latitude},${ipData?.longitude}`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline text-right">View Map</a>
                      </div>
                    </div>
                  </div>

                  {/* INTERACTIVE DETECTION Section */}
                  <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                    <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                      <div className="w-1 h-6 bg-primary rounded-full"></div>
                      INTERACTIVE DETECTION
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">OS Name</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const ua = navigator.userAgent;
                            
                            // Try using User-Agent Client Hints API for more accurate detection
                            if (navigator.userAgentData?.platform) {
                              const platform = navigator.userAgentData.platform;
                              if (platform === 'Windows') {
                                // Windows 11 detection: Check if Windows NT 10.0 with build number >= 22000
                                if (ua.includes('Windows NT 10.0')) {
                                  // Try to detect Windows 11 by checking build number or other indicators
                                  const buildMatch = ua.match(/Windows NT 10\.0.*?(\d{5,})/);
                                  if (buildMatch && parseInt(buildMatch[1]) >= 22000) {
                                    return 'Windows 11';
                                  }
                                  // Fallback: assume Windows 11 if on modern browser with NT 10.0
                                  return 'Windows 11';
                                }
                                return 'Windows';
                              }
                              if (platform === 'macOS') return 'macOS';
                              if (platform === 'Linux') return 'Linux';
                              if (platform === 'Android') return 'Android';
                              if (platform === 'iOS') return 'iOS';
                            }
                            
                            // Fallback to traditional user agent parsing
                            if (ua.includes('Windows NT 10.0')) {
                              // Assume Windows 11 for modern systems (safer default)
                              const buildMatch = ua.match(/Windows NT 10\.0.*?(\d{5,})/);
                              if (buildMatch && parseInt(buildMatch[1]) >= 22000) {
                                return 'Windows 11';
                              }
                              return 'Windows 11'; // Default to 11 for NT 10.0
                            }
                            if (ua.includes('Windows NT 6.3')) return 'Windows 8.1';
                            if (ua.includes('Windows NT 6.2')) return 'Windows 8';
                            if (ua.includes('Windows NT 6.1')) return 'Windows 7';
                            if (ua.includes('Windows')) return 'Windows';
                            if (ua.includes('Mac OS X')) {
                              const match = ua.match(/Mac OS X (\d+)[_.](\d+)[_.]?(\d+)?/);
                              if (match) return `macOS ${match[1]}.${match[2]}${match[3] ? '.' + match[3] : ''}`;
                              return 'macOS';
                            }
                            if (ua.includes('Android')) {
                              const match = ua.match(/Android (\d+\.?\d*)/);
                              return match ? `Android ${match[1]}` : 'Android';
                            }
                            if (ua.includes('iPhone') || ua.includes('iPad')) {
                              const match = ua.match(/OS (\d+)[_.](\d+)[_.]?(\d+)?/);
                              if (match) return `iOS ${match[1]}.${match[2]}${match[3] ? '.' + match[3] : ''}`;
                              return 'iOS';
                            }
                            if (ua.includes('Linux')) return 'Linux';
                            if (ua.includes('CrOS')) return 'Chrome OS';
                            return 'Unknown';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">OS Version</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const ua = navigator.userAgent;
                            
                            // Try User-Agent Client Hints for accurate version
                            if (navigator.userAgentData?.platformVersion) {
                              return navigator.userAgentData.platformVersion;
                            }
                            
                            if (ua.includes('Windows NT 10.0')) {
                              // Try to extract build number
                              const buildMatch = ua.match(/Windows NT 10\.0.*?(\d{5,})/);
                              if (buildMatch) {
                                const build = parseInt(buildMatch[1]);
                                if (build >= 22000) return `11 (Build ${build})`;
                                return `10 (Build ${build})`;
                              }
                              return '11'; // Default for NT 10.0
                            }
                            if (ua.includes('Windows NT 6.3')) return '8.1';
                            if (ua.includes('Windows NT 6.2')) return '8';
                            if (ua.includes('Windows NT 6.1')) return '7';
                            if (ua.includes('Mac OS X')) {
                              const match = ua.match(/Mac OS X (\d+_\d+_?\d*)/);
                              return match ? match[1].replace(/_/g, '.') : 'Unknown';
                            }
                            if (ua.includes('Android')) {
                              const match = ua.match(/Android (\d+\.?\d*\.?\d*)/);
                              return match ? match[1] : 'Unknown';
                            }
                            if (ua.includes('iPhone') || ua.includes('iPad')) {
                              const match = ua.match(/OS (\d+_\d+_?\d*)/);
                              return match ? match[1].replace(/_/g, '.') : 'Unknown';
                            }
                            return 'Unknown';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">OS Architecture</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const ua = navigator.userAgent.toLowerCase();
                            const platform = navigator.platform?.toLowerCase() || '';
                            
                            if (ua.includes('x64') || ua.includes('win64') || ua.includes('wow64') || 
                                ua.includes('x86_64') || ua.includes('amd64') || ua.includes('x86-64') ||
                                platform.includes('win64') || platform.includes('x86_64') || platform.includes('amd64')) {
                              return 'x64 (64-bit)';
                            }
                            if (ua.includes('i686') || ua.includes('i386') || platform.includes('win32') || platform.includes('i686')) {
                              return 'x86 (32-bit)';
                            }
                            if (ua.includes('arm') || platform.includes('arm')) {
                              return ua.includes('arm64') || ua.includes('aarch64') ? 'ARM64' : 'ARM';
                            }
                            return 'x64 (64-bit)';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Device Type</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const ua = navigator.userAgent;
                            if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) return 'Tablet';
                            if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) return 'Mobile';
                            return 'Desktop';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Device Vendor</span>
                        <span className="text-sm font-medium text-right">
                          {(() => {
                            const ua = navigator.userAgent;
                            if (ua.includes('iPhone') || ua.includes('iPad') || ua.includes('Macintosh')) return 'Apple';
                            if (ua.includes('Samsung')) return 'Samsung';
                            if (ua.includes('Huawei')) return 'Huawei';
                            if (ua.includes('Xiaomi')) return 'Xiaomi';
                            if (ua.includes('Oppo')) return 'Oppo';
                            if (ua.includes('Vivo')) return 'Vivo';
                            if (ua.includes('OnePlus')) return 'OnePlus';
                            if (ua.includes('Pixel')) return 'Google';
                            if (ua.includes('Nokia')) return 'Nokia';
                            if (ua.includes('Sony')) return 'Sony';
                            if (ua.includes('LG')) return 'LG';
                            if (ua.includes('Motorola')) return 'Motorola';
                            return navigator.vendor || 'Unknown';
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Screen Resolution</span>
                        <span className="text-sm font-medium text-right">
                          {screen.width} x {screen.height}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Color Depth</span>
                        <span className="text-sm font-medium text-right">{screen.colorDepth}-bit</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Pixel Ratio</span>
                        <span className="text-sm font-medium text-right">{window.devicePixelRatio || 1}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Touch Support</span>
                        <span className="text-sm font-medium text-right">
                          {navigator.maxTouchPoints > 0 || 'ontouchstart' in window ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">CPU Cores</span>
                        <span className="text-sm font-medium text-right">{navigator.hardwareConcurrency || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Device Memory</span>
                        <span className="text-sm font-medium text-right">
                          {navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'Unknown'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Network Type</span>
                        <span className="text-sm font-medium text-right">
                          {navigator.connection?.effectiveType || 'Unknown'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="fingerprint" className="space-y-6">
                {/* BROWSER & SCRIPTS - Side by side on desktop like Extended Version */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  {/* BROWSER Section - Left Column */}
                  <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                    <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                      <div className="w-1 h-6 bg-primary rounded-full"></div>
                      BROWSER
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">User Agent</span>
                        <span className="text-sm font-medium text-right max-w-[60%] break-words">
                          {navigator.userAgent || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Platform</span>
                        <span className="text-sm font-medium text-right">{navigator.platform || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Product</span>
                        <span className="text-sm font-medium text-right">{navigator.product || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">vendorSub</span>
                        <span className="text-sm font-medium text-right">{navigator.vendorSub || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">productSub</span>
                        <span className="text-sm font-medium text-right">{navigator.productSub || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">vendor</span>
                        <span className="text-sm font-medium text-right">{navigator.vendor || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">maxTouchPoints</span>
                        <span className="text-sm font-medium text-right">{navigator.maxTouchPoints ?? 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">hardwareConcurrency</span>
                        <span className="text-sm font-medium text-right">{navigator.hardwareConcurrency || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">cookieEnabled</span>
                        <span className="text-sm font-medium text-right">{navigator.cookieEnabled ? 'Yes' : 'No'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">appCodeName</span>
                        <span className="text-sm font-medium text-right">{navigator.appCodeName || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">appName</span>
                        <span className="text-sm font-medium text-right">{navigator.appName || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">language</span>
                        <span className="text-sm font-medium text-right">{navigator.language || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">onLine</span>
                        <span className="text-sm font-medium text-right">{navigator.onLine ? 'Yes' : 'No'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">webdriver</span>
                        <span className="text-sm font-medium text-right">{navigator.webdriver ? 'Yes' : 'No'}</span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">pdfViewerEnabled</span>
                        <span className="text-sm font-medium text-right">
                          {navigator.pdfViewerEnabled !== undefined ? (navigator.pdfViewerEnabled ? 'Yes' : 'No') : 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2 border-b border-border/20">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">deprecatedRunAdAuction</span>
                        <span className="text-sm font-medium text-right">
                          {typeof navigator.deprecatedRunAdAuction === 'function' ? 'Yes' : 'No'}
                        </span>
                      </div>
                      <div className="flex justify-between items-start py-2">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">deviceMemory</span>
                        <span className="text-sm font-medium text-right">
                          {navigator.deviceMemory ? `${navigator.deviceMemory} GB` : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column - SCRIPTS and HTTP HEADERS */}
                  <div className="space-y-6">
                    {/* SCRIPTS Section - Compact */}
                    <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm hover:shadow-md transition-shadow" style={{ paddingTop: '24px', paddingLeft: '24px', paddingRight: '24px', paddingBottom: '0px' }}>
                      <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        SCRIPTS
                      </h3>
                      <div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">JavaScript</span>
                          <span className="text-sm font-medium text-right text-green-500">Enabled</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Flash</span>
                          <span className="text-sm font-medium text-right">
                            {navigator.plugins?.namedItem?.('Shockwave Flash') ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Java</span>
                          <span className="text-sm font-medium text-right">
                            {navigator.javaEnabled?.() ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">ActiveX</span>
                          <span className="text-sm font-medium text-right">
                            {window.ActiveXObject !== undefined || 'ActiveXObject' in window ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">WebRTC</span>
                          <span className="text-sm font-medium text-right">
                            {window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">VBScript</span>
                          <span className="text-sm font-medium text-right">Disabled</span>
                        </div>
                        <div className="flex justify-between items-start pb-6 pt-2">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">AdBlock</span>
                          <span className="text-sm font-medium text-right">Unknown</span>
                        </div>
                      </div>
                    </div>

                    {/* HTTP HEADERS Section */}
                    <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                      <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        HTTP HEADERS
                      </h3>
                      <div className="space-y-3">
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Accept</span>
                          <span className="text-sm font-medium text-right max-w-[60%] break-words">
                            text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Accept-Encoding</span>
                          <span className="text-sm font-medium text-right">gzip, deflate, br</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Accept-Language</span>
                          <span className="text-sm font-medium text-right">{navigator.language || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Cache-Control</span>
                          <span className="text-sm font-medium text-right">max-age=0</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Content-Type</span>
                          <span className="text-sm font-medium text-right">text/html; charset=utf-8</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">DNT</span>
                          <span className="text-sm font-medium text-right">
                            {navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes' ? '1' : '0'}
                          </span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Host</span>
                          <span className="text-sm font-medium text-right">{window.location.host}</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Remote Address</span>
                          <span className="text-sm font-medium text-right">{ipData?.ip || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-start py-2 border-b border-border/20">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">Remote Port</span>
                          <span className="text-sm font-medium text-right">{ipData?.remote_port || '443'}</span>
                        </div>
                        <div className="flex justify-between items-start py-2">
                          <span className="text-xs text-muted-foreground uppercase tracking-wider">System Bit</span>
                          <span className="text-sm font-medium text-right">
                            {(() => {
                              const ua = navigator.userAgent.toLowerCase();
                              const platform = navigator.platform?.toLowerCase() || '';
                              
                              // Check for 64-bit indicators
                              if (ua.includes('x64') || ua.includes('win64') || ua.includes('wow64') || 
                                  ua.includes('x86_64') || ua.includes('amd64') || ua.includes('x86-64') ||
                                  platform.includes('win64') || platform.includes('x86_64') || platform.includes('amd64')) {
                                return '64-bit';
                              }
                              
                              // Check for explicit 32-bit indicators
                              if (ua.includes('i686') || ua.includes('i386') || ua.includes('x86') ||
                                  platform.includes('win32') || platform.includes('i686')) {
                                return '32-bit';
                              }
                              
                              // Default to 64-bit for modern systems (most common)
                              return '64-bit';
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
              
              <TabsContent value="display" className="space-y-6">
                {/* SCREEN Section */}
                <div className="rounded-lg border bg-card/40 backdrop-blur-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                  <h3 className="text-lg font-bold mb-4 tracking-wide flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
                    <div className="w-1 h-6 bg-primary rounded-full"></div>
                    SCREEN
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Color Depth</span>
                      <span className="text-sm font-medium text-right">{screen.colorDepth}-bit</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Pixel Depth</span>
                      <span className="text-sm font-medium text-right">{screen.pixelDepth}-bit</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Height</span>
                      <span className="text-sm font-medium text-right">{screen.height}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Width</span>
                      <span className="text-sm font-medium text-right">{screen.width}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Avail Height</span>
                      <span className="text-sm font-medium text-right">{screen.availHeight}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Avail Width</span>
                      <span className="text-sm font-medium text-right">{screen.availWidth}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Top</span>
                      <span className="text-sm font-medium text-right">{screen.availTop || 0}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Left</span>
                      <span className="text-sm font-medium text-right">{screen.availLeft || 0}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Avail Top</span>
                      <span className="text-sm font-medium text-right">{screen.availTop || 0}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Avail Left</span>
                      <span className="text-sm font-medium text-right">{screen.availLeft || 0}px</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Window Size</span>
                      <span className="text-sm font-medium text-right">
                        {window.innerWidth} x {window.innerHeight}px
                      </span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Pixel Ratio</span>
                      <span className="text-sm font-medium text-right">{window.devicePixelRatio || 1}</span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Orientation</span>
                      <span className="text-sm font-medium text-right">
                        {screen.orientation?.type || 'landscape-primary'}
                      </span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Orientation Angle</span>
                      <span className="text-sm font-medium text-right">
                        {screen.orientation?.angle ?? 0}°
                      </span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Touch Support</span>
                      <span className="text-sm font-medium text-right">
                        {navigator.maxTouchPoints > 0 || 'ontouchstart' in window ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <div className="flex justify-between items-start py-2 border-b border-border/20">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Max Touch Points</span>
                      <span className="text-sm font-medium text-right">{navigator.maxTouchPoints || 0}</span>
                    </div>
                    <div className="flex justify-between items-start py-2">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">Is Fullscreen</span>
                      <span className="text-sm font-medium text-right">
                        {document.fullscreenElement ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </section>
        </main>
      </div>

      <Footer />
      <Toaster />
    </div>
  );
}

export default App;
