import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Copy, Shield, ShieldAlert, Wifi, AlertTriangle, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const BACKEND = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND}/api`;

/* ═══════════════════════════ CANVAS GLOBE ═══════════════════════════ */
const CanvasGlobe = () => {
  const ref = useRef(null);
  const anim = useRef(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d");
    const fit = () => {
      const d = Math.min(devicePixelRatio || 1, 2), r = c.getBoundingClientRect();
      c.width = r.width * d; c.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    fit(); window.addEventListener("resize", fit);
    const N = 200, pts = [];
    for (let i = 0; i < N; i++) {
      const p = Math.acos(-1 + 2 * i / N), th = Math.sqrt(N * Math.PI) * p;
      pts.push({ x: Math.sin(p) * Math.cos(th), y: Math.sin(p) * Math.sin(th), z: Math.cos(p) });
    }
    const edges = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++)
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y, pts[i].z - pts[j].z) < 0.55) edges.push([i, j]);
    let t = 0;
    const loop = () => {
      t += 0.003; const r = c.getBoundingClientRect(), w = r.width, h = r.height;
      const cx = w / 2, cy = h / 2, rad = Math.min(w, h) * 0.48; ctx.clearRect(0, 0, w, h);
      const cY = Math.cos(t), sY = Math.sin(t), cX = Math.cos(t * .2), sX = Math.sin(t * .2);
      const pr = pts.map(p => {
        const x2 = p.x * cY - p.z * sY, z2 = p.x * sY + p.z * cY;
        const y3 = p.y * cX - z2 * sX, z3 = p.y * sX + z2 * cX, sc = 1 / (3 - z3);
        return { x: cx + x2 * rad * sc, y: cy + y3 * rad * sc, z: z3, sc };
      });
      edges.forEach(([i, j]) => {
        const a = pr[i], b = pr[j], op = Math.max(0, Math.min(.35, (a.z + b.z + 2) * .09));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(34,211,238,${op})`; ctx.lineWidth = .7; ctx.stroke();
      });
      pr.sort((a, b) => a.z - b.z).forEach(p => {
        const op = Math.max(.1, (p.z + 1) * .55), sz = Math.max(1, p.sc * 2.2);
        ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, 6.283); ctx.fillStyle = `rgba(52,211,153,${op})`; ctx.fill();
        if (p.z > 0.2) {
          ctx.beginPath(); ctx.arc(p.x, p.y, sz + 1.5, 0, 6.283);
          ctx.fillStyle = `rgba(34,211,238,${op * 0.2})`; ctx.fill();
        }
      });
      anim.current = requestAnimationFrame(loop);
    };
    loop();
    return () => { window.removeEventListener("resize", fit); cancelAnimationFrame(anim.current); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full opacity-80" />;
};

/* ═══════════ IP SETUP SCORE - Browser Privacy Checks ═══════════ */
const useBrowserPrivacyChecks = (ipData, dnsServers) => {
  const [checks, setChecks] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ipData) {
      setLoading(false);
      return;
    }

    const runPrivacyChecks = async () => {
      const results = {
        timezoneMismatch: false,
        dnsMismatch: false,
        dnsCountry: null,
        browserTimezone: null,
        ipTimezone: null,
      };

      // 1. Check timezone - EXPLICIT comparison with alias handling
      try {
        const browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const ipTZ = ipData.timezone;
        
        results.browserTimezone = browserTZ;
        results.ipTimezone = ipTZ;
        
        // Default: assume match (no penalty)
        results.timezoneMismatch = false;
        
        if (browserTZ && ipTZ) {
          const browser = String(browserTZ).trim().toLowerCase();
          const ip = String(ipTZ).trim().toLowerCase();
          
          // Timezone aliases - some timezones have multiple valid names
          const timezoneAliases = {
            'asia/calcutta': 'asia/kolkata',
            'asia/kolkata': 'asia/kolkata',
            'asia/saigon': 'asia/ho_chi_minh',
            'asia/ho_chi_minh': 'asia/ho_chi_minh',
            'europe/kiev': 'europe/kyiv',
            'europe/kyiv': 'europe/kyiv',
            'america/buenos_aires': 'america/argentina/buenos_aires',
            'america/argentina/buenos_aires': 'america/argentina/buenos_aires',
            'pacific/ponape': 'pacific/pohnpei',
            'pacific/pohnpei': 'pacific/pohnpei',
            'pacific/truk': 'pacific/chuuk',
            'pacific/chuuk': 'pacific/chuuk',
            'asia/ulan_bator': 'asia/ulaanbaatar',
            'asia/ulaanbaatar': 'asia/ulaanbaatar'
          };
          
          // Normalize timezones using aliases
          const normalizedBrowser = timezoneAliases[browser] || browser;
          const normalizedIp = timezoneAliases[ip] || ip;
          
          // EXPLICIT: If they match, no deduction. If they don't match, deduct 10%
          if (normalizedBrowser === normalizedIp) {
            results.timezoneMismatch = false; // MATCH: No deduction
            console.log("✅ Timezone MATCH:", normalizedBrowser, "===", normalizedIp);
          } else {
            results.timezoneMismatch = true;  // NO MATCH: Deduct 10%
            console.log("❌ Timezone MISMATCH:", normalizedBrowser, "!==", normalizedIp);
          }
        }
      } catch (e) {
        console.error("Timezone check error:", e);
        results.timezoneMismatch = false;
      }

      // 2. Check DNS country - EXPLICIT comparison
      try {
        const dnsCountry = dnsServers?.[0]?.country_code;
        const ipCountry = ipData.country_code;
        
        results.dnsCountry = dnsCountry;
        
        // Default: assume match (no penalty)
        results.dnsMismatch = false;
        
        if (dnsCountry && ipCountry) {
          const dns = String(dnsCountry).trim().toLowerCase();
          const ip = String(ipCountry).trim().toLowerCase();
          
          // EXPLICIT: If they match, no deduction. If they don't match, deduct 30%
          if (dns === ip) {
            results.dnsMismatch = false; // MATCH: No deduction
            console.log("✅ DNS MATCH:", dns, "===", ip);
          } else {
            results.dnsMismatch = true;  // NO MATCH: Deduct 30%
            console.log("❌ DNS MISMATCH:", dns, "!==", ip);
          }
        }
      } catch (e) {
        console.error("DNS check error:", e);
        results.dnsMismatch = false;
      }

      console.log("=== FINAL CHECK RESULTS ===");
      console.log("Browser Timezone:", results.browserTimezone);
      console.log("IP Timezone:", results.ipTimezone);
      console.log("Timezone Mismatch:", results.timezoneMismatch);
      console.log("DNS Country:", results.dnsCountry);
      console.log("IP Country:", ipData.country_code);
      console.log("DNS Mismatch:", results.dnsMismatch);
      console.log("==========================");
      
      // Alert for debugging
      if (results.timezoneMismatch && results.browserTimezone && results.ipTimezone) {
        const browser = String(results.browserTimezone).trim().toLowerCase();
        const ip = String(results.ipTimezone).trim().toLowerCase();
        console.warn(`⚠️ TIMEZONE MISMATCH DETECTED!`);
        console.warn(`Browser: "${browser}" (${browser.length} chars)`);
        console.warn(`IP: "${ip}" (${ip.length} chars)`);
        console.warn(`Equal: ${browser === ip}`);
      }

      setChecks(results);
      setLoading(false);
    };

    setLoading(true);
    runPrivacyChecks();
  }, [ipData?.ip, dnsServers]);

  return { checks, loading };
};

const calculateSetupScore = (checks) => {
  if (!checks) return { score: 100, penalties: [] };

  let score = 100;
  const penalties = [];

  console.log("🎯 Score Calculation:");
  console.log("  timezoneMismatch:", checks.timezoneMismatch);
  console.log("  dnsMismatch:", checks.dnsMismatch);

  // DNS mismatch: -30% (priority)
  if (checks.dnsMismatch === true) {
    score = score - 30;
    penalties.push({ reason: "DNS location differs", points: -30 });
    console.log("  → DNS mismatch: -30% → Score:", score);
  } 
  // Timezone mismatch: -10% (only if DNS matches)
  else if (checks.timezoneMismatch === true) {
    score = score - 10;
    penalties.push({ reason: "Timezone mismatch", points: -10 });
    console.log("  → Timezone mismatch: -10% → Score:", score);
  }
  else {
    console.log("  → No issues → Score:", score);
  }

  console.log("  ✅ Final Score:", score);
  return { score, penalties };
};

/* ═══════════ WAVEFORM VISUALIZATION ═══════════ */
const Waveform = ({ score }) => {
  const bars = 80; // Number of bars in waveform
  
  // Generate random heights for waveform bars (simulate audio wave)
  const getBarHeight = (index) => {
    // Create varied heights using sine wave + randomness
    const base = Math.abs(Math.sin(index * 0.1)) * 60 + 20;
    const random = Math.random() * 20;
    return Math.min(100, base + random);
  };

  // Color based on score
  const getColor = () => {
    if (score >= 90) return "#22c55e"; // Green
    if (score >= 70) return "#eab308"; // Yellow
    if (score >= 50) return "#f97316"; // Orange
    return "#ef4444"; // Red
  };

  return (
    <div className="relative w-full h-32 flex items-center justify-center overflow-hidden rounded-lg"
         style={{ 
           backgroundColor: getColor(),
           opacity: 0.9
         }}>
      {/* Waveform bars */}
      <div className="absolute inset-0 flex items-end justify-around gap-[1px] px-2">
        {Array.from({ length: bars }).map((_, i) => {
          const height = getBarHeight(i);
          return (
            <div
              key={i}
              className="flex-1 rounded-t-sm transition-all duration-300"
              style={{
                height: `${height}%`,
                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                minWidth: '2px',
                maxWidth: '4px'
              }}
            />
          );
        })}
      </div>
      
      {/* Score percentage overlay */}
      <div className="relative z-10 text-white text-4xl font-bold drop-shadow-lg"
           style={{ fontFamily: "var(--font-display)" }}>
        {score}%
      </div>
    </div>
  );
};

/* ═══════════ IP SETUP SCORE DISPLAY (Simple waveform style) ═══════════ */
const IPSetupScore = ({ ipData, dnsServers, dnsLoading }) => {
  const { checks, loading: checksLoading } = useBrowserPrivacyChecks(ipData, dnsServers);
  
  // Wait for BOTH checks to complete AND DNS detection to finish
  const loading = checksLoading || dnsLoading;
  
  // Only calculate score when NOT loading
  const { score } = (!loading && checks) ? calculateSetupScore(checks) : { score: 100 };

  if (!ipData) return null;

  // Determine color based on score
  const getScoreColor = (score) => {
    if (score >= 90) return 'bg-gradient-to-r from-emerald-500 to-green-500';
    if (score >= 70) return 'bg-gradient-to-r from-yellow-500 to-amber-500';
    if (score >= 50) return 'bg-gradient-to-r from-orange-500 to-orange-600';
    return 'bg-gradient-to-r from-red-500 to-red-600';
  };

  const getScoreTextColor = (score) => {
    if (score >= 90) return 'text-emerald-400';
    if (score >= 70) return 'text-yellow-400';
    if (score >= 50) return 'text-orange-400';
    return 'text-red-400';
  };

  return (
    <div className="p-4 rounded-lg border border-border/30 bg-card/30">
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <span className="text-sm font-semibold">IP Setup Score</span>
        </div>
        {/* Only show score after loading completes */}
        {!loading && checks && (
          <div className="flex items-center gap-3">
            {/* Debug info - show comparison details */}
            <div className="text-[9px] text-muted-foreground space-y-0.5 text-right leading-tight">
              <div>TZ:{checks.timezoneMismatch ? "✗" : "✓"} DNS:{checks.dnsMismatch ? "✗" : "✓"}</div>
              <div className="text-[8px]">
                B:{checks.browserTimezone} | I:{checks.ipTimezone}
              </div>
            </div>
            <span className={`text-xl font-bold ${getScoreTextColor(score)} tabular-nums`}>
              {score}%
            </span>
          </div>
        )}
      </div>

      {/* Show skeleton while loading - don't show any score */}
      {loading || !checks ? (
        <Skeleton className="h-2 w-full rounded-full" />
      ) : (
        <>
          {/* Animated Progress Bar - only renders after checks complete */}
          <div className="relative w-full h-2 bg-muted/20 rounded-full overflow-hidden">
            <div 
              key={score} // Force re-render and animation restart when score changes
              className={`h-full ${getScoreColor(score)} rounded-full shadow-lg`}
              style={{ 
                '--target-width': `${score}%`,
                width: '0%',
                animation: 'progressFill 1.5s ease-out forwards'
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
            </div>
          </div>

          {/* Issues Summary - Show both DNS and Timezone if detected */}
          {(checks.timezoneMismatch || checks.dnsMismatch) && (
            <div className="mt-3 flex items-center gap-4">
              {checks.dnsMismatch && (
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                  <p className="text-xs font-medium text-red-500">DNS</p>
                </div>
              )}
              {checks.timezoneMismatch && (
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                  <p className="text-xs font-medium text-red-500">Timezone</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ═══════════════════ DAY/NIGHT INDICATOR ═══════════════════ */
const DayNightIndicator = ({ sunriseSunset, ipData }) => {
  const [isDaytime, setIsDaytime] = useState(true);
  const [currentTime, setCurrentTime] = useState({ time: '', period: '' });

  useEffect(() => {
    if (!sunriseSunset || !ipData) return;

    const checkDayNight = () => {
      try {
        // Get current time in IP's timezone
        const ipTimezone = ipData.timezone || 'UTC';
        const now = new Date();
        
        // Format time as 12-hour format with AM/PM
        const timeString = now.toLocaleTimeString('en-US', {
          timeZone: ipTimezone,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        });
        
        // Split time and AM/PM
        const [time, period] = timeString.split(' ');
        setCurrentTime({ time, period });
        
        // Parse sunrise and sunset times (they're in IP's timezone already)
        const sunriseTime = new Date(sunriseSunset.sunriseUTC);
        const sunsetTime = new Date(sunriseSunset.sunsetUTC);
        
        // Check if current time is between sunrise and sunset
        const isDay = now >= sunriseTime && now < sunsetTime;
        setIsDaytime(isDay);
      } catch (error) {
        console.error('Error checking day/night:', error);
        setIsDaytime(true); // Default to day
      }
    };

    checkDayNight();
    // Update every second for the clock
    const interval = setInterval(checkDayNight, 1000);
    return () => clearInterval(interval);
  }, [sunriseSunset, ipData]);

  if (!sunriseSunset) return null;

  return (
    <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2 max-w-full">
      {/* Live Clock - 12-hour format with AM/PM */}
      <div className="relative">
        <div className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-full backdrop-blur-sm border flex items-center gap-1 sm:gap-1.5 ${
          isDaytime 
            ? 'bg-yellow-500/10 border-yellow-500/30' 
            : 'bg-blue-500/10 border-blue-500/30'
        }`}>
          <span className={`text-sm sm:text-lg font-mono font-semibold tracking-wider whitespace-nowrap ${
            isDaytime ? 'text-yellow-600 dark:text-yellow-400' : 'text-blue-600 dark:text-blue-400'
          }`}>
            {currentTime.time}
          </span>
          <span className={`text-[9px] sm:text-xs font-bold ${
            isDaytime ? 'text-yellow-600 dark:text-yellow-400' : 'text-blue-600 dark:text-blue-400'
          }`}>
            {currentTime.period}
          </span>
        </div>
      </div>

      {/* Sun or Moon Icon */}
      <div className={`relative flex items-center justify-center w-12 h-12 sm:w-20 sm:h-20 rounded-full transition-all duration-500 ${
        isDaytime 
          ? 'bg-gradient-to-br from-yellow-400/20 to-orange-400/20 border-2 border-yellow-500/40 shadow-lg shadow-yellow-500/20' 
          : 'bg-gradient-to-br from-blue-400/20 to-indigo-400/20 border-2 border-blue-500/40 shadow-lg shadow-blue-500/20'
      }`}>
        {isDaytime ? (
          <Sun className="w-6 h-6 sm:w-10 sm:h-10 text-yellow-500 animate-pulse" />
        ) : (
          <Moon className="w-6 h-6 sm:w-10 sm:h-10 text-blue-400" />
        )}
      </div>

      {/* Sunrise and Sunset Times */}
      <div className="flex flex-col items-center gap-0.5 text-xs">
        <div className="flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
          <Sun className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-yellow-500 shrink-0" />
          <span className="text-muted-foreground text-[9px] sm:text-xs">Sunrise:</span>
          <span className="font-medium text-[9px] sm:text-xs">{sunriseSunset.sunrise}</span>
        </div>
        <div className="flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
          <Moon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-400 shrink-0" />
          <span className="text-muted-foreground text-[9px] sm:text-xs">Sunset:</span>
          <span className="font-medium text-[9px] sm:text-xs">{sunriseSunset.sunset}</span>
        </div>
      </div>
    </div>
  );
};

const RiskIndicatorGif = ({ ipData }) => {
  const [selectedGif, setSelectedGif] = useState(null);

  // GIF URL - transparent background
  const gifUrls = [
    "/frontend/src/components/Resources/Risk.gif"
  ];

  // Set GIF when component mounts or ipData changes
  useEffect(() => {
    // Only set GIF if fraud_score is greater than 0
    if (ipData && ipData.fraud_score !== undefined && ipData.fraud_score > 0) {
      if (gifUrls.length > 0) {
        const randomIndex = Math.floor(Math.random() * gifUrls.length);
        setSelectedGif(gifUrls[randomIndex]);
      }
    } else {
      setSelectedGif(null);
    }
  }, [ipData]);

  // Only show if fraud_score > 0
  if (!ipData || ipData.fraud_score === undefined || ipData.fraud_score <= 0 || !selectedGif) {
    return null;
  }

  return (
    <div className="flex items-center justify-center shrink-0">
      <div
        className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center select-none"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      >
        <img
          src={selectedGif}
          alt="Security Risk Indicator"
          draggable="false"
          onDragStart={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          className="w-full h-full object-contain select-none pointer-events-none"
          style={{
            WebkitUserDrag: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
            WebkitTouchCallout: 'none',
          }}
        />
        {/* Transparent overlay to block right-click / long-press / drag on top of the image */}
        <div
          className="absolute inset-0"
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
};

/* ═══════════════════ HERO SECTION ═══════════════════ */
export const HeroSection = ({ ipData, loading, dnsServers, dnsLoading, sunriseSunset }) => {
  const [showDayNight, setShowDayNight] = useState(true);

  // Only alternate if there IS a risk GIF to show (fraud_score > 0).
  // If fraud_score is 0 or undefined, keep Day/Night visible permanently.
  const hasRiskGif = !!(ipData && ipData.fraud_score !== undefined && ipData.fraud_score > 0);

  // Alternate between day/night indicator and GIF every 10 seconds on mobile
  useEffect(() => {
    if (!hasRiskGif) {
      // No GIF to show → lock to Day/Night and skip the interval entirely
      setShowDayNight(true);
      return;
    }

    const interval = setInterval(() => {
      setShowDayNight(prev => !prev);
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [hasRiskGif]);
  const copyIP = () => {
    if (!ipData?.ip) return;
    try {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(ipData.ip).then(() => toast.success("IP copied!")).catch(() => fb(ipData.ip));
      else fb(ipData.ip);
    } catch { fb(ipData.ip); }
  };
  const fb = t => {
    const el = document.createElement("textarea"); el.value = t; el.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(el); el.select();
    try { document.execCommand("copy"); toast.success("IP copied!"); } catch { toast.error("Copy failed"); }
    document.body.removeChild(el);
  };

  return (
    <>
      <div className="rounded-[var(--radius-lg)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-2)] overflow-hidden h-full">
        {/* ── Badges ── */}
        {!loading && ipData && (
        <div className="px-4 sm:px-6 pt-4 flex items-center gap-2 flex-wrap">
          <Badge data-testid="connection-type-badge" variant="outline" className="text-xs">
            <Wifi className="w-3 h-3 mr-1" />{ipData.connection_type || "Unknown"}
          </Badge>
          {ipData.proxy ? (
            <Badge data-testid="vpn-badge" className="text-xs bg-red-500/90 text-white border-red-600 hover:bg-red-500/80">
              <ShieldAlert className="w-3 h-3 mr-1" />VPN / Proxy
            </Badge>
          ) : (
            <Badge data-testid="vpn-badge" variant="outline" className="text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
              <Shield className="w-3 h-3 mr-1" />No VPN
            </Badge>
          )}
          {ipData.isp && <Badge data-testid="speedtest-isp-name" variant="secondary" className="text-xs">{ipData.isp}</Badge>}
        </div>
      )}

      {/* ── Responsive Layout: IP | Visuals (Day/Night + GIF/Globe) | Globe (desktop) ── */}
      <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_auto] items-stretch gap-0" style={{ minHeight: '200px' }}>
        {/* LEFT: IP info */}
        <div className="px-3 sm:px-6 pr-2 sm:pr-4 py-5 flex flex-col justify-center min-h-[200px]">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
          ) : ipData ? (
            <>
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <Shield className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Your Public IP</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 data-testid="detected-ip-value" className="text-xl sm:text-2xl md:text-2xl lg:text-4xl font-bold tracking-tight whitespace-nowrap leading-tight"
                    style={{ fontFamily: "var(--font-display)" }}>
                    {ipData.ip}
                  </h1>
                  <Button data-testid="copy-ip-button" variant="ghost" size="icon" onClick={copyIP}
                    className="h-7 w-7 rounded-md shrink-0">
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <p data-testid="detected-isp-value" className="text-sm text-muted-foreground font-medium mt-0.5">
                  {ipData.isp || "Unknown ISP"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {ipData.city && ipData.city !== "Unknown" ? `${ipData.city}, ` : ""}{ipData.country || "Unknown"}
                  {ipData.country_code && (
                    <img data-testid="country-flag"
                      src={`https://flagcdn.com/w40/${ipData.country_code.toLowerCase()}.png`}
                      alt={ipData.country_code}
                      className="inline-block ml-1.5 h-3.5 w-5 rounded-sm ring-1 ring-white/10 align-middle" />
                  )}
                </p>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">Unable to detect IP</p>
          )}
        </div>

        {/* MOBILE ONLY (<sm): Alternating Day/Night ↔ GIF every 10 seconds */}
        <div
          data-testid="mobile-alternating-display"
          className="sm:hidden relative flex items-center justify-center px-1 py-3 w-[140px] xs:w-[160px] min-w-[140px]"
          style={{ minHeight: '200px' }}
        >
          <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-1000 ${
            showDayNight ? 'opacity-100 z-10' : 'opacity-0 z-0'
          }`}>
            <DayNightIndicator sunriseSunset={sunriseSunset} ipData={ipData} />
          </div>
          <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-1000 ${
            !showDayNight ? 'opacity-100 z-10' : 'opacity-0 z-0'
          }`}>
            <RiskIndicatorGif ipData={ipData} />
          </div>
        </div>

        {/* TABLET & DESKTOP (sm+): Day/Night + (GIF if risk) + (Globe inline when no risk on tablet) */}
        <div className="hidden sm:flex py-5 px-3 md:px-4 lg:px-6 items-center justify-center gap-3 md:gap-4 lg:gap-6 min-h-[200px] h-[200px]">
          <DayNightIndicator sunriseSunset={sunriseSunset} ipData={ipData} />
          {hasRiskGif && <RiskIndicatorGif ipData={ipData} />}
          {/* Tablet inline globe (only when no Risk GIF) — hidden on desktop because desktop has its own globe cell */}
          {!hasRiskGif && (
            <div className="relative overflow-hidden w-64 md:w-72 h-[200px] lg:hidden shrink-0">
              <CanvasGlobe />
            </div>
          )}
        </div>

        {/* DESKTOP ONLY (lg+): Full-size Globe cell */}
        <div className="hidden lg:block relative overflow-hidden w-80 h-[200px]">
          <CanvasGlobe />
        </div>
      </div>
    </div>

    {/* IP Setup Score - Separate section BELOW the hero card */}
    {!loading && ipData && (
      <div className="mt-4">
        <IPSetupScore ipData={ipData} dnsServers={dnsServers} dnsLoading={dnsLoading} />
      </div>
    )}
  </>
  );
};
