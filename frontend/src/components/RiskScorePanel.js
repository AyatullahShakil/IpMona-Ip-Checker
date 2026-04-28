import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";

const RiskGauge = ({ score, size = 160 }) => {
  const [animatedScore, setAnimatedScore] = useState(0);
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeWidth = 10;
  const center = size / 2;

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedScore(score), 100);
    return () => clearTimeout(timer);
  }, [score]);

  const progress = Math.min(1, Math.max(0, animatedScore / 100));
  const dashOffset = circumference * (1 - progress);

  const getColor = (s) => {
    if (s <= 20) return "hsl(165, 72%, 45%)";
    if (s <= 50) return "hsl(38, 92%, 55%)";
    return "hsl(6, 78%, 54%)";
  };

  const color = getColor(score);

  return (
    <div data-testid="risk-gauge" className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Background track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={strokeWidth}
          opacity={0.3}
        />
        {/* Progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
        {/* Glow */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth + 6}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          opacity={0.15}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
      </svg>
      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          data-testid="risk-score-value"
          className="text-3xl font-bold"
          style={{ fontFamily: "var(--font-display)", color }}
        >
          {score}
        </span>
        <span className="text-xs text-muted-foreground">/100</span>
      </div>
    </div>
  );
};

export const RiskScorePanel = ({ ipData, loading }) => {
  const getRiskBadge = () => {
    if (!ipData) return { label: "Unknown", variant: "secondary" };
    switch (ipData.risk_level) {
      case "Low":
        return { label: "Low Risk", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" };
      case "Medium":
        return { label: "Medium Risk", className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" };
      case "High":
        return { label: "High Risk", className: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" };
      default:
        return { label: "Unknown", className: "" };
    }
  };

  const badge = getRiskBadge();

  return (
    <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4 sm:p-5 h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>Risk Assessment</h3>
        </div>
        {!loading && ipData && (
          <Badge variant="outline" className={`text-xs ${badge.className}`}>
            {badge.label}
          </Badge>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="w-40 h-40 rounded-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : ipData ? (
        <div className="flex flex-col items-center">
          <RiskGauge score={ipData.fraud_score || 0} />
          <p
            data-testid="risk-summary-text"
            className="mt-4 text-sm text-muted-foreground text-center leading-relaxed"
          >
            {ipData.risk_summary || "No risk data available."}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center">No risk data available</p>
      )}
    </Card>
  );
};
