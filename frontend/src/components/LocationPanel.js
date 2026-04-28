import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Clock, Navigation, Globe2 } from "lucide-react";

const LocationItem = ({ icon: Icon, label, value, testId, extra }) => (
  <div className="flex items-center gap-3 py-3 border-b border-border/50 last:border-0">
    <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4 text-primary" />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs text-muted-foreground font-medium">{label}</p>
      <p data-testid={testId} className="text-sm font-medium truncate" style={{ fontFamily: "var(--font-mono)" }}>
        {value || "N/A"}
        {extra}
      </p>
    </div>
  </div>
);

export const LocationPanel = ({ ipData, loading }) => {
  return (
    <Card className="rounded-[var(--radius)] border bg-card/40 backdrop-blur-xl shadow-[var(--shadow-elev-1)] p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-4">
        <MapPin className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>Location Details</h3>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-8 h-8 rounded-md" />
              <div className="flex-1">
                <Skeleton className="h-3 w-16 mb-1" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <LocationItem
            icon={Globe2}
            label="Country"
            value={ipData?.country}
            testId="country-name"
            extra={
              ipData?.country_code ? (
                <img
                  data-testid="country-flag"
                  src={`https://flagcdn.com/w40/${ipData.country_code.toLowerCase()}.png`}
                  alt={ipData.country_code}
                  className="inline-block ml-2 h-4 w-6 rounded-sm ring-1 ring-white/10 align-middle"
                />
              ) : null
            }
          />
          <LocationItem
            icon={MapPin}
            label="Region / City"
            value={`${ipData?.region || "N/A"} / ${ipData?.city || "N/A"}`}
            testId="region-city-value"
          />
          <LocationItem
            icon={Clock}
            label="Timezone"
            value={ipData?.timezone}
            testId="timezone-value"
          />
          <LocationItem
            icon={Navigation}
            label="Latitude"
            value={ipData?.latitude?.toFixed(4)}
            testId="latitude-value"
          />
          <LocationItem
            icon={Navigation}
            label="Longitude"
            value={ipData?.longitude?.toFixed(4)}
            testId="longitude-value"
          />
        </div>
      )}
    </Card>
  );
};
