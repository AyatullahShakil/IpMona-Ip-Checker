import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History, Globe, ArrowRight } from "lucide-react";

export const RecentHistory = ({ history, onSelect }) => {
  if (!history || history.length === 0) return null;

  // Deduplicate by IP and get only the latest of each
  const uniqueHistory = [];
  const seen = new Set();
  for (const item of history) {
    if (!seen.has(item.ip)) {
      seen.add(item.ip);
      uniqueHistory.push(item);
    }
    if (uniqueHistory.length >= 10) break;
  }

  const getRiskColor = (level) => {
    switch (level) {
      case "Low":
        return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
      case "Medium":
        return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
      case "High":
        return "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30";
      default:
        return "";
    }
  };

  return (
    <Card
      data-testid="recent-history-table"
      className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4 sm:p-5"
    >
      <div className="flex items-center gap-2 mb-4">
        <History className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>Recent Lookups</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium">IP Address</th>
              <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium hidden sm:table-cell">Country</th>
              <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium hidden md:table-cell">ISP</th>
              <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium">Risk</th>
              <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium hidden sm:table-cell">Type</th>
              <th className="text-right py-2 px-3 text-xs text-muted-foreground font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {uniqueHistory.map((item, idx) => (
              <tr
                key={`${item.ip}-${idx}`}
                data-testid="recent-history-row"
                className="border-b border-border/30 last:border-0 hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() => onSelect(item.ip)}
              >
                <td className="py-2.5 px-3">
                  <span className="font-medium" style={{ fontFamily: "var(--font-mono)" }}>
                    {item.ip}
                  </span>
                </td>
                <td className="py-2.5 px-3 hidden sm:table-cell">
                  <div className="flex items-center gap-2">
                    {item.country_code && (
                      <img
                        src={`https://flagcdn.com/w20/${item.country_code.toLowerCase()}.png`}
                        alt={item.country_code}
                        className="h-3 w-4 rounded-[2px]"
                      />
                    )}
                    <span className="text-muted-foreground text-xs">{item.country || "N/A"}</span>
                  </div>
                </td>
                <td className="py-2.5 px-3 hidden md:table-cell">
                  <span className="text-muted-foreground text-xs truncate max-w-[150px] block">
                    {item.isp || "N/A"}
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <Badge variant="outline" className={`text-[10px] ${getRiskColor(item.risk_level)}`}>
                    {item.risk_level || "N/A"}
                  </Badge>
                </td>
                <td className="py-2.5 px-3 hidden sm:table-cell">
                  <span className="text-muted-foreground text-xs">
                    {item.lookup_type === "self" ? "Self" : "Manual"}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground inline" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
