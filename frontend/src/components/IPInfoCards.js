import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Server, Building2, Network, Globe, ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const InfoCard = ({ icon: Icon, label, value, testId, badge, loading }) => (
  <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
        </div>
        {loading ? (
          <Skeleton className="h-6 w-full" />
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <p
                  data-testid={testId}
                  className="text-sm sm:text-base font-medium break-words leading-snug"
                  style={{ fontFamily: "var(--font-mono)", wordBreak: "break-word" }}
                >
                  {value || "N/A"}
                </p>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs max-w-xs break-words">{value || "N/A"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      {badge && !loading && (
        <Badge variant="secondary" className="text-[10px] shrink-0 ml-1">
          {badge}
        </Badge>
      )}
    </div>
  </Card>
);

/* ═══════════ DNS INFO CARD (with country flag and dropdown for multiple) ═══════════ */
const DNSInfoCard = ({ dnsServers, loading }) => {
  const [showAll, setShowAll] = useState(false);

  if (loading) {
    return (
      <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center">
            <Server className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">DNS</span>
        </div>
        <Skeleton className="h-6 w-full" />
      </Card>
    );
  }

  if (!dnsServers || dnsServers.length === 0) {
    return (
      <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center">
            <Server className="w-3.5 h-3.5 text-primary" />
          </div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">DNS</span>
        </div>
        <p className="text-sm text-muted-foreground">Not detected</p>
      </Card>
    );
  }

  const primaryDNS = dnsServers[0];
  const hasMultiple = dnsServers.length > 1;

  return (
    <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center">
          <Server className="w-3.5 h-3.5 text-primary" />
        </div>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">DNS</span>
        {hasMultiple && (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 ml-auto"
                data-testid="dns-dropdown-toggle"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-3" align="end" data-testid="dns-popover">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground mb-2">Additional DNS Servers ({dnsServers.length - 1})</p>
                <div className="max-h-60 overflow-y-auto space-y-3">
                  {dnsServers.slice(1).map((dns, idx) => (
                    <div key={idx} className="space-y-1 pb-2 border-b border-border/30 last:border-0" data-testid={`dns-additional-${idx}`}>
                      {dns.ip && (
                        <p className="text-sm font-bold break-words" style={{ fontFamily: "var(--font-mono)" }} data-testid={`dns-additional-ip-${idx}`}>
                          {dns.ip}
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-muted-foreground" data-testid={`dns-additional-name-${idx}`}>
                          {dns.isp || dns.name}
                        </p>
                        {dns.country_code && (
                          <img
                            src={`https://flagcdn.com/w40/${dns.country_code.toLowerCase()}.png`}
                            alt={dns.country_code}
                            className="h-3 w-4 rounded-sm ring-1 ring-white/10"
                            data-testid={`dns-additional-flag-${idx}`}
                          />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground" data-testid={`dns-additional-country-${idx}`}>{dns.country}</p>
                    </div>
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* Primary DNS */}
      <div className="space-y-1" data-testid="dns-primary">
        {primaryDNS.ip && primaryDNS.ip !== "Detection Limited" && (
          <p className="text-sm font-bold break-words" style={{ fontFamily: "var(--font-mono)" }} data-testid="dns-primary-ip">
            {primaryDNS.ip}
          </p>
        )}
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground" data-testid="dns-primary-name">
            {primaryDNS.name}
          </p>
          {primaryDNS.country_code && (
            <img
              src={`https://flagcdn.com/w40/${primaryDNS.country_code.toLowerCase()}.png`}
              alt={primaryDNS.country_code}
              className="h-3.5 w-5 rounded-sm ring-1 ring-white/10"
              data-testid="dns-primary-flag"
            />
          )}
        </div>
        <p className="text-xs text-muted-foreground" data-testid="dns-primary-country">{primaryDNS.country}</p>
      </div>
    </Card>
  );
};


export const IPInfoCards = ({ ipData, loading, dnsServers, dnsLoading }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <InfoCard
        icon={Globe}
        label="IP Address"
        value={ipData?.ip}
        testId="detected-ip-card-value"
        loading={loading}
      />
      <InfoCard
        icon={Server}
        label="ISP"
        value={ipData?.isp}
        testId="detected-isp-card-value"
        loading={loading}
      />
      <DNSInfoCard
        dnsServers={dnsServers}
        loading={dnsLoading}
      />
      <InfoCard
        icon={Building2}
        label="Organization"
        value={ipData?.org}
        testId="detected-org-value"
        loading={loading}
      />
      <InfoCard
        icon={Network}
        label="ASN"
        value={ipData?.asn}
        testId="detected-asn-value"
        loading={loading}
      />
    </div>
  );
};
