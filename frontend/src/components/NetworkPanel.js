import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Shield, Wifi, Server, Smartphone } from "lucide-react";

const StatusRow = ({ icon: Icon, label, value, status, testId }) => {
  const statusStyles = {
    safe: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    warn: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    danger: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  };

  return (
    <div className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <span className="text-sm font-medium">{label}</span>
      </div>
      <Badge
        data-testid={testId}
        variant="outline"
        className={`text-xs ${statusStyles[status] || statusStyles.safe}`}
      >
        {value}
      </Badge>
    </div>
  );
};

export const NetworkPanel = ({ ipData, loading }) => {
  const getProxyStatus = () => {
    if (!ipData) return { value: "N/A", status: "safe" };
    return ipData.proxy
      ? { value: "Detected", status: "danger" }
      : { value: "Not Detected", status: "safe" };
  };

  const getHostingStatus = () => {
    if (!ipData) return { value: "N/A", status: "safe" };
    return ipData.hosting
      ? { value: "Yes", status: "warn" }
      : { value: "No", status: "safe" };
  };

  const getMobileStatus = () => {
    if (!ipData) return { value: "N/A", status: "safe" };
    return ipData.mobile
      ? { value: "Yes", status: "safe" }
      : { value: "No", status: "safe" };
  };

  const proxy = getProxyStatus();
  const hosting = getHostingStatus();
  const mobile = getMobileStatus();

  return (
    <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-4">
        <Shield className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>Network Security</h3>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <div>
          <StatusRow
            icon={Shield}
            label="Proxy"
            value={proxy.value}
            status={proxy.status}
            testId="proxy-status"
          />
          <StatusRow
            icon={Server}
            label="Hosting / Datacenter"
            value={hosting.value}
            status={hosting.status}
            testId="hosting-status"
          />
          <StatusRow
            icon={Wifi}
            label="Connection Type"
            value={ipData?.connection_type || "N/A"}
            status="safe"
            testId="connection-type"
          />
          <StatusRow
            icon={Smartphone}
            label="Mobile Connection"
            value={mobile.value}
            status={mobile.status}
            testId="mobile-status"
          />
        </div>
      )}
    </Card>
  );
};
