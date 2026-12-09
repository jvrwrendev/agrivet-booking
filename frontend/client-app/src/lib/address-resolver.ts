import type { AddressParts, AddressRef } from "@/types/auth";
import type { GeocodePlace } from "@/lib/geocoding";
import {
  fetchBarangays,
  fetchCities,
  fetchCitiesInRegion,
  fetchMunicipalities,
  fetchProvinces,
  MINDANAO_REGIONS,
  type PSGCCityOrMunicipality,
  type PSGCProvince,
  type PSGCRegion,
} from "@/lib/psgc-api";

function normalize(value: string | undefined | null): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function variants(value: string | undefined | null): string[] {
  const base = normalize(value);
  if (!base) return [];
  const stripped = base
    .replace(/^(city of|municipality of|municipalidad of|province of)\s+/, "")
    .trim();
  return stripped && stripped !== base ? [base, stripped] : [base];
}

function score(candidate: string | undefined | null, option: string): number {
  const optionVariants = variants(option);
  let best = 0;
  for (const raw of variants(candidate)) {
    for (const target of optionVariants) {
      if (!raw || !target) continue;
      if (raw === target) best = Math.max(best, 100);
      else if (raw.startsWith(`${target} `) || target.startsWith(`${raw} `)) {
        best = Math.max(best, 80);
      } else if (
        raw.split(" ").every((token) => target.split(" ").includes(token))
      ) {
        best = Math.max(best, 60);
      } else if (raw.length >= 5 && target.includes(raw)) {
        best = Math.max(best, 40);
      }
    }
  }
  return best;
}

function bestMatch<T>(
  candidates: (string | undefined | null)[],
  options: T[],
  getName: (option: T) => string
): T | null {
  let winner: T | null = null;
  let winnerScore = 0;
  for (const candidate of candidates) {
    for (const option of options) {
      const value = score(candidate, getName(option));
      if (value > winnerScore) {
        winnerScore = value;
        winner = option;
      }
    }
  }
  return winnerScore >= 40 ? winner : null;
}

function ref(matched: { code: string; name: string } | null, name?: string): AddressRef {
  if (matched) return { code: matched.code, name: matched.name };
  return { code: "", name: (name ?? "").trim() };
}

function matchRegion(candidate?: string): PSGCRegion | null {
  const normalized = normalize(candidate);
  if (!normalized) return null;

  const direct = MINDANAO_REGIONS.find((region) => {
    const target = normalize(region.name);
    return target.includes(normalized) || normalized.includes(target);
  });
  if (direct) return direct;

  if (/(bangsamoro|barrm|armm|muslim mindanao)/.test(normalized)) {
    return (
      MINDANAO_REGIONS.find((region) =>
        normalize(region.name).includes("bangsamoro")
      ) ?? null
    );
  }

  return null;
}

async function inferRegionFromProvince(
  provinceName?: string
): Promise<PSGCRegion | null> {
  if (!normalize(provinceName)) return null;

  const results = await Promise.allSettled(
    MINDANAO_REGIONS.map(async (region) => ({
      region,
      provinces: await fetchProvinces(region.code),
    }))
  );

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    const match = bestMatch(
      [provinceName],
      result.value.provinces,
      (province: PSGCProvince) => province.name
    );
    if (match) return result.value.region;
  }

  return null;
}

/**
 * Converts an OSM address into the app's PSGC-backed address shape. Names are
 * always populated so the user can review them; PSGC codes are filled when the
 * corresponding level can be matched. Any missing level can be corrected in
 * the manual address form.
 */
export async function resolveAddressParts(
  place: GeocodePlace
): Promise<AddressParts> {
  const address = place.address;
  const regionCandidate =
    address.region || address.state || address.province || address.county;

  let region = matchRegion(regionCandidate);
  if (!region) {
    region = await inferRegionFromProvince(
      address.province || address.state || address.state_district || address.county
    );
  }

  let province: PSGCProvince | null = null;
  let city: PSGCCityOrMunicipality | null = null;
  let barangay: { code: string; name: string } | null = null;

  if (region) {
    const provinces = await fetchProvinces(region.code).catch(() => []);
    province = bestMatch(
      [
        address.province,
        address.state_district,
        address.county,
        address.state,
      ],
      provinces,
      (item) => item.name
    );

    const cityCandidates = [
      address.city,
      address.town,
      address.municipality,
      address.city_district,
    ];

    if (province) {
      const [cities, municipalities] = await Promise.all([
        fetchCities(province.code).catch(() => []),
        fetchMunicipalities(province.code).catch(() => []),
      ]);
      const merged = new Map(
        [...cities, ...municipalities].map((item) => [item.code, item])
      );
      city = bestMatch(
        cityCandidates,
        Array.from(merged.values()),
        (item) => item.name
      );
    }

    // Highly urbanized cities can sit directly under a region, and some OSM
    // results omit the province. Fall back to the region-wide city list.
    if (!city) {
      const regionCities = await fetchCitiesInRegion(region.code).catch(
        () => []
      );
      city = bestMatch(
        cityCandidates,
        regionCities,
        (item) => item.name
      );
    }

    if (city) {
      const barangays = await fetchBarangays(city.code).catch(() => []);
      barangay = bestMatch(
        [
          address.suburb,
          address.village,
          address.quarter,
          address.neighbourhood,
          address.hamlet,
        ],
        barangays,
        (item) => item.name
      );
    }
  }

  const street =
    address.road || address.pedestrian || address.footway || "";
  const purok =
    address.quarter || address.neighbourhood || address.hamlet || "";
  const barangayName =
    address.suburb ||
    address.village ||
    address.quarter ||
    address.neighbourhood ||
    address.hamlet ||
    "";
  const cityName =
    address.city ||
    address.town ||
    address.municipality ||
    address.city_district ||
    "";
  const provinceName =
    address.province || address.state_district || address.county || address.state || "";

  return {
    street,
    purok,
    barangay: ref(barangay, barangayName),
    city: ref(city, cityName),
    province: ref(province, provinceName),
    region: ref(region, regionCandidate),
  };
}
