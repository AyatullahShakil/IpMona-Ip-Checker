import { Search, Wifi, Moon, Sun, ScanLine, Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Header = ({ isDark, toggleTheme, searchIp, setSearchIp, onSearch, searching, onScanSelf, isModern, toggleModern }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener ? mq.addEventListener("change", update) : mq.addListener(update);
    return () => {
      mq.removeEventListener ? mq.removeEventListener("change", update) : mq.removeListener(update);
    };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch(searchIp);
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/70 border-b border-border/50">
      <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
          {/* Logo / Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <Wifi className="w-4 h-4 text-primary" />
            </div>
            <span
              className="text-lg font-semibold tracking-tight hidden sm:block"
              style={{ fontFamily: "var(--font-display)" }}
            >
              IpMona
            </span>
          </div>

          {/* IP Lookup Command Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0 max-w-md"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                data-testid="ip-lookup-input"
                type="text"
                placeholder={isMobile ? "IP address" : "Enter IP address (e.g., 8.8.8.8)"}
                value={searchIp}
                onChange={(e) => setSearchIp(e.target.value)}
                className="pl-9 pr-2 bg-card/40 backdrop-blur-xl border-border/50 rounded-[var(--radius)] h-9 w-full"
              />
            </div>
            <Button
              data-testid="run-scan-button"
              type="submit"
              size="sm"
              disabled={searching || !searchIp.trim()}
              className="rounded-[12px] h-9 px-2.5 sm:px-4 shadow-[var(--shadow-elev-1)] shrink-0"
              aria-label={searching ? "Scanning" : "Scan"}
            >
              <ScanLine className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">{searching ? "Scanning..." : "Scan"}</span>
            </Button>
          </form>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onScanSelf}
              className="text-xs text-muted-foreground hover:text-foreground hidden sm:flex"
            >
              My IP
            </Button>

            {/* MODERN UI — Glass Slide Toggle */}
            <button
              type="button"
              onClick={toggleModern}
              data-active={isModern ? "true" : "false"}
              data-testid="modern-mode-toggle"
              role="switch"
              aria-checked={isModern}
              aria-label={isModern ? "Switch to Classic UI" : "Switch to Modern UI"}
              title={isModern ? "Switch to Classic UI" : "Switch to Modern UI"}
              className="glass-toggle"
            >
              <span className="glass-toggle-track" aria-hidden="true">
                <span className="glass-toggle-label glass-toggle-label--on">ON</span>
                <span className="glass-toggle-label glass-toggle-label--off">OFF</span>
              </span>
              <span className="glass-toggle-knob" aria-hidden="true">
                {isModern ? (
                  <Check className="w-3 h-3" strokeWidth={3} />
                ) : (
                  <X className="w-3 h-3" strokeWidth={3} />
                )}
              </span>
            </button>

            <Button
              data-testid="theme-toggle"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className={`w-9 h-9 rounded-lg ${isModern ? "hidden" : ""}`}
              aria-label="Toggle theme"
            >
              {isDark ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};
