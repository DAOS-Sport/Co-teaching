import type { Request } from "express";
import { parseCookies, STAFF_COOKIE_NAME } from "../../../vendor/daos-auth-client/daos-auth-client.mjs";
import { isSameSiteRequest } from "./originCheck";

/**
 * 舊登入（管理密碼）能不能用，全站只看這裡。
 * 正式站只有中央停機時設 DAOS_AUTH_BREAK_GLASS=1 才開。
 */
export function legacyLoginAllowed(): boolean {
  const production = process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1";
  return process.env.DAOS_AUTH_BREAK_GLASS === "1" || !production;
}

export const STAFF_LOGIN_UNCONFIGURED = "登入服務尚未設定";

/** 中央登入啟用時放在 app.locals.staffAuth。 */
export interface StaffAuthSettings {
  siteOrigin: string;
  canAccessAdmin(roles: string[]): boolean;
  reportBreakGlass(note: string): Promise<void>;
}

/** legacy：這個請求沒有員工身分，照舊用管理密碼判斷。 */
export type StaffGate =
  | { kind: "legacy" }
  | { kind: "admin" }
  | { kind: "rejected"; status: 401 | 403; message: string };

export function staffAuthSettings(req: Request): StaffAuthSettings | undefined {
  return req.app?.locals?.staffAuth;
}

/**
 * 帶著中央 cookie 的請求只看中央身分：撤銷、到期或沒權限都不改用舊密碼。
 */
export async function staffGate(req: Request): Promise<StaffGate> {
  const settings = staffAuthSettings(req);
  if (!settings) return { kind: "legacy" };
  if (!req.staff) {
    if (parseCookies(req.headers.cookie)[STAFF_COOKIE_NAME] === undefined) return { kind: "legacy" };
    return { kind: "rejected", status: 401, message: "登入已過期，請重新登入" };
  }
  if (!isSameSiteRequest(req, settings.siteOrigin)) {
    return { kind: "rejected", status: 403, message: "請求來源不是本站，已拒絕" };
  }
  if (settings.canAccessAdmin(req.staff.roles)) return { kind: "admin" };
  return { kind: "rejected", status: 403, message: "沒有此系統權限" };
}
