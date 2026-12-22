import type { Request } from "express";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * 用 cookie 登入的寫入請求必須來自本站：有 Origin 看 Origin，沒有才看 Referer，
 * 兩者都沒有就拒絕。讀取請求不檢查。
 */
export function isSameSiteRequest(req: Request, siteOrigin: string): boolean {
  if (SAFE_METHODS.has(req.method)) return true;
  const source = req.headers.origin ?? req.headers.referer;
  try {
    return !!source && new URL(source).origin === siteOrigin;
  } catch {
    return false;
  }
}
