import type { Request, Response, NextFunction } from "express";
import { env } from "../../config/env";
import { legacyLoginAllowed, STAFF_LOGIN_UNCONFIGURED, staffAuthSettings, staffGate } from "./staffGate";

/**
 * Narrow lookup helper — pulls a string field from a record-shaped value
 * without resorting to `any`. Returns undefined for any non-string value.
 */
function readStringField(
  source: unknown,
  field: string
): string | undefined {
  if (!source || typeof source !== "object") return undefined;
  const value = (source as Record<string, unknown>)[field];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Pulls the admin password from a request, looking at:
 *   - x-admin-password header
 *   - ?password= query parameter
 *   - body.password
 */
function extractPassword(req: Request): string | undefined {
  const headerVal = req.headers["x-admin-password"];
  if (typeof headerVal === "string" && headerVal.length > 0) return headerVal;

  const fromQuery = readStringField(req.query, "password");
  if (fromQuery) return fromQuery;

  const fromBody = readStringField(req.body, "password");
  if (fromBody) return fromBody;

  return undefined;
}

/**
 * Returns true when the request carries a valid admin password
 * and the legacy login is currently allowed.
 * `env.adminPassword` is resolved eagerly at module load — production
 * boot fails if the env var is missing.
 */
export function verifyAdminPassword(req: Request): boolean {
  if (!legacyLoginAllowed()) return false;
  const provided = extractPassword(req);
  if (!provided) return false;
  return provided === env.adminPassword;
}

/** 緊急入口開著時，舊密碼登入成功要回報中央；中央停機時不會丟例外。 */
export async function reportBreakGlassLogin(req: Request, note: string): Promise<void> {
  if (process.env.DAOS_AUTH_BREAK_GLASS === "1") await staffAuthSettings(req)?.reportBreakGlass(note);
}

/** 有權限的員工或正確的舊密碼才算管理員。 */
export async function isAdminRequest(req: Request): Promise<boolean> {
  const gate = await staffGate(req);
  return gate.kind === "legacy" ? verifyAdminPassword(req) : gate.kind === "admin";
}

/**
 * Express middleware: rejects requests without an admin identity
 * (員工中央登入，或舊的管理員密碼).
 */
export function requireAdminPassword(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const byPassword = () => {
    if (!verifyAdminPassword(req)) {
      return res.status(401).json({ message: legacyLoginAllowed() ? "需要管理員密碼" : "尚未登入" });
    }
    next();
  };
  if (!staffAuthSettings(req)) {
    if (!legacyLoginAllowed()) return res.status(503).json({ message: STAFF_LOGIN_UNCONFIGURED });
    return byPassword();
  }
  return void staffGate(req).then((gate) => {
    if (gate.kind === "legacy") return void byPassword();
    if (gate.kind === "rejected") return void res.status(gate.status).json({ message: gate.message });
    next();
  });
}
