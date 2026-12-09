import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import {
  AlertCircle,
  ArrowLeft,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react-native";
import * as Location from "expo-location";

import { colors, radius } from "@/theme";
import { cn, formatAddress } from "@/lib/utils";
import { DEFAULT_MAP_CENTER, OSM_ATTRIBUTION } from "@/lib/map-config";
import {
  GeocodingError,
  reverseGeocode,
  searchPlaces,
  type GeocodePlace,
} from "@/lib/geocoding";
import { resolveAddressParts } from "@/lib/address-resolver";
import type { AddressParts, Coordinates } from "@/types/auth";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { buildMapHtml } from "./map-html";

interface MapLocationPickerProps {
  visible: boolean;
  initialCoordinates?: Coordinates | null;
  initialAddress?: AddressParts;
  onClose: () => void;
  onUseManual?: () => void;
  onConfirm: (result: {
    coordinates: Coordinates;
    addressParts: AddressParts;
    displayName: string;
  }) => void;
}

interface MapMessage {
  type: "center" | "ready" | "tileError" | "tilesReady" | "scriptError";
  latitude?: number;
  longitude?: number;
  reason?: string;
}

export function MapLocationPicker({
  visible,
  initialCoordinates,
  initialAddress,
  onClose,
  onUseManual,
  onConfirm,
}: MapLocationPickerProps) {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView<object>>(null);
  const reverseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reverseRequestId = useRef(0);

  const [center, setCenter] = useState<Coordinates>(
    initialCoordinates ?? DEFAULT_MAP_CENTER
  );
  const [mapHtml, setMapHtml] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [session, setSession] = useState(0);

  const [place, setPlace] = useState<GeocodePlace | null>(null);
  const [preview, setPreview] = useState("");
  const [resolving, setResolving] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodePlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const postToMap = useCallback((payload: Record<string, unknown>) => {
    webViewRef.current?.postMessage(JSON.stringify(payload));
  }, []);

  const flyTo = useCallback(
    (coordinates: Coordinates, zoom?: number) => {
      setCenter(coordinates);
      postToMap({
        type: "flyTo",
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        ...(zoom ? { zoom } : {}),
      });
    },
    [postToMap]
  );

  const resolveCenter = useCallback(async (coordinates: Coordinates) => {
    const requestId = ++reverseRequestId.current;
    setResolving(true);
    setGeoError(null);
    try {
      const resolved = await reverseGeocode(
        coordinates.latitude,
        coordinates.longitude
      );
      if (requestId !== reverseRequestId.current) return;
      setPlace(resolved);
      setPreview(resolved.displayName);
    } catch (error) {
      if (requestId !== reverseRequestId.current) return;
      setPlace(null);
      setPreview("");
      setGeoError(
        error instanceof GeocodingError
          ? error.message
          : "Could not find the address at this pin. Try again or enter it manually."
      );
    } finally {
      if (requestId === reverseRequestId.current) setResolving(false);
    }
  }, []);

  const scheduleResolve = useCallback(
    (coordinates: Coordinates) => {
      if (reverseTimer.current) clearTimeout(reverseTimer.current);
      reverseTimer.current = setTimeout(() => {
        void resolveCenter(coordinates);
      }, 700);
    },
    [resolveCenter]
  );

  // Reset the map session whenever the full-screen picker is opened.
  /* eslint-disable react-hooks/set-state-in-effect -- opening the modal resets transient map state */
  useEffect(() => {
    if (!visible) return;

    const start = initialCoordinates ?? DEFAULT_MAP_CENTER;
    setCenter(start);
    setMapHtml(buildMapHtml(start));
    setMapReady(false);
    setMapError(null);
    setPlace(null);
    setPreview(formatAddress(initialAddress));
    setResolving(false);
    setGeoError(null);
    setConfirming(false);
    setQuery("");
    setResults([]);
    setSearching(false);
    setSearchError(null);
    setLocating(false);
    setLocationError(null);
    setPermissionDenied(false);
    scheduleResolve(start);

    return () => {
      if (reverseTimer.current) clearTimeout(reverseTimer.current);
    };
    // Coordinates are primitives; initialAddress only seeds the fallback text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    visible,
    initialCoordinates?.latitude,
    initialCoordinates?.longitude,
    scheduleResolve,
  ]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const hasInitialPin = initialCoordinates != null;
  const onMapMessage = useCallback(
    (raw: string) => {
      let message: MapMessage;
      try {
        message = JSON.parse(raw) as MapMessage;
      } catch {
        return;
      }

      if (
        message.type === "center" &&
        typeof message.latitude === "number" &&
        typeof message.longitude === "number"
      ) {
        const next = {
          latitude: message.latitude,
          longitude: message.longitude,
        };
        setCenter(next);
        // With no saved pin, the initial center is just a viewport default.
        // Wait for the user to search, locate, or move the map before
        // treating it as a selected address.
        if (message.reason === "initial" && !hasInitialPin) return;
        reverseRequestId.current += 1;
        setPlace(null);
        setResolving(true);
        setGeoError(null);
        scheduleResolve(next);
      } else if (message.type === "ready") {
        setMapReady(true);
      } else if (message.type === "tileError") {
        setMapError(
          "Some map tiles could not load. Check your connection, then retry."
        );
      } else if (message.type === "scriptError") {
        setMapError(
          "The map could not start. Check your connection, then retry or enter the address manually."
        );
      }
    },
    [hasInitialPin, scheduleResolve]
  );

  const retryMap = () => {
    setMapError(null);
    setMapReady(false);
    setMapHtml(buildMapHtml(center));
    setSession((value) => value + 1);
    scheduleResolve(center);
  };

  const runSearch = async () => {
    const text = query.trim();
    if (!text || searching) {
      if (!text) setSearchError("Enter a place, street, or barangay to search.");
      return;
    }

    Keyboard.dismiss();
    setSearching(true);
    setSearchError(null);
    setResults([]);
    try {
      const found = await searchPlaces(text);
      setResults(found);
      if (found.length === 0) {
        setSearchError("No matching places found. Try a more specific search.");
      }
    } catch (error) {
      setSearchError(
        error instanceof GeocodingError
          ? error.message
          : "Search is unavailable right now. You can still pan the map."
      );
    } finally {
      setSearching(false);
    }
  };

  const selectSearchResult = (result: GeocodePlace) => {
    setResults([]);
    setQuery(result.displayName);
    Keyboard.dismiss();
    flyTo(
      { latitude: result.latitude, longitude: result.longitude },
      17
    );
    setPlace(result);
    setPreview(result.displayName);
    setGeoError(null);
  };

  const locateCurrentPosition = async () => {
    if (locating) return;
    setLocating(true);
    setLocationError(null);
    setPermissionDenied(false);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setPermissionDenied(true);
        setLocationError(
          "Location permission was denied. Enable it in Settings, or search and pan the map instead."
        );
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const coordinates = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      flyTo(coordinates, 17);
      setPlace(null);
      setPreview("");
      setResolving(true);
      setGeoError(null);
      scheduleResolve(coordinates);
    } catch {
      setLocationError(
        "Could not get your current location. Try again, or pin the location manually."
      );
    } finally {
      setLocating(false);
    }
  };

  const confirmLocation = async () => {
    if (!place || resolving || confirming) return;
    setConfirming(true);
    try {
      const addressParts = await resolveAddressParts(place);
      onConfirm({
        coordinates: center,
        addressParts,
        displayName: place.displayName,
      });
      onClose();
    } catch {
      setGeoError(
        "Could not prepare the address fields. Try another pin or enter the address manually."
      );
    } finally {
      setConfirming(false);
    }
  };

  const confirmDisabled = !place || resolving || confirming;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-background">
        <View className="flex-1">
          <View className="flex-1 overflow-hidden bg-secondary">
            {mapHtml ? (
              <WebView<object>
                key={session}
                ref={webViewRef}
                source={{ html: mapHtml, baseUrl: "https://agrivet.ph" }}
                originWhitelist={["*"]}
                javaScriptEnabled
                domStorageEnabled
                cacheEnabled
                applicationNameForUserAgent="AgrivetMobile/1.0"
                onMessage={(event: WebViewMessageEvent) =>
                  onMapMessage(event.nativeEvent.data)
                }
                onError={() =>
                  setMapError(
                    "The map could not be loaded. Check your connection and retry."
                  )
                }
                style={{ flex: 1, backgroundColor: "#F2F3F2" }}
              />
            ) : null}

            {!mapReady && !mapError ? (
              <View className="absolute inset-0 items-center justify-center bg-secondary/70">
                <ActivityIndicator size="large" color={colors.primary} />
                <Text variant="small" tone="muted" className="mt-2">
                  Loading map…
                </Text>
              </View>
            ) : null}

            {/* Fixed center pin: the map moves underneath it. */}
            <View
              pointerEvents="none"
              className="absolute inset-0 items-center justify-center"
            >
              <View style={{ marginBottom: 44 }}>
                <MapPin
                  size={44}
                  color={colors.primary}
                  fill={colors.primary}
                  strokeWidth={1.8}
                />
              </View>
            </View>

            {/* Top search / navigation overlay */}
            <SafeAreaView
              edges={["top"]}
              className="absolute left-0 right-0 top-0 px-4"
            >
              <View className="mt-2 flex-row items-center gap-2">
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close map"
                  style={{ borderRadius: radius.control }}
                  className="h-control w-[48px] items-center justify-center border border-border bg-card active:bg-secondary"
                >
                  <ArrowLeft size={18} color={colors.text} />
                </Pressable>
                <View className="flex-1">
                  <Input
                    size="control"
                    value={query}
                    onChangeText={(value) => {
                      setQuery(value);
                      setSearchError(null);
                    }}
                    onSubmitEditing={() => void runSearch()}
                    placeholder="Search address or place"
                    returnKeyType="search"
                    autoCapitalize="none"
                    autoCorrect={false}
                    leftIcon={<Search size={18} color={colors.textSecondary} />}
                    rightIcon={
                      searching ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : query ? (
                        <Pressable
                          onPress={() => {
                            setQuery("");
                            setResults([]);
                            setSearchError(null);
                          }}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel="Clear search"
                        >
                          <X size={18} color={colors.textSecondary} />
                        </Pressable>
                      ) : undefined
                    }
                  />
                </View>
              </View>

              {searchError ? (
                <View className="mt-2 rounded-xl border border-danger/30 bg-card px-3 py-2">
                  <Text variant="small" tone="danger">
                    {searchError}
                  </Text>
                </View>
              ) : null}

              {results.length > 0 ? (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 288 }}
                  className="mt-2 overflow-hidden rounded-xl border border-border bg-card"
                >
                  {results.map((result, index) => (
                    <Pressable
                      key={`${result.latitude}-${result.longitude}-${index}`}
                      onPress={() => selectSearchResult(result)}
                      accessibilityRole="button"
                      accessibilityLabel={result.displayName}
                      className={cn(
                        "flex-row items-start gap-2.5 px-3 py-3 active:bg-secondary",
                        index > 0 && "border-t border-border/60"
                      )}
                    >
                      <MapPin
                        size={16}
                        color={colors.primary}
                        style={{ marginTop: 2 }}
                      />
                      <Text
                        variant="small"
                        numberOfLines={3}
                        className="flex-1 leading-5"
                      >
                        {result.displayName}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </SafeAreaView>

            {/* Zoom controls */}
            <View
              className="absolute right-4 items-center overflow-hidden rounded-xl border border-border bg-card"
              style={{ top: "38%" }}
            >
              <Pressable
                onPress={() => postToMap({ type: "zoomIn" })}
                accessibilityRole="button"
                accessibilityLabel="Zoom in"
                className="h-11 w-11 items-center justify-center active:bg-secondary"
              >
                <ZoomIn size={19} color={colors.text} />
              </Pressable>
              <View className="h-px w-7 bg-border" />
              <Pressable
                onPress={() => postToMap({ type: "zoomOut" })}
                accessibilityRole="button"
                accessibilityLabel="Zoom out"
                className="h-11 w-11 items-center justify-center active:bg-secondary"
              >
                <ZoomOut size={19} color={colors.text} />
              </Pressable>
            </View>
          </View>

          {/* Minimal bottom panel */}
          <View
            className="border-t border-border bg-card px-5 pt-4"
            style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
          >
            <View className="mb-2 flex-row items-center justify-between">
              <Text variant="label" tone="muted">
                SELECTED LOCATION
              </Text>
              <Text
                variant="small"
                tone="muted"
                className="font-mono text-[11px]"
              >
                {center.latitude.toFixed(5)}, {center.longitude.toFixed(5)}
              </Text>
            </View>

            <View className="min-h-[44px] justify-center">
              {resolving ? (
                <View className="flex-row items-center gap-2">
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text variant="small" tone="muted">
                    Finding the address at this pin…
                  </Text>
                </View>
              ) : geoError ? (
                <View className="flex-row items-start gap-2">
                  <AlertCircle
                    size={15}
                    color={colors.error}
                    style={{ marginTop: 2 }}
                  />
                  <Text variant="small" tone="danger" className="flex-1">
                    {geoError}
                  </Text>
                  <Pressable
                    onPress={() => void resolveCenter(center)}
                    accessibilityRole="button"
                    accessibilityLabel="Retry address lookup"
                    hitSlop={6}
                  >
                    <RefreshCw size={16} color={colors.primary} />
                  </Pressable>
                </View>
              ) : (
                <Text
                  variant="small"
                  weight="medium"
                  numberOfLines={3}
                  className="leading-5"
                >
                  {preview || "Move the map until the pin is on your location."}
                </Text>
              )}
            </View>

            {mapError ? (
              <View className="mt-2 flex-row items-center gap-2">
                <Text variant="small" tone="danger" className="flex-1">
                  {mapError}
                </Text>
                <Pressable
                  onPress={retryMap}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading map"
                  hitSlop={6}
                >
                  <RefreshCw size={16} color={colors.primary} />
                </Pressable>
              </View>
            ) : null}

            {locationError ? (
              <View className="mt-2 flex-row flex-wrap items-center gap-2">
                <Text variant="small" tone="danger" className="flex-1">
                  {locationError}
                </Text>
                {permissionDenied ? (
                  <Pressable
                    onPress={() => void Linking.openSettings()}
                    accessibilityRole="button"
                    accessibilityLabel="Open app settings"
                    hitSlop={6}
                  >
                    <Text variant="small" weight="semibold" tone="primary">
                      Open Settings
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <View className="mt-3 flex-row gap-2">
              <Button
                variant="outline"
                size="control"
                label="Use My Current Location"
                leftIcon={
                  locating ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <LocateFixed size={17} color={colors.primary} />
                  )
                }
                onPress={() => void locateCurrentPosition()}
                disabled={locating}
                className="flex-1"
              />
            </View>

            <Button
              size="control"
              label="Confirm Location"
              onPress={() => void confirmLocation()}
              disabled={confirmDisabled}
              loading={confirming}
              fullWidth
              className="mt-3"
            />

            <View className="mt-3 flex-row items-center justify-between gap-3">
              <Text
                variant="small"
                tone="muted"
                className="flex-1 text-[10px] leading-4"
              >
                {OSM_ATTRIBUTION} · Geocoding by Nominatim
              </Text>
              {onUseManual ? (
                <Pressable
                  onPress={() => {
                    onUseManual();
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Enter address manually"
                  hitSlop={6}
                >
                  <Text variant="small" weight="semibold" tone="primary">
                    Enter manually
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
