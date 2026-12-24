/**
 * 員工中央登入的接線。五個 DAOS_AUTH_* 環境變數都沒設時不掛任何 middleware。
 */
import type { Express, RequestHandler } from "express";
import {
  createDaosAuth,
  STAFF_COOKIE_NAME,
  type DaosAuth,
  type DaosAuthOptions,
} from "../../../vendor/daos-auth-client/daos-auth-client.mjs";
import { isCentralAuthUp } from "../../adapters/services/centralAuth";
import { legacyLoginAllowed, STAFF_LOGIN_UNCONFIGURED, staffAuthSettings, staffGate, type StaffAuthSettings } from "./staffGate";
import { canAccessAdmin } from "./staffPermissions";

const ADMIN_PAGE = "/mgt-x9k7p2/class-edit";
const REQUIRED = ["DAOS_AUTH_ISSUER", "DAOS_AUTH_CLIENT_SECRET", "DAOS_AUTH_COOKIE_SECRET", "DAOS_AUTH_BASE_URL"] as const;

/**
 * 元件會快取中央的設定，中央之後斷線它不會發現，會把人送到打不開的網址。
 * 所以導去登入前先確認中央有回應。
 */
function checkCentralBeforeLogin(issuer: string): RequestHandler {
  return (_req, res, next) => {
    void isCentralAuthUp(issuer).then((up) => up ? next() : res.redirect(303, `${ADMIN_PAGE}?central=down`));
  };
}

/** 元件的登入失敗頁沒有任何按鈕；改回後台頁，那裡能重試、換帳號或用舊登入。 */
const CALLBACK_FAILURE_PAGES: Record<number, string> = {
  400: ADMIN_PAGE,
  403: `${ADMIN_PAGE}?central=denied`,
  503: `${ADMIN_PAGE}?central=down`,
};
const returnToAdminOnFailure: RequestHandler = (_req, res, next) => {
  const send = res.send;
  res.send = function (body) {
    res.send = send;
    const page = CALLBACK_FAILURE_PAGES[res.statusCode];
    if (!page) return res.send(body);
    res.redirect(303, page);
    return res;
  };
  next();
};

/** 前端用來判斷要自動導向中央，還是顯示舊密碼。 */
const adminSession: RequestHandler = async (req, res) => {
  const centralLogin = !!staffAuthSettings(req);
  const legacyLogin = legacyLoginAllowed();
  const state = { centralLogin, legacyLogin };
  if (!centralLogin) {
    return legacyLogin ? res.json(state) : res.status(503).json({ ...state, message: STAFF_LOGIN_UNCONFIGURED });
  }
  const gate = await staffGate(req);
  if (gate.kind === "legacy") return res.status(401).json({ ...state, message: "尚未登入" });
  if (gate.kind === "rejected") return res.status(gate.status).json({ ...state, message: gate.message });
  const { employeeCode, name } = req.staff!;
  res.json({ ...state, staff: { employeeCode, name } });
};

function connect(
  app: Express,
  env: Record<string, string | undefined>,
  overrides: Overrides,
): DaosAuth | undefined {
  // client_id 有預設值，不列入必填；只有它被設定也算「設一部分」。
  if (![...REQUIRED, "DAOS_AUTH_CLIENT_ID"].some((key) => env[key])) return;
  const missing = REQUIRED.filter((key) => !env[key]);
  if (missing.length) {
    console.error(`[staffAuth] 中央登入停用，缺少環境變數：${missing.join(", ")}`);
    return;
  }
  const { canAccessAdmin: lookup = canAccessAdmin, ...clientOptions } = overrides;
  let auth: DaosAuth;
  let settings: StaffAuthSettings;
  try {
    settings = {
      siteOrigin: new URL(env.DAOS_AUTH_BASE_URL!).origin,
      canAccessAdmin: lookup,
      reportBreakGlass: (note) => auth.reportBreakGlass(note),
    };
    auth = createDaosAuth({
      issuer: env.DAOS_AUTH_ISSUER!,
      clientId: env.DAOS_AUTH_CLIENT_ID || "co-teaching",
      clientSecret: env.DAOS_AUTH_CLIENT_SECRET!,
      cookieSecret: env.DAOS_AUTH_COOKIE_SECRET!,
      baseUrl: env.DAOS_AUTH_BASE_URL!,
      directReturn: false,
      // 沒有權限就不發 cookie：回應一送出，元件就不會再簽發。
      afterLogin: async (identity, _req, res) => {
        if (lookup(identity.roles)) return;
        res.append("Set-Cookie", `${STAFF_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
        res.redirect(303, `${ADMIN_PAGE}?central=denied`);
      },
      ...clientOptions,
    });
  } catch (error) {
    // 只記錯誤類型，訊息可能含設定值。
    console.error(`[staffAuth] 中央登入建立失敗，已停用。請檢查：${[...REQUIRED, "DAOS_AUTH_CLIENT_ID"].join(", ")}（${error instanceof Error ? error.name : "未知錯誤"}）`);
    return;
  }
  app.get("/__auth/login", checkCentralBeforeLogin(env.DAOS_AUTH_ISSUER!));
  app.get("/__auth/callback", returnToAdminOnFailure);
  app.use(auth.router);
  app.use(auth.identify);
  app.locals.staffAuth = settings;
  return auth;
}

type Overrides = Pick<DaosAuthOptions, "now" | "revocationPollMs"> & Partial<Pick<StaffAuthSettings, "canAccessAdmin">>;

/** 要掛在既有登入（session）之後、功能模組之前。 */
export function installStaffAuth(
  app: Express,
  env: Record<string, string | undefined> = process.env,
  overrides: Overrides = {},
): DaosAuth | undefined {
  const auth = connect(app, env, overrides);
  app.get("/api/admin/session", adminSession);
  return auth;
}
