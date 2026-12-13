import { env } from "../config/env.js";

/**
 * Email delivery uses the Gmail API over HTTPS.
 *
 * Render's free tier blocks outbound SMTP, so Nodemailer is intentionally not
 * used here. OAuth 2.0 refresh tokens are stored in environment variables and
 * never leave the backend process.
 */

interface GmailTokenResponse {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface SendVerificationCodeEmailInput {
  to: string;
  userName: string;
  code: string;
  expiresInSeconds: number;
}

let cachedAccessToken: string | null = null;
let cachedAccessTokenExpiresAt = 0;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatExpiry(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds));
  if (safe < 60) return `${safe} ${safe === 1 ? "second" : "seconds"}`;
  const minutes = Math.round(safe / 60);
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

function buildRawMessage(input: SendVerificationCodeEmailInput): string {
  const { to, userName, code, expiresInSeconds } = input;
  const safeName = escapeHtml(userName);
  const expiryLabel = formatExpiry(expiresInSeconds);
  const from = `${env.GMAIL_FROM_NAME} <${env.GMAIL_SENDER}>`;
  const subject = "Your Agrivet verification code";
  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #1f2937; padding: 24px;">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 32px;">
          <h2 style="margin-top: 0; color: #111827;">Verify your email address</h2>
          <p>Hi ${safeName},</p>
          <p>Thanks for creating an Agrivet account. Enter the code below in the app to verify your email address:</p>
          <div style="margin: 24px 0; padding: 20px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; text-align: center;">
            <span style="font-size: 34px; font-weight: 700; letter-spacing: 12px; color: #14532d;">${code}</span>
          </div>
          <p>This code expires in <strong>${expiryLabel}</strong> and can be used only once.</p>
          <p>If you did not create this account, you can safely ignore this email.</p>
          <p style="margin-top: 32px; color: #9ca3af; font-size: 12px;">— The Agrivet Team</p>
        </div>
      </body>
    </html>
  `;
  const text = `Hi ${userName},

Thanks for creating an Agrivet account. Enter this code in the app to verify your email address:

${code}

This code expires in ${expiryLabel} and can be used only once.

If you did not create this account, you can safely ignore this email.

— The Agrivet Team`;

  const message = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="agrivet-boundary"',
    "",
    "--agrivet-boundary",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
    "",
    "--agrivet-boundary",
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    html,
    "",
    "--agrivet-boundary--",
  ].join("\r\n");

  return Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && Date.now() < cachedAccessTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID,
      client_secret: env.GMAIL_CLIENT_SECRET,
      refresh_token: env.GMAIL_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });

  const data = (await response.json()) as GmailTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        `Gmail token request failed with status ${response.status}`,
    );
  }

  cachedAccessToken = data.access_token;
  cachedAccessTokenExpiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
  return cachedAccessToken;
}

export async function sendVerificationCodeEmail(
  input: SendVerificationCodeEmailInput,
): Promise<{ success: boolean; error?: string }> {
  try {
    const accessToken = await getAccessToken();
    const raw = buildRawMessage(input);

    const response = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Gmail API request failed with status ${response.status}: ${body}`,
      );
    }

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Verification email delivery failed:", message);
    return { success: false, error: message };
  }
}
