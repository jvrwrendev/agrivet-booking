import { ApiError, request, setBearerToken } from "@/lib/api-client";
import type {
  AddressParts,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
  UpdateProfileInput,
} from "@/types/auth";
import { formatAddress, normalizeAddress } from "@/lib/utils";
import type { Role } from "@/types/role";

/** Shape of the `user` object returned by the API's auth endpoints. */
interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  emailVerified: string | null;
  contactNumber: string | null;
  address: string | null;
  addressParts: AddressParts | null;
  latitude: number | null;
  longitude: number | null;
  avatar: string | null;
  agentId: string | null;
  branchId: string | null;
  createdAt: string;
  updatedAt: string;
}

function toAuthUser(apiUser: ApiUser): AuthUser {
  return {
    id: apiUser.id,
    fullName: apiUser.name,
    email: apiUser.email,
    username: apiUser.email.split("@")[0],
    role: apiUser.role as Role,
    status: (apiUser.status === "ACTIVE" || apiUser.status === "APPROVED"
      ? "active"
      : apiUser.status.toLowerCase()) as AuthUser["status"],
    emailVerified: Boolean(apiUser.emailVerified),
    contactNumber: apiUser.contactNumber ?? undefined,
    address: apiUser.address ?? undefined,
    addressParts: normalizeAddress(apiUser.addressParts),
    latitude: apiUser.latitude ?? undefined,
    longitude: apiUser.longitude ?? undefined,
    avatar: apiUser.avatar ?? undefined,
    agentId: apiUser.agentId ?? undefined,
    branchId: apiUser.branchId ?? undefined,
    createdAt: apiUser.createdAt,
    lastLogin: apiUser.updatedAt,
  };
}

function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}

export async function loginRequest(
  credentials: LoginCredentials
): Promise<{
  success: boolean;
  user?: AuthUser;
  error?: string;
  code?: string;
}> {
  try {
    const data = await request<{ user: ApiUser; accessToken?: string }>(
      "/auth/login",
      {
        method: "POST",
        body: {
          email: credentials.email.trim().toLowerCase(),
          password: credentials.password,
        },
      }
    );
    // Keep the bearer fallback in memory for native WebSocket authentication.
    setBearerToken(data.accessToken ?? null);
    return { success: true, user: toAuthUser(data.user) };
  } catch (error) {
    return {
      success: false,
      error: toErrorMessage(error),
      code: error instanceof ApiError ? error.code : undefined,
    };
  }
}

export async function registerRequest(
  credentials: RegisterCredentials
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  try {
    const data = await request<{ user: ApiUser }>("/auth/register", {
      method: "POST",
      body: {
        name: credentials.name.trim(),
        ownerName: credentials.ownerName?.trim() || undefined,
        email: credentials.email.trim().toLowerCase(),
        password: credentials.password,
        role: credentials.role,
        contactNumber: credentials.contactNumber.trim() || undefined,
        addressParts: credentials.addressParts,
        latitude: credentials.coordinates?.latitude,
        longitude: credentials.coordinates?.longitude,
        avatar: credentials.avatar || undefined,
      },
    });
    return { success: true, user: toAuthUser(data.user) };
  } catch (error) {
    return { success: false, error: toErrorMessage(error) };
  }
}

export async function verifyEmailRequest(
  email: string,
  code: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  try {
    const data = await request<{ user: ApiUser }>("/auth/verify-email", {
      method: "POST",
      body: { email: email.trim().toLowerCase(), code: code.trim() },
    });
    return { success: true, user: toAuthUser(data.user) };
  } catch (error) {
    return { success: false, error: toErrorMessage(error) };
  }
}

export async function resendVerificationEmailRequest(
  email: string
): Promise<{
  success: boolean;
  sent?: boolean;
  retryAfterSeconds?: number;
  expiresInSeconds?: number;
  error?: string;
}> {
  try {
    const data = await request<{
      sent: boolean;
      retryAfterSeconds: number;
      expiresInSeconds: number;
    }>("/auth/verify-email/resend", {
      method: "POST",
      body: { email: email.trim().toLowerCase() },
    });
    return {
      success: true,
      sent: data.sent,
      retryAfterSeconds: data.retryAfterSeconds,
      expiresInSeconds: data.expiresInSeconds,
    };
  } catch (error) {
    return { success: false, error: toErrorMessage(error) };
  }
}

export async function fetchCurrentUser(
  _userId: string
): Promise<AuthUser | null> {
  try {
    const data = await request<{ user: ApiUser }>("/auth/me");
    return toAuthUser(data.user);
  } catch (error) {
    if (error instanceof ApiError && error.isUnauthorized) return null;
    if (error instanceof ApiError && error.code === "NETWORK_ERROR") {
      return null;
    }
    return null;
  }
}

export async function updateAccountRequest(
  _userId: string,
  patch: UpdateProfileInput
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  try {
    const data = await request<{ user: ApiUser }>("/auth/profile", {
      method: "PATCH",
      body: {
        name: patch.fullName.trim(),
        email: patch.email.trim().toLowerCase(),
        contactNumber: patch.contactNumber.trim(),
        address: patch.addressParts
          ? formatAddress(patch.addressParts)
          : patch.address.trim(),
        addressParts: patch.addressParts ?? null,
        ...(patch.coordinates !== undefined && {
          latitude: patch.coordinates?.latitude ?? null,
          longitude: patch.coordinates?.longitude ?? null,
        }),
        avatar: patch.avatar || null,
      },
    });
    return { success: true, user: toAuthUser(data.user) };
  } catch (error) {
    return { success: false, error: toErrorMessage(error) };
  }
}

export async function changePasswordRequest(
  _userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await request("/auth/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: toErrorMessage(error) };
  }
}

/**
 * Mints a short-lived, realtime-scoped token from the current session cookie.
 * The token cannot be used against REST endpoints (the API rejects it there).
 */
export async function fetchRealtimeTokenRequest(): Promise<string | null> {
  try {
    const data = await request<{ token: string }>("/auth/realtime-token");
    return data.token;
  } catch {
    return null;
  }
}

export async function logoutRequest(): Promise<void> {
  try {
    await request("/auth/logout", { method: "POST" });
  } catch {
    // Best-effort: the local session is cleared regardless.
  } finally {
    setBearerToken(null);
  }
}
