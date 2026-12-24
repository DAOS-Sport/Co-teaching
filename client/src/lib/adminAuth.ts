// 後台登入狀態：舊密碼的保存、員工中央登入的判斷與導向。
const SESSION_PASSWORD_KEY = "admin-password";
const SESSION_AUTHORIZED_KEY = "admin_authorized";
const PERSISTED_ADMIN_KEY = "admin-session";
/** 這台瀏覽器改用員工登入的記號：有記號就不再送任何分頁殘留的舊密碼。 */
const STAFF_LOGIN_KEY = "admin-staff-login";
const CENTRAL_ATTEMPT_KEY = "central-login-at";
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const LOOP_WINDOW_MS = 15_000;

export interface Staff { employeeCode: string; name: string }

export function adminPassword(): string {
  if (typeof window === "undefined" && typeof sessionStorage === "undefined") return "";
  if (localStorage.getItem(STAFF_LOGIN_KEY)) return "";
  return sessionStorage.getItem(SESSION_PASSWORD_KEY) || "";
}

export function adminAuthHeaders(): Record<string, string> {
  const password = adminPassword();
  return password ? { "x-admin-password": password } : {};
}

export function rememberAdminPassword(password: string, now = Date.now()): void {
  localStorage.removeItem(STAFF_LOGIN_KEY);
  sessionStorage.setItem(SESSION_AUTHORIZED_KEY, "true");
  sessionStorage.setItem(SESSION_PASSWORD_KEY, password);
  localStorage.setItem(PERSISTED_ADMIN_KEY, JSON.stringify({ password, expiresAt: now + ADMIN_SESSION_TTL_MS }));
}

export function forgetAdminPassword({ staffLogin = false } = {}): void {
  sessionStorage.removeItem(SESSION_AUTHORIZED_KEY);
  sessionStorage.removeItem(SESSION_PASSWORD_KEY);
  localStorage.removeItem(PERSISTED_ADMIN_KEY);
  if (staffLogin) localStorage.setItem(STAFF_LOGIN_KEY, "1");
}

export function restoreAdminPassword(now = Date.now()): string | null {
  const current = adminPassword();
  if (sessionStorage.getItem(SESSION_AUTHORIZED_KEY) === "true" && current) return current;
  try {
    const raw = localStorage.getItem(PERSISTED_ADMIN_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { password?: unknown; expiresAt?: unknown };
    if (typeof saved.password !== "string" || typeof saved.expiresAt !== "number" || saved.expiresAt <= now) {
      localStorage.removeItem(PERSISTED_ADMIN_KEY);
      return null;
    }
    return saved.password;
  } catch {
    localStorage.removeItem(PERSISTED_ADMIN_KEY);
    return null;
  }
}

export type AdminGate =
  | { view: "legacy"; googleLogin: boolean }
  | { view: "staff"; staff: Staff }
  | { view: "redirect" }
  /** switchAccount：這個帳號進不來，再按一次登入也一樣，要先登出才能換帳號。 */
  | { view: "stuck"; message: string; canUseLegacy: boolean; switchAccount: boolean };

const CENTRAL_MESSAGES: Record<string, string> = {
  down: "目前連不上登入中心。請稍後再使用 Google 登入",
  denied: "這個帳號沒有此系統權限。請換帳號登入",
};
const withLegacyHint = (message: string, legacy: boolean) => `${message}${legacy ? "，或改用舊登入" : ""}。`;
export const loopMessage = (legacy: boolean) => withLegacyHint("登入沒有完成。請使用 Google 登入", legacy);

/** 只有狀態接口明確回報可用，才提供舊登入。 */
export const legacyLoginAvailable = (body: unknown) => (body as { legacyLogin?: unknown } | null)?.legacyLogin === true;

/** 依 GET /api/admin/session 的結果決定後台頁要顯示什麼。 */
export function decideAdminGate(status: number, body: unknown, search: string, hasLegacyPassword = false): AdminGate {
  const session = (body ?? {}) as { centralLogin?: boolean; staff?: Staff; message?: string };
  const legacy = legacyLoginAvailable(body);
  if (!session.centralLogin) {
    if (legacy) return { view: "legacy", googleLogin: false };
    return { view: "stuck", message: session.message || "目前無法確認登入狀態。", canUseLegacy: false, switchAccount: false };
  }
  if (status === 200 && session.staff) return { view: "staff", staff: session.staff };
  if (status !== 401) return { view: "stuck", message: session.message || "中央登入暫時無法使用。", canUseLegacy: false, switchAccount: status === 403 };
  const query = new URLSearchParams(search);
  if (legacy && query.get("legacy") === "1") return { view: "legacy", googleLogin: true };
  const central = query.get("central") ?? "";
  const message = CENTRAL_MESSAGES[central];
  if (message) return { view: "stuck", message: withLegacyHint(message, legacy), canUseLegacy: legacy, switchAccount: central === "denied" };
  // 已經用舊密碼登入的分頁照舊使用；員工登入時舊密碼會被清掉，不會走到這裡。
  return legacy && hasLegacyPassword ? { view: "legacy", googleLogin: true } : { view: "redirect" };
}

type PageLocation = Pick<Location, "pathname" | "search" | "hash">;

export function adminReturnUrl({ pathname, search, hash }: PageLocation): string {
  const query = new URLSearchParams(search);
  query.delete("legacy");
  query.delete("central");
  const rest = query.toString();
  return `${pathname.replace(/^[/\\]+/, "/")}${rest ? `?${rest}` : ""}${hash}`;
}

export const centralLoginUrl = (page: PageLocation) =>
  `/__auth/login?return_to=${encodeURIComponent(adminReturnUrl(page))}`;

/** 回傳 false 表示剛剛才導過（避免迴圈），由畫面顯示說明。 */
export function startCentralLogin(page: PageLocation & { replace(url: string): void }, now = Date.now()): boolean {
  if (now - Number(sessionStorage.getItem(CENTRAL_ATTEMPT_KEY) ?? -Infinity) < LOOP_WINDOW_MS) return false;
  sessionStorage.setItem(CENTRAL_ATTEMPT_KEY, String(now));
  page.replace(centralLoginUrl(page));
  return true;
}

export const clearCentralAttempt = () => sessionStorage.removeItem(CENTRAL_ATTEMPT_KEY);

/**
 * 定時確認員工登入狀態。確認過期（401）就停止定時查詢；
 * 之後呼叫 check 得到已登入（200）再恢復。
 */
export function watchStaffSession(query: () => Promise<number>, intervalMs = 30_000) {
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = false;
  const pause = () => { clearInterval(timer); timer = undefined; };
  const check = async () => {
    const status = await query();
    if (stopped) return;
    if (status === 401) pause();
    else if (status === 200) resume();
  };
  const resume = () => { timer ??= setInterval(() => void check(), intervalMs); };
  resume();
  return { check, stop: () => { stopped = true; pause(); } };
}

export async function fetchAdminSession(): Promise<{ status: number; body: unknown }> {
  try {
    const res = await fetch("/api/admin/session", { credentials: "include", cache: "no-store" });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}
