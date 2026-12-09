import { colors, radius } from "@/theme";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronDown } from "lucide-react-native";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { BottomSheet, BottomSheetOption } from "@/components/shared/bottom-sheet";
import {
  fetchBarangays,
  fetchCities,
  fetchMunicipalities,
  fetchProvinces,
  fetchRegions,
  MINDANAO_REGION_CODES,
  MINDANAO_REGIONS,
  type PSGCBarangay,
  type PSGCCityOrMunicipality,
  type PSGCProvince,
  type PSGCRegion,
} from "@/lib/psgc-api";
import type { AddressParts, AddressRef } from "@/types/auth";

interface AddressSelectorProps {
  value: AddressParts;
  onChange: (value: AddressParts) => void;
  disabled?: boolean;
}

const EMPTY_REF: AddressRef = { code: "", name: "" };

function optionKey(option: AddressRef): string {
  return option.code || option.name;
}

export function AddressSelector({
  value,
  onChange,
  disabled = false,
}: AddressSelectorProps) {
  const [regionsState, setRegionsState] = useState<{
    key: string;
    data: PSGCRegion[];
    error: string | null;
  }>({ key: "", data: [], error: null });

  const [provincesState, setProvincesState] = useState<{
    key: string;
    data: PSGCProvince[];
    error: string | null;
  }>({ key: "", data: [], error: null });

  const [citiesState, setCitiesState] = useState<{
    key: string;
    data: PSGCCityOrMunicipality[];
    error: string | null;
  }>({ key: "", data: [], error: null });

  const [barangaysState, setBarangaysState] = useState<{
    key: string;
    data: PSGCBarangay[];
    error: string | null;
  }>({ key: "", data: [], error: null });

  const [reload, setReload] = useState({
    regions: 0,
    provinces: 0,
    cities: 0,
    barangays: 0,
  });
  const retry = (key: keyof typeof reload) =>
    setReload((current) => ({ ...current, [key]: current[key] + 1 }));

  useEffect(() => {
    let active = true;

    const fallback = [...MINDANAO_REGIONS].sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    fetchRegions()
      .then((items) => {
        if (!active) return;
        const mindanao = items
          .filter((region) => MINDANAO_REGION_CODES.has(region.code))
          .sort((a, b) => a.name.localeCompare(b.name));
        setRegionsState({
          key: "mindanao",
          // Keep the picker usable if the service responds with an unexpected
          // shape or no matching region codes.
          data: mindanao.length > 0 ? mindanao : fallback,
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setRegionsState({
          key: "mindanao",
          data: fallback,
          error: null,
        });
      });

    return () => {
      active = false;
    };
  }, [reload.regions]);

  useEffect(() => {
    const key = value.region.code;
    if (!key) return;

    let active = true;

    fetchProvinces(key)
      .then((items) => {
        if (!active) return;
        setProvincesState({
          key,
          data: [...items].sort((a, b) => a.name.localeCompare(b.name)),
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setProvincesState({
          key,
          data: [],
          error: "Failed to load provinces.",
        });
      });

    return () => {
      active = false;
    };
  }, [value.region.code, reload.provinces]);

  useEffect(() => {
    const key = value.province.code;
    if (!key) return;

    let active = true;

    Promise.all([fetchCities(key), fetchMunicipalities(key)])
      .then(([cityItems, municipalityItems]) => {
        if (!active) return;
        const merged = [...cityItems, ...municipalityItems];
        const unique = new Map(merged.map((item) => [item.code, item]));
        setCitiesState({
          key,
          data: Array.from(unique.values()).sort((a, b) =>
            a.name.localeCompare(b.name)
          ),
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setCitiesState({
          key,
          data: [],
          error: "Failed to load cities and municipalities.",
        });
      });

    return () => {
      active = false;
    };
  }, [value.province.code, reload.cities]);

  useEffect(() => {
    const key = value.city.code;
    if (!key) return;

    let active = true;

    fetchBarangays(key)
      .then((items) => {
        if (!active) return;
        setBarangaysState({
          key,
          data: [...items].sort((a, b) => a.name.localeCompare(b.name)),
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setBarangaysState({
          key,
          data: [],
          error: "Failed to load barangays.",
        });
      });

    return () => {
      active = false;
    };
  }, [value.city.code, reload.barangays]);

  const regionsLoading = regionsState.key !== "mindanao";
  const regionsError =
    regionsState.key === "mindanao" ? regionsState.error : null;

  const provincesLoading =
    Boolean(value.region.code) && provincesState.key !== value.region.code;
  const provincesError =
    provincesState.key === value.region.code ? provincesState.error : null;

  const citiesLoading =
    Boolean(value.province.code) && citiesState.key !== value.province.code;
  const citiesError =
    citiesState.key === value.province.code ? citiesState.error : null;

  const barangaysLoading =
    Boolean(value.city.code) && barangaysState.key !== value.city.code;
  const barangaysError =
    barangaysState.key === value.city.code ? barangaysState.error : null;

  const regionOptions = useMemo(
    () =>
      (regionsState.key === "mindanao" ? regionsState.data : []).map(
        (region) => ({ code: region.code, name: region.name })
      ),
    [regionsState]
  );

  const provinceOptions = useMemo(
    () =>
      (provincesState.key === value.region.code ? provincesState.data : []).map(
        (province) => ({
          code: province.code,
          name: province.name,
        })
      ),
    [provincesState, value.region.code]
  );

  const cityOptions = useMemo(
    () =>
      (citiesState.key === value.province.code ? citiesState.data : []).map(
        (city) => ({ code: city.code, name: city.name })
      ),
    [citiesState, value.province.code]
  );

  const barangayOptions = useMemo(
    () =>
      (barangaysState.key === value.city.code ? barangaysState.data : []).map(
        (barangay) => ({
          code: barangay.code,
          name: barangay.name,
        })
      ),
    [barangaysState, value.city.code]
  );

  return (
    <View className="gap-4">
      <OptionField
        label="Region (Mindanao only)"
        value={value.region}
        options={regionOptions}
        placeholder={regionsLoading ? "Loading..." : "Select Mindanao region"}
        disabled={disabled || regionsLoading}
        loading={regionsLoading}
        error={regionsError}
        onRetry={() => retry("regions")}
        fullScreen
        onChange={(region) =>
          onChange({
            ...value,
            region,
            province: EMPTY_REF,
            city: EMPTY_REF,
            barangay: EMPTY_REF,
            purok: "",
            street: "",
          })
        }
      />

      <OptionField
        label="Province"
        value={value.province}
        options={provinceOptions}
        placeholder={
          !value.region.code
            ? "Select region first"
            : provincesLoading
              ? "Loading..."
              : "Select province"
        }
        disabled={disabled || !value.region.code || provincesLoading}
        loading={provincesLoading}
        error={provincesError}
        onRetry={() => retry("provinces")}
        fullScreen
        onChange={(province) =>
          onChange({
            ...value,
            province,
            city: EMPTY_REF,
            barangay: EMPTY_REF,
            purok: "",
            street: "",
          })
        }
      />

      <OptionField
        label="City / Municipality"
        value={value.city}
        options={cityOptions}
        placeholder={
          !value.province.code
            ? "Select province first"
            : citiesLoading
              ? "Loading..."
              : "Select city or municipality"
        }
        disabled={disabled || !value.province.code || citiesLoading}
        loading={citiesLoading}
        error={citiesError}
        onRetry={() => retry("cities")}
        fullScreen
        onChange={(city) =>
          onChange({
            ...value,
            city,
            barangay: EMPTY_REF,
            purok: "",
            street: "",
          })
        }
      />

      <OptionField
        label="Barangay"
        value={value.barangay}
        options={barangayOptions}
        placeholder={
          !value.city.code
            ? "Select city first"
            : barangaysLoading
              ? "Loading..."
              : "Select barangay"
        }
        disabled={disabled || !value.city.code || barangaysLoading}
        loading={barangaysLoading}
        error={barangaysError}
        onRetry={() => retry("barangays")}
        fullScreen
        onChange={(barangay) => onChange({ ...value, barangay, purok: "", street: "" })}
      />

      <Input
        size="control"
        label="Purok"
        value={value.purok}
        onChangeText={(purok) => onChange({ ...value, purok })}
        placeholder="e.g., Purok 5"
        editable={!disabled}
      />

      <Input
        size="control"
        label="Street"
        value={value.street}
        onChangeText={(street) => onChange({ ...value, street })}
        placeholder="e.g., Mahogany St."
        editable={!disabled}
      />
    </View>
  );
}

interface OptionFieldProps {
  label: string;
  value: AddressRef;
  options: AddressRef[];
  placeholder: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  fullScreen?: boolean;
  onChange: (option: AddressRef) => void;
}

function OptionField({
  label,
  value,
  options,
  placeholder,
  disabled = false,
  loading = false,
  error,
  onRetry,
  fullScreen = false,
  onChange,
}: OptionFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.code === value.code);
  const displayName = selected?.name || value.name;

  return (
    <View>
      <Text variant="label" tone="muted" className="mb-1.5">
        {label}
      </Text>

      <Pressable
        onPress={() => {
          if (!disabled) setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        style={{ borderRadius: radius.control }}
        className={`h-control flex-row items-center justify-between border bg-card px-3 ${
          disabled ? "opacity-60" : ""
        } ${
          error
            ? "border-danger"
            : "border-field hover:border-field-hover active:border-field-focus"
        }`}
      >
        <Text
          tone={displayName ? "default" : "muted"}
          className="flex-1 pr-2 text-[15px]"
          numberOfLines={1}
        >
          {displayName || placeholder}
        </Text>
        <ChevronDown size={16} color={colors.textSecondary} />
      </Pressable>

      {error ? (
        <View className="mt-1 flex-row flex-wrap items-center gap-2">
          <Text variant="small" tone="danger">
            {error}
          </Text>
          {onRetry ? (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel={`Retry loading ${label}`}
              hitSlop={6}
            >
              <Text variant="small" weight="semibold" tone="primary">
                Retry
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        description="Select an option from the list."
        fullScreen={fullScreen}
      >
        {loading ? (
          <Text className="py-8 text-center text-[14px] text-muted-foreground">
            Loading...
          </Text>
        ) : options.length === 0 ? (
          <View className="items-center py-8">
            <Text className="text-center text-[14px] text-muted-foreground">
              No options available.
            </Text>
            {onRetry ? (
              <Pressable
                onPress={onRetry}
                style={{ borderRadius: radius.control }}
                className="mt-3 bg-primary-light px-4 py-2 active:opacity-70"
                accessibilityRole="button"
                accessibilityLabel={`Retry loading ${label}`}
              >
                <Text variant="small" weight="semibold" tone="primary">
                  Try again
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View className="pb-2">
            {options.map((item) => (
              <BottomSheetOption
                key={optionKey(item)}
                label={item.name}
                selected={item.code === value.code}
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                }}
              />
            ))}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}
