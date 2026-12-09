import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { MapPin, MapPinned } from "lucide-react-native";

import { colors, radius } from "@/theme";
import { isMindanaoRegion } from "@/lib/psgc-api";
import type { AddressParts, Coordinates } from "@/types/auth";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { AddressSelector } from "./address-selector";
import { MapLocationPicker } from "./map-location-picker";

type AddressMethod = "manual" | "map";

interface AddressMethodSelectorProps {
  value: AddressParts;
  onChange: (value: AddressParts) => void;
  coordinates: Coordinates | null;
  onCoordinatesChange: (value: Coordinates | null) => void;
  disabled?: boolean;
}

/**
 * Lets a user enter an address by hand or pin it on the OSM map. A confirmed
 * pin pre-fills the PSGC fields, which remain editable so incomplete OSM data
 * can always be corrected.
 */
export function AddressMethodSelector({
  value,
  onChange,
  coordinates,
  onCoordinatesChange,
  disabled = false,
}: AddressMethodSelectorProps) {
  const [method, setMethod] = useState<AddressMethod>(
    coordinates ? "map" : "manual"
  );
  const [mapVisible, setMapVisible] = useState(false);
  const activeMethod: AddressMethod = coordinates ? "map" : method;

  const selectManual = () => {
    if (disabled) return;
    setMethod("manual");
    onCoordinatesChange(null);
  };

  const selectMap = () => {
    if (disabled) return;
    setMethod("map");
    setMapVisible(true);
  };

  return (
    <View className="gap-4">
      <View className="flex-row gap-2">
        <MethodOption
          label="Enter Address Manually"
          icon={<MapPinned size={17} color={activeMethod === "manual" ? colors.primary : colors.textSecondary} />}
          selected={activeMethod === "manual"}
          disabled={disabled}
          onPress={selectManual}
        />
        <MethodOption
          label="Pin Location on Map"
          icon={<MapPin size={17} color={activeMethod === "map" ? colors.primary : colors.textSecondary} />}
          selected={activeMethod === "map"}
          disabled={disabled}
          onPress={selectMap}
        />
      </View>

      {activeMethod === "manual" ? (
        <AddressSelector
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      ) : (
        <View className="gap-4">
          <View className="rounded-xl border border-border bg-card px-4 py-3">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 flex-row items-start gap-2.5">
                <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full bg-primary-light">
                  <MapPin size={16} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text variant="small" weight="semibold">
                    {coordinates ? "Location pinned" : "No location pinned yet"}
                  </Text>
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {coordinates
                      ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
                      : "Open the map to select your exact location."}
                  </Text>
                </View>
              </View>
              <Button
                variant="outline"
                size="sm"
                label={coordinates ? "Change" : "Open Map"}
                onPress={selectMap}
                disabled={disabled}
              />
            </View>
          </View>

          {coordinates ? (
            <View className="gap-2">
              <Text variant="small" tone="muted">
                Review and complete the address details below.
              </Text>
              <AddressSelector
                value={value}
                onChange={onChange}
                disabled={disabled}
              />
              {value.region.name && !isMindanaoRegion(value.region) ? (
                <View className="rounded-xl border border-warning/30 bg-warning/5 px-3 py-2">
                  <Text variant="small" tone="warning">
                    This pin is outside Mindanao. Agrivet only accepts
                    addresses within Mindanao, so choose a pin inside the
                    service area or correct the region below.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      <MapLocationPicker
        visible={mapVisible}
        initialCoordinates={coordinates}
        initialAddress={value}
        onClose={() => setMapVisible(false)}
        onUseManual={selectManual}
        onConfirm={({ coordinates: nextCoordinates, addressParts }) => {
          onCoordinatesChange(nextCoordinates);
          onChange(addressParts);
          setMethod("map");
        }}
      />
    </View>
  );
}

function MethodOption({
  label,
  icon,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={label}
      style={{ borderRadius: radius.control }}
      className={`min-h-[58px] flex-1 flex-row items-center justify-center gap-2 border px-2.5 py-2 ${
        selected
          ? "border-primary bg-primary-light"
          : "border-border bg-card active:bg-secondary"
      } ${disabled ? "opacity-60" : ""}`}
    >
      {icon}
      <Text
        variant="small"
        weight={selected ? "semibold" : "medium"}
        tone={selected ? "primary" : "default"}
        className="shrink text-center leading-4"
      >
        {label}
      </Text>
    </Pressable>
  );
}
