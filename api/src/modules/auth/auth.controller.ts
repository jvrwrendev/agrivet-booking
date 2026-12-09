import type { CookieOptions, Request } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import { env } from "../../config/env.js";
import { AUTH_COOKIE_NAME } from "../../constants.js";
import { sessionTtlMs, signRealtimeToken, verifyAccessToken } from "../../lib/jwt.js";
import { extractAccessToken } from "../../middleware/auth.middleware.js";
import type { AuthenticatedRequest } from "./auth.types.js";
import {
  changePasswordDto,
  loginDto,
  registerDto,
  resendVerificationDto,
  sessionParamsDto,
  updateProfileDto,
  verifyEmailDto,
} from "./dto/index.js";
import {
  changePassword,
  getAllLoginHistory,
  getActiveSessions,
  getCurrentUser,
  getLoginHistory,
  login,
  register,
  resendVerificationEmail,
  revokeAllSessions,
  revokeSession,
  revokeSessionById,
  updateProfile,
  verifyEmail,
} from "./auth.service.js";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProduction,
  path: "/",
};

export const realtimeTokenController = asyncHandler(
  async (req: Request, res) => {
    const { session, user } = req as AuthenticatedRequest;
    // Realtime-scoped token: it cannot be used against REST endpoints.
    return sendSuccess(res, { token: signRealtimeToken(session.id, user.id) });
  },
);

export const loginController = asyncHandler(async (req: Request, res) => {
  const dto = loginDto.parse(req.body);

  const { accessToken, user, session } = await login(dto, {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });

  res.cookie(AUTH_COOKIE_NAME, accessToken, {
    ...cookieOptions,
    maxAge: sessionTtlMs(),
  });

  // The httpOnly cookie is the primary credential. The signed token is also
  // returned in the body so clients that cannot store the cookie can fall back
  // to sending it as `Authorization: Bearer`. It is the same JWT — no extra
  // privileges, and every request is still validated against the DB session.
  return sendSuccess(res, { user, session, accessToken });
});

/**
 * Lightweight, always-200 credential probe. Lets the client detect "no
 * session" on cold load without producing a browser-network 401 log. It only
 * reports whether a credential is present — the real validation still happens
 * on `/auth/me` and every protected endpoint.
 */
export const authStatusController = asyncHandler(async (req: Request, res) => {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const hasCredentials =
    (typeof cookieToken === "string" && cookieToken.length > 0) ||
    (typeof authHeader === "string" && /^Bearer\s+\S/i.test(authHeader));
  return sendSuccess(res, { hasCredentials });
});

export const registerController = asyncHandler(async (req: Request, res) => {
  const dto = registerDto.parse(req.body);

  const { user } = await register(dto);

  // Registration does not sign the user in: they must verify their email
  // first, then authenticate through the login endpoint.
  return sendSuccess(res, { user }, 201);
});

export const verifyEmailController = asyncHandler(async (req: Request, res) => {
  const dto = verifyEmailDto.parse(req.body);

  const { user } = await verifyEmail(dto.email, dto.code);

  return sendSuccess(res, { user });
});

export const resendVerificationEmailController = asyncHandler(
  async (req: Request, res) => {
    const dto = resendVerificationDto.parse(req.body);

    const result = await resendVerificationEmail(dto.email);

    return sendSuccess(res, result);
  },
);

export const updateProfileController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const dto = updateProfileDto.parse(req.body);
    const user = await updateProfile(req.user.id, dto);
    return sendSuccess(res, { user });
  },
);

export const logoutController = asyncHandler(async (req, res) => {
  const token = extractAccessToken(req);

  if (typeof token === "string" && token.length > 0) {
    try {
      const payload = verifyAccessToken(token);
      if (typeof payload.sid === "string") {
        await revokeSessionById(payload.sid);
      }
    } catch {
      // Best-effort: invalid tokens are simply ignored on logout.
    }
  }

  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
  return sendSuccess(res, { message: "Logged out successfully" });
});

export const getMeController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const user = await getCurrentUser(req.user.id);
    return sendSuccess(res, { user });
  },
);

export const changePasswordController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const dto = changePasswordDto.parse(req.body);
    await changePassword(req.user.id, req.session.id, dto);
    return sendSuccess(res, { message: "Password changed successfully" });
  },
);

export const listSessionsController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const sessions = await getActiveSessions(req.user.id, req.session.id);
    return sendSuccess(res, { sessions });
  },
);

export const revokeSessionController = asyncHandler(
  async (req: AuthenticatedRequest<{ id: string }>, res) => {
    const { id } = sessionParamsDto.parse(req.params);

    await revokeSession(req.user.id, id);

    if (id === req.session.id) {
      res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
    }

    return sendSuccess(res, { message: "Session revoked successfully" });
  },
);

export const revokeAllSessionsController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    await revokeAllSessions(req.user.id);
    res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
    return sendSuccess(res, { message: "Logged out everywhere" });
  },
);

export const getLoginHistoryController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 20);
    const result = await getLoginHistory(req.user.id, page, pageSize);
    return sendSuccess(res, result);
  },
);

export const getAllLoginHistoryController = asyncHandler(
  async (req: AuthenticatedRequest, res) => {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 20);
    const userId = typeof req.query.userId === "string" ? req.query.userId : undefined;
    const result = await getAllLoginHistory(page, pageSize, userId);
    return sendSuccess(res, result);
  },
);