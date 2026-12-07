import { colors } from "@/theme";
import React from "react";
import { View } from "react-native";
import { MapPin, MapPinOff } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { relativeTime } from "@/lib/utils";
import { useLocationTracking } from "@/hooks/use-location-tracking";

function formatCoordinates(latitude: number, longitude: number): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export function LocationTrackingIndicator() {
  const { status, error, currentLocation } = useLocationTracking();

  if (status === "idle" || status === "stopped") return null;

  const active = status === "tracking";
  const denied =
    status === "denied" || status === "gps_unavailable" || status === "error";
  const label =
    status === "tracking"
      ? "GPS tracking active"
      : status === "requesting_permission"
        ? "Requesting GPS permission..."
        : status === "denied"
          ? "Location permission denied"
          : status === "gps_unavailable"
            ? "GPS unavailable"
            : status === "error"
              ? "Location tracking error"
              : "GPS tracking stopped";

  return (
    <View
      className={`mt-3 flex-row gap-2 rounded-xl border px-3 py-2.5 ${
        active
          ? "border-primary/20 bg-primary-light"
          : denied
            ? "border-danger/20 bg-danger/5"
            : "border-border bg-secondary/40"
      }`}
    >
      <View className="pt-0.5">
        {active ? (
          <MapPin size={14} color={colors.primary} />
        ) : (
          <MapPinOff
            size={14}
            color={denied ? colors.error : colors.textSecondary}
          />
        )}
      </View>
      <View className="flex-1">
        <Text
          className={`text-[12px] font-medium ${active ? "text-primary" : denied ? "text-danger" : "text-muted-foreground"}`}
        >
          {label}
        </Text>

        {active && currentLocation ? (
          <View className="mt-1">
            <Text
              className="text-[12px] font-medium text-foreground"
              numberOfLines={2}
            >
              {currentLocation.locationLabel ??
                formatCoordinates(
                  currentLocation.latitude,
                  currentLocation.longitude,
                )}
            </Text>
            <View className="mt-0.5 flex-row flex-wrap items-center gap-2">
              {currentLocation.locationLabel ? (
                <Text className="text-[11px] text-muted-foreground">
                  {formatCoordinates(
                    currentLocation.latitude,
                    currentLocation.longitude,
                  )}
                </Text>
              ) : null}
              {currentLocation.accuracy != null ? (
                <Text className="text-[11px] text-muted-foreground">
                  ± {Math.round(currentLocation.accuracy)} m
                </Text>
              ) : null}
              <Text className="text-[11px] text-muted-foreground">
                {relativeTime(currentLocation.recordedAt)}
              </Text>
            </View>
          </View>
        ) : active || status === "requesting_permission" ? (
          <Text className="mt-0.5 text-[11px] text-muted-foreground">
            {status === "requesting_permission"
              ? "Waiting for location permission..."
              : "Acquiring GPS fix..."}
          </Text>
        ) : null}

        {error && !active ? (
          <Text className="mt-0.5 text-[11px] text-muted-foreground">
            {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
