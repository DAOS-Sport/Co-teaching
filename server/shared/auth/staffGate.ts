import type { Request } from "express";
import { parseCookies, STAFF_COOKIE_NAME } from "../../../vendor/daos-auth-client/daos-auth-client.mjs";
import { isSameSiteRequest } from "./originCheck";

/** 中央登入啟用時放在 app.locals.staffAuth；沒有就是只用舊登入。 */
export interface StaffAuthSettings {
  siteOrigin: string;
  canAccessAdmin(roles: string[]): Promise<boolean>;
}

/** legacy：這個請求沒有員工身分，照舊用管理密碼判斷。 */
export type StaffGate =
  | { kind: "legacy" }
  | { kind: "admin" }
  | { kind: "rejected"; status: 401 | 403 | 503; message: string };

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
  try {
    if (await settings.canAccessAdmin(req.staff.roles)) return { kind: "admin" };
  } catch (error) {
    console.error("[staffAuth] 查詢權限表失敗：", error instanceof Error ? error.message : "未知錯誤");
    return { kind: "rejected", status: 503, message: "查不到權限表，中央登入暫時無法使用" };
  }
  return { kind: "rejected", status: 403, message: "沒有此系統權限" };
}
