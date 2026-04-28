import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Copy, Shield, ShieldAlert, Wifi, AlertTriangle, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Globe3D } from "./Globe3D";

/* ═══════════ Same privacy-check hooks used by classic hero ═══════════ */
const useBrowserPrivacyChecks = (ipData, dnsServers) => {
  const [checks, setChecks] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ipData) { setLoading(false); return; }
    const results = {
      timezoneMismatch: false,
      dnsMismatch: false,
      browserTimezone: null,
      ipTimezone: null,
    };
    try {
      const browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const ipTZ = ipData.timezone;
      results.browserTimezone = browserTZ;
      results.ipTimezone = ipTZ;
      if (browserTZ && ipTZ) {
        const aliases = {
          'asia/calcutta': 'asia/kolkata', 'asia/kolkata': 'asia/kolkata',
          'asia/saigon': 'asia/ho_chi_minh', 'asia/ho_chi_minh': 'asia/ho_chi_minh',
          'europe/kiev': 'europe/kyiv', 'europe/kyiv': 'europe/kyiv',
        };
        const b = aliases[String(browserTZ).trim().toLowerCase()] || String(browserTZ).trim().toLowerCase();
        const i = aliases[String(ipTZ).trim().toLowerCase()] || String(ipTZ).trim().toLowerCase();
        results.timezoneMismatch = b !== i;
      }
    } catch { /* noop */ }
    try {
      const dnsCountry = dnsServers?.[0]?.country_code;
      const ipCountry = ipData.country_code;
      if (dnsCountry && ipCountry) {
        results.dnsMismatch = String(dnsCountry).trim().toLowerCase() !== String(ipCountry).trim().toLowerCase();
      }
    } catch { /* noop */ }
    setChecks(results);
    setLoading(false);
  }, [ipData?.ip, dnsServers]);

  return { checks, loading };
};

const calculateSetupScore = (checks) => {
  if (!checks) return 100;
  if (checks.dnsMismatch) return 70;
  if (checks.timezoneMismatch) return 90;
  return 100;
};

/* ═══════════ Day/Night Indicator (modern style) ═══════════ */
const ModernDayNight = ({ sunriseSunset, ipData }) => {
  const [isDay, setIsDay] = useState(true);
  const [time, setTime] = useState({ t: "--:--:--", p: "" });

  useEffect(() => {
    if (!sunriseSunset || !ipData) return;
    const tick = () => {
      try {
        const tz = ipData.timezone || 'UTC';
        const now = new Date();
        const s = now.toLocaleTimeString('en-US', {
          timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
        });
        const [t, p] = s.split(' ');
        setTime({ t, p });
        const sr = new Date(sunriseSunset.sunriseUTC);
        const ss = new Date(sunriseSunset.sunsetUTC);
        setIsDay(now >= sr && now < ss);
      } catch { /* ignore */ }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sunriseSunset, ipData]);

  if (!sunriseSunset) return null;

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2 max-w-full">
      <div className={`px-2 py-1 sm:px-3 sm:py-1 rounded-full border backdrop-blur-xl flex items-center gap-1 sm:gap-1.5 ${
        isDay
          ? 'bg-amber-500/10 border-amber-500/40 shadow-[0_0_24px_rgba(245,158,11,0.25)]'
          : 'bg-indigo-500/10 border-indigo-500/40 shadow-[0_0_24px_rgba(99,102,241,0.25)]'
      }`}>
        <span className={`text-sm sm:text-base font-mono font-semibold tracking-wider whitespace-nowrap ${
          isDay ? 'text-amber-300' : 'text-indigo-300'
        }`}>{time.t}</span>
        <span className={`text-[9px] sm:text-[10px] font-bold ${
          isDay ? 'text-amber-300' : 'text-indigo-300'
        }`}>{time.p}</span>
      </div>
      <div className={`w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-full flex items-center justify-center border-2 ${
        isDay
          ? 'bg-gradient-to-br from-amber-400/20 to-rose-400/20 border-amber-400/50 shadow-[0_0_32px_rgba(245,158,11,0.4)]'
          : 'bg-gradient-to-br from-indigo-400/20 to-violet-400/20 border-indigo-400/50 shadow-[0_0_32px_rgba(99,102,241,0.4)]'
      }`}>
        {isDay
          ? <Sun className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-amber-300 animate-pulse" />
          : <Moon className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-indigo-300" />
        }
      </div>
      <div className="text-center text-[9px] sm:text-[10px] leading-tight space-y-0.5">
        <div className="flex items-center gap-1 whitespace-nowrap"><Sun className="w-2.5 h-2.5 text-amber-300 shrink-0" /><span className="text-[color:var(--mm-text-mute)]">Sunrise</span><span className="font-medium text-[color:var(--mm-text)]">{sunriseSunset.sunrise}</span></div>
        <div className="flex items-center gap-1 whitespace-nowrap"><Moon className="w-2.5 h-2.5 text-indigo-300 shrink-0" /><span className="text-[color:var(--mm-text-mute)]">Sunset</span><span className="font-medium text-[color:var(--mm-text)]">{sunriseSunset.sunset}</span></div>
      </div>
    </div>
  );
};

/* ═══════════ Risk GIF (reuses the protected one) ═══════════ */
const ModernRiskGif = ({ ipData, sizeClass = "w-36 h-36 sm:w-40 sm:h-40 lg:w-44 lg:h-44", className = "" }) => {
  const [gif, setGif] = useState(null);
  useEffect(() => {
    if (ipData && ipData.fraud_score !== undefined && ipData.fraud_score > 0) {
      setGif("/frontend/src/components/Resources/Risk.gif");
    } else {
      setGif(null);
    }
  }, [ipData]);

  if (!gif) return null;
  return (
    <div
      className={`relative select-none shrink-0 ${sizeClass} ${className}`}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{ filter: "drop-shadow(0 0 22px rgba(244,63,94,0.35))" }}
    >
      <img
        src={gif}
        alt="Security Risk Indicator"
        draggable="false"
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        className="w-full h-full object-contain select-none pointer-events-none"
        style={{ WebkitUserDrag: 'none', WebkitUserSelect: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }}
      />
      <div
        className="absolute inset-0"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
      />
    </div>
  );
};

/* ═══════════ IP Setup Score (modern) ═══════════ */
const ModernSetupScore = ({ ipData, dnsServers, dnsLoading }) => {
  const { checks, loading } = useBrowserPrivacyChecks(ipData, dnsServers);
  const ready = !loading && !dnsLoading && checks;
  const score = ready ? calculateSetupScore(checks) : 100;

  const scoreGrad =
    score >= 90 ? 'from-emerald-400 via-cyan-400 to-emerald-400' :
    score >= 70 ? 'from-amber-400 via-yellow-300 to-amber-400' :
    score >= 50 ? 'from-orange-400 via-rose-400 to-orange-400' :
                  'from-rose-500 via-red-500 to-rose-500';
  const scoreText =
    score >= 90 ? 'text-emerald-300' :
    score >= 70 ? 'text-amber-300' :
    score >= 50 ? 'text-orange-300' :
                  'text-rose-400';

  if (!ipData) return null;

  return (
    <div className="relative rounded-2xl p-4 overflow-hidden modern-hero-card">
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[color:var(--mm-violet)]" />
          <span className="text-sm font-semibold tracking-wide">IP SETUP SCORE</span>
        </div>
        {ready && (
          <div className="flex items-center gap-3">
            {/* Debug info - show comparison details */}
            <div className="text-[9px] text-white/60 space-y-0.5 text-right font-mono leading-tight">
              <div>
                TZ:<span className={checks.timezoneMismatch ? "text-rose-400" : "text-emerald-400"}>
                  {checks.timezoneMismatch ? "✗" : "✓"}
                </span>{" "}
                DNS:<span className={checks.dnsMismatch ? "text-rose-400" : "text-emerald-400"}>
                  {checks.dnsMismatch ? "✗" : "✓"}
                </span>
              </div>
              <div className="text-[8px] text-white/40">
                B:{checks.browserTimezone} | I:{checks.ipTimezone}
              </div>
            </div>
            <span className={`text-2xl font-bold tabular-nums ${scoreText}`} style={{ fontFamily: "var(--font-display)" }}>
              {score}%
            </span>
          </div>
        )}
      </div>
      {(!ready) ? (
        <Skeleton className="h-2 w-full rounded-full" />
      ) : (
        <>
          <div className="relative h-2 bg-white/5 rounded-full overflow-hidden">
            <div
              key={score}
              className={`h-full rounded-full bg-gradient-to-r ${scoreGrad}`}
              style={{
                '--target-width': `${score}%`,
                width: '0%',
                animation: 'progressFill 1.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                boxShadow: '0 0 18px rgba(34,211,238,0.45)',
              }}
            />
          </div>
          {(checks.timezoneMismatch || checks.dnsMismatch) && (
            <div className="mt-3 flex items-center gap-3">
              {checks.dnsMismatch && (
                <span className="flex items-center gap-1.5 text-xs text-rose-400 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> DNS
                </span>
              )}
              {checks.timezoneMismatch && (
                <span className="flex items-center gap-1.5 text-xs text-rose-400 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> Timezone
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ═══════════════════ MODERN HERO SECTION ═══════════════════ */
export const ModernHero = ({ ipData, loading, dnsServers, dnsLoading, sunriseSunset }) => {
  const copyIP = () => {
    if (!ipData?.ip) return;
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(ipData.ip)
          .then(() => toast.success("IP copied!"))
          .catch(() => toast.error("Copy failed"));
      } else {
        toast.error("Copy not supported");
      }
    } catch {
      toast.error("Copy failed");
    }
  };

  const hasRiskGif = !!(ipData && ipData.fraud_score !== undefined && ipData.fraud_score > 0);

  return (
    <>
      <div className="modern-hero-card rounded-2xl overflow-hidden relative">
        {/* Badges */}
        {!loading && ipData && (
          <div className="px-5 pt-5 flex items-center gap-2 flex-wrap">
            <Badge data-testid="connection-type-badge" variant="outline" className="text-xs">
              <Wifi className="w-3 h-3 mr-1" />{ipData.connection_type || "Unknown"}
            </Badge>
            {ipData.proxy ? (
              <Badge data-testid="vpn-badge" className="text-xs bg-rose-500/20 text-rose-200 border-rose-500/40">
                <ShieldAlert className="w-3 h-3 mr-1" />VPN / Proxy
              </Badge>
            ) : (
              <Badge data-testid="vpn-badge" variant="outline" className="text-xs bg-emerald-500/10 text-emerald-300 border-emerald-500/40">
                <Shield className="w-3 h-3 mr-1" />No VPN
              </Badge>
            )}
            {ipData.isp && <Badge data-testid="speedtest-isp-name" variant="secondary" className="text-xs">{ipData.isp}</Badge>}
          </div>
        )}

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_auto] gap-4 lg:gap-6 items-center px-5 pb-5 pt-4" style={{ minHeight: "260px" }}>
          {/* LEFT: IP info (flex with inline GIF on mobile/tablet only) */}
          <div className="flex items-center gap-3 sm:gap-4 min-h-[180px] lg:min-h-[200px]">
            <div className="flex flex-col justify-center flex-1 min-w-0">
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-12 w-72" />
                  <Skeleton className="h-4 w-40" />
                </div>
              ) : ipData ? (
                <>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Shield className="w-3.5 h-3.5 text-[color:var(--mm-violet)]" />
                    <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[color:var(--mm-text-mute)]">
                      Your Public IP
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1
                      data-testid="detected-ip-value"
                      className="text-2xl sm:text-2xl md:text-3xl lg:text-5xl font-bold tracking-tight whitespace-nowrap leading-[1.05]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {ipData.ip}
                    </h1>
                    <Button
                      data-testid="copy-ip-button"
                      variant="ghost"
                      size="icon"
                      onClick={copyIP}
                      className="h-8 w-8 rounded-md shrink-0 text-[color:var(--mm-text-dim)] hover:text-[color:var(--mm-text)] hover:bg-white/10"
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <p data-testid="detected-isp-value" className="text-sm font-medium mt-1 text-[color:var(--mm-text-dim)] truncate">
                    {ipData.isp || "Unknown ISP"}
                  </p>
                  <p className="text-xs mt-0.5 text-[color:var(--mm-text-mute)]">
                    {ipData.city && ipData.city !== "Unknown" ? `${ipData.city}, ` : ""}{ipData.country || "Unknown"}
                    {ipData.country_code && (
                      <img
                        data-testid="country-flag"
                        src={`https://flagcdn.com/w40/${ipData.country_code.toLowerCase()}.png`}
                        alt={ipData.country_code}
                        className="inline-block ml-1.5 h-3.5 w-5 rounded-sm ring-1 ring-white/15 align-middle"
                      />
                    )}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[color:var(--mm-text-dim)]">Unable to detect IP</p>
              )}
            </div>

            {/* INLINE GIF (mobile + tablet only) — hidden on desktop where it sits in the center column */}
            {hasRiskGif && (
              <ModernRiskGif
                ipData={ipData}
                className="lg:hidden"
                sizeClass="w-16 h-16 xs:w-20 xs:h-20 sm:w-24 sm:h-24 md:w-32 md:h-32"
              />
            )}
          </div>

          {/* CENTER: Day/Night + (desktop-only GIF) */}
          <div className="flex items-center justify-center gap-4 sm:gap-6 min-h-[180px] lg:min-h-[200px]">
            <ModernDayNight sunriseSunset={sunriseSunset} ipData={ipData} />
            {hasRiskGif && (
              <ModernRiskGif
                ipData={ipData}
                className="hidden lg:flex"
                sizeClass="lg:w-44 lg:h-44"
              />
            )}
          </div>

          {/* RIGHT: 3D Globe */}
          <div className="modern-hero-globe">
            <Globe3D latitude={ipData?.latitude} longitude={ipData?.longitude} />
          </div>
        </div>
      </div>

      {/* Setup Score below */}
      {!loading && ipData && (
        <div className="mt-4">
          <ModernSetupScore ipData={ipData} dnsServers={dnsServers} dnsLoading={dnsLoading} />
        </div>
      )}
    </>
  );
};
