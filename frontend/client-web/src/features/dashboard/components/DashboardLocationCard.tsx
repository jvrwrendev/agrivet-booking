import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, MapPinOff } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { AgentLocationsProvider, useAgentLocations } from "@/features/agents/locations/hooks/useAgentLocations";
import { AgentLocationMap } from "@/features/agents/locations/components/AgentLocationMap";
import { toMapMarkers } from "@/features/agents/locations/components/toMapMarkers";

const DEFAULT_CENTER = { latitude: 12.8797, longitude: 121.774 };
const DEFAULT_ZOOM = 6;

export function DashboardLocationCard() {
  return (
    <AgentLocationsProvider>
      <DashboardLocationCardInner />
    </AgentLocationsProvider>
  );
}

function DashboardLocationCardInner() {
  const { locations, loading, error, reload } = useAgentLocations();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fitSignal, setFitSignal] = useState(0);

  const markers = useMemo(
    () => toMapMarkers(locations).map((m) => ({ ...m, color: "#168A35" })),
    [locations],
  );
  const unavailableCount = locations.filter((l) => l.latitude == null || l.longitude == null).length;

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div className="space-y-1">
          <CardTitle className="text-sm font-semibold">Agent Location Tracking</CardTitle>
          <p className="text-xs text-muted-foreground">Live GPS positions of field agents.</p>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
          <Link to="/agents/location">
            View Live Tracking
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex-1 pt-0">
        {loading ? (
          <Skeleton className="h-[260px] w-full rounded-lg" />
        ) : error ? (
          <EmptyState
            title="Could not load locations"
            description={error}
            action={<Button variant="outline" size="sm" onClick={reload}>Retry</Button>}
            className="min-h-[260px]"
          />
        ) : (
          <div className="space-y-2">
            <div className="relative">
              <AgentLocationMap
                markers={markers}
                selectedId={selectedId}
                onSelect={setSelectedId}
                initialCenter={DEFAULT_CENTER}
                initialZoom={DEFAULT_ZOOM}
                selectedZoom={13}
                fitSignal={fitSignal}
                className="h-[260px]"
                showLegend={false}
                onRecenterClick={() => {
                  setSelectedId(null);
                  setFitSignal((n) => n + 1);
                }}
                recenterLabel="Fit all"
              />
              {!loading && markers.length === 0 ? (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6">
                  <div className="pointer-events-auto flex max-w-xs flex-col items-center gap-1 rounded-lg border bg-card px-4 py-3 text-center">
                    <MapPinOff className="mb-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
                    <p className="text-sm font-medium text-foreground">No GPS positions available</p>
                    <p className="text-xs text-muted-foreground">
                      {unavailableCount > 0
                        ? `${unavailableCount} agent${unavailableCount === 1 ? "" : "s"} currently unavailable or offline.`
                        : "Agent locations will appear here when GPS data is available."}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
            {unavailableCount > 0 && markers.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {unavailableCount} agent{unavailableCount === 1 ? "" : "s"} without a GPS fix.
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}