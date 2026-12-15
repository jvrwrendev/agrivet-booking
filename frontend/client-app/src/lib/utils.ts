import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { AddressParts } from "@/types/auth";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number): string {
  const formatted = new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `₱${formatted}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * Calendar-day key in Asia/Manila (UTC+8, no daylight saving). Comparing
 * these keys avoids the UTC-date truncation bug where an order created early
 * in the Manila morning is attributed to the previous day.
 */
export function manilaDateKey(date: string | Date): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (isNaN(value.getTime())) return "";
  const shifted = new Date(value.getTime() + MANILA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isTodayInManila(date: string | Date): boolean {
  return manilaDateKey(date) === manilaDateKey(new Date());
}

export function initials(name: string): string {
  if (!name) return "??";
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function relativeTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
}

export function truncate(text: string, max = 40): string {
  if (!text) return "";
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + "…";
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(() => resolve(), ms));
}

export function pluralize(count: number, singular: string, plural?: string) {
  return `${count} ${count === 1 ? singular : plural ?? `${singular}s`}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Email is required.";
  if (!EMAIL_PATTERN.test(trimmed)) return "Enter a valid email address.";
  return undefined;
}

export function normalizeAddress(
  address: Partial<AddressParts> | null | undefined,
): AddressParts {
  const base: AddressParts = {
    street: "",
    purok: "",
    barangay: { code: "", name: "" },
    city: { code: "", name: "" },
    province: { code: "", name: "" },
    region: { code: "", name: "" },
  };
  if (!address) return base;

  return {
    street: address.street ?? "",
    purok: address.purok ?? "",
    barangay: { ...base.barangay, ...(address.barangay ?? {}) },
    city: { ...base.city, ...(address.city ?? {}) },
    province: { ...base.province, ...(address.province ?? {}) },
    region: { ...base.region, ...(address.region ?? {}) },
  };
}

export function formatAddress(
  address: AddressParts | string | null | undefined,
): string {
  if (!address) return "";
  if (typeof address === "string") return address;

  return [
    address.street,
    address.purok,
    address.barangay.name,
    address.city.name,
    address.province.name,
    address.region.name,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

export function computeFullName(
  firstName: string,
  middleName: string,
  lastName: string,
  suffix: string = ""
): string {
  return [firstName, middleName, lastName, suffix]
    .filter((p) => p && p.trim())
    .join(" ");
}
