import assert from "node:assert/strict";
import { generateKeyPairSync, sign as cryptoSign } from "node:crypto";
import { readFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test, { type TestContext } from "node:test";

// 只用本機假中央與記憶體假資料；資料庫位址指向打不開的連接埠。
process.env.DATABASE_URL = "postgres://unused:unused@127.0.0.1:1/isolated";
process.env.ADMIN_PASSWORD = "synthetic-staff-admin";
process.env.SCHEDULE_CONFIRM_SECRET = "synthetic-confirm-secret";
process.env.NOTIFICATION_WAKE_ENABLED = "false";
process.env.REPLIT_DOMAINS ??= "test.invalid";

const COOKIE_SECRET = "0123456789abcdef0123456789abcdef";
const PAGE = "/mgt-x9k7p2/class-edit";
const PASSWORD = { "x-admin-password": "synthetic-staff-admin" };

async function listen(t: TestContext, server: http.Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** 本機假中央：discovery、JWKS、token、撤銷清單。 */
async function startCentral(t: TestContext) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const state = { code: "9000001", name: "測試甲", roles: ["行政櫃台"], sid: "sid-1", revokedSids: [] as string[], polls: 0, events: [] as string[] };
  let issuer = "";
  const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const server = http.createServer((req, res) => {
    const json = (body: unknown) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const path = req.url!.split("?")[0];
    if (path === "/.well-known/openid-configuration") return json({ issuer, authorization_endpoint: `${issuer}/auth`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/jwks`, id_token_signing_alg_values_supported: ["ES256"] });
    if (path === "/jwks") return json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256", use: "sig" }] });
    if (path === "/token") {
      const now = Math.floor(Date.now() / 1000);
      const input = `${b64({ alg: "ES256", typ: "JWT", kid: "k1" })}.${b64({ iss: issuer, aud: "co-teaching", sub: state.code, name: state.name, roles: state.roles, venues: [], profile: { employmentStatus: "在職" }, sid: state.sid, session_exp: now + 36_000, iat: now, exp: now + 600 })}`;
      const signature = cryptoSign("sha256", Buffer.from(input), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
      return json({ access_token: "fake-access-token", token_type: "Bearer", expires_in: 600, id_token: `${input}.${signature}` });
    }
    if (path === "/api/revocations") { state.polls += 1; return json({ cursor: state.polls, sessions: state.revokedSids, employees: [], full: true }); }
    if (path === "/api/events") {
      const chunks: Buffer[] = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => { state.events.push(Buffer.concat(chunks).toString("utf8")); json({ ok: true }); });
      return;
    }
    res.writeHead(404); res.end();
  });
  issuer = await listen(t, server);
  const stop = () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); });
  return { issuer, state, stop };
}

type Reply = { status: number; location?: string; body: any; cookies: string[] };
type Env = (issuer: string, base: string) => Record<string, string>;
const fullEnv: Env = (issuer, base) => ({ DAOS_AUTH_ISSUER: issuer, DAOS_AUTH_CLIENT_SECRET: "fake-client-secret", DAOS_AUTH_COOKIE_SECRET: COOKIE_SECRET, DAOS_AUTH_BASE_URL: base });

async function startApp(t: TestContext, env: Env = fullEnv) {
  const express = (await import("express")).default;
  const { installStaffAuth } = await import("./staffAuth");
  const { registerAllModules } = await import("../../modules/_registry");
  const { registerNotificationWakeRoutes } = await import("../../modules/notificationWake/wake.routes");
  const { registerRemoteMcpRoutes } = await import("../../mcp/remoteMcp.routes");
  const { registerSchedulingMcpRoutes } = await import("../../mcp/schedulingMcp.routes");
  const { registerSchedulingOAuthRoutes, schedulingOAuthProvider } = await import("../../mcp/schedulingOAuth");
  const { requireTeacherPortalAuth } = await import("./teacherPortal");
  const { storage } = await import("../../storage");
  const { db } = await import("../../db");
  const { setBaseDbForTest } = await import("../dbContext");
  const { setAuditWriterForTest } = await import("../audit");
  const { apiLogMiddleware, setAppLogWriterForTest, flushAppLogForTest } = await import("../appLog");

  const audits: Array<{ actor: string; action: string }> = [];
  setAuditWriterForTest(async (entry) => { audits.push(entry); });
  const oauthCodes: unknown[] = [];
  const insert = () => ({ values: async (row: unknown) => { oauthCodes.push(row); } });
  setBaseDbForTest({ transaction: (fn: (tx: unknown) => unknown) => fn({ execute: async () => ({ rows: [] }), insert }) });
  const logged: Array<{ route?: string | null; status?: number | null }> = [];
  setAppLogWriterForTest(async (entries) => { logged.push(...entries); });
  const coach = { id: "synthetic-coach", name: "虛構教練", linkedCoachName: null, lineId: "synthetic-line", phone: null, email: null, status: "approved" };
  Object.assign(storage, {
    getSetting: async () => "舊守則",
    setSetting: async () => {},
    getCoachUserByLineId: async () => coach,
    getCoachUserById: async () => coach,
    getCoachAvailabilityForCoach: async () => [],
    upsertCoachAvailability: async () => {},
    getUniqueCoaches: async () => [],
    getCoachSchedules: async () => [],
    getSchedulesByDateRange: async () => [],
    getSchedulesByDate: async () => [],
    getVacantSchedules: async () => [],
    getConflicts: async () => [],
    getVenues: async () => [],
    getAllVenueInfos: async () => [],
    getTimeSlots: async () => [],
  });
  Object.assign(db, { insert });
  const redirectUris = ["http://127.0.0.1:9/cb"];
  Object.assign(schedulingOAuthProvider.clientsStore, {
    getClient: async () => ({ client_id: "synthetic-client", redirect_uris: redirectUris, token_endpoint_auth_method: "none" }),
  });

  const central = await startCentral(t);
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(apiLogMiddleware);
  const base = await listen(t, http.createServer(app));
  registerNotificationWakeRoutes(app);
  const clock = { offset: 0 };
  // lookup：行政櫃台可進；改 state 模擬權限被收回
  const permission = { allowed: ["主管職", "行政專員", "資訊工程師", "行政櫃台"], calls: 0 };
  const auth = installStaffAuth(app, env(central.issuer, base), {
    now: () => Date.now() + clock.offset,
    revocationPollMs: 20,
    canAccessAdmin: (roles) => {
      permission.calls += 1;
      return roles.some((role) => permission.allowed.includes(role));
    },
  });
  if (auth) t.after(() => auth.close());
  registerAllModules(app);
  registerRemoteMcpRoutes(app);
  registerSchedulingOAuthRoutes(app);
  registerSchedulingMcpRoutes(app);
  app.get("/test/teacher-portal", requireTeacherPortalAuth, (_req, res) => { res.json({ reached: true }); });
  t.after(() => { setAuditWriterForTest(null); setBaseDbForTest(null); });

  const jar = new Map<string, string>();
  // 用 node:http：fetch 會自己加 Sec-Fetch-Mode: cors，中央登入元件會因此改回 401 而不是導向。
  const request = (path: string, method = "GET", body?: unknown, headers: Record<string, string> = {}) => new Promise<Reply>((resolve, reject) => {
    const form = typeof body === "string";
    const req = http.request(base + path, { method, headers: { "content-type": form ? "application/x-www-form-urlencoded" : "application/json", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...headers } }, (res) => {
      const cookies = res.headers["set-cookie"] ?? [];
      for (const raw of cookies) {
        const [pair] = raw.split(";");
        const name = pair.slice(0, pair.indexOf("="));
        if (/Max-Age=0(;|$)/.test(raw)) jar.delete(name); else jar.set(name, pair.slice(name.length + 1));
      }
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let parsed: unknown = text;
        try { parsed = JSON.parse(text); } catch { /* 非 JSON 回應 */ }
        resolve({ status: res.statusCode!, location: res.headers.location, body: parsed, cookies });
      });
    });
    req.on("error", reject);
    req.end(body === undefined ? undefined : form ? body : JSON.stringify(body));
  });
  const same = { origin: base };
  const centralLogin = async () => {
    const start = await request(`/__auth/login?return_to=${encodeURIComponent(PAGE)}`);
    assert.equal(start.status, 302);
    const state = new URL(start.location!).searchParams.get("state");
    return request(`/__auth/callback?code=fake-code&state=${state}`);
  };
  const writeRules = (headers: Record<string, string> = same) => request("/api/admin/settings/coach-rules", "PUT", { content: "新守則" }, headers);
  const waitForRevocationPoll = async () => {
    const before = central.state.polls;
    const deadline = Date.now() + 5000;
    while (central.state.polls <= before + 1) {
      assert.ok(Date.now() < deadline, "撤銷清單沒有輪詢");
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };
  const appLogRows = async () => { await flushAppLogForTest(); return logged; };
  return { central, base, same, jar, clock, permission, audits, oauthCodes, redirectUris, appLogRows, request, centralLogin, writeRules, waitForRevocationPoll };
}

test("員工登入後可進後台，不必帶密碼，操作紀錄記員工編號與姓名；換人後記新的人", async (t) => {
  const app = await startApp(t);
  const callback = await app.centralLogin();
  assert.deepEqual([callback.status, callback.location], [303, PAGE]);
  const session = await app.request("/api/admin/session");
  assert.deepEqual(session.body, { centralLogin: true, legacyLogin: true, staff: { employeeCode: "9000001", name: "測試甲" } });
  assert.equal((await app.writeRules()).status, 200);
  Object.assign(app.central.state, { code: "9000002", name: "測試乙", sid: "sid-2" });
  await app.centralLogin();
  assert.equal((await app.writeRules()).status, 200);
  assert.deepEqual(app.audits.map((entry) => entry.actor), ["9000001 測試甲", "9000002 測試乙"]);
});

test("舊密碼操作照舊記共用管理員，不需要 Origin", async (t) => {
  const app = await startApp(t);
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
  assert.deepEqual(app.audits.map((entry) => entry.actor), ["共用管理員"]);
  assert.equal(app.permission.calls, 0);
});

test("沒登入：後台 API 回 401，/__auth/login 導向中央", async (t) => {
  const app = await startApp(t);
  const session = await app.request("/api/admin/session");
  assert.deepEqual([session.status, session.body.centralLogin], [401, true]);
  assert.equal((await app.writeRules(app.same)).status, 401);
  const login = await app.request("/__auth/login");
  assert.equal(login.status, 302);
  assert.ok(login.location!.startsWith(`${app.central.issuer}/auth?`));
});

test("角色沒有權限：拒絕中央登入、不發 cookie 並帶原因；舊登入照常", async (t) => {
  const app = await startApp(t);
  app.central.state.roles = ["教練"];
  const callback = await app.centralLogin();
  assert.deepEqual([callback.status, callback.location], [303, `${PAGE}?central=denied`]);
  assert.equal(app.jar.has("daos_auth"), false);
  assert.equal((await app.writeRules(app.same)).status, 401);
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
});

test("登入後權限被收回回 403，帶舊密碼也一樣", async (t) => {
  const app = await startApp(t);
  await app.centralLogin();
  app.permission.allowed = [];
  assert.equal((await app.writeRules({ ...app.same, ...PASSWORD })).status, 403);
  assert.equal((await app.request("/api/admin/session")).status, 403);
  assert.equal(app.audits.length, 0);
});

for (const [name, end] of [
  ["中央撤銷", async (app: Awaited<ReturnType<typeof startApp>>) => { app.central.state.revokedSids = ["sid-1"]; await app.waitForRevocationPoll(); }],
  ["超過 session_exp", async (app: Awaited<ReturnType<typeof startApp>>) => { app.clock.offset = 36_001_000; }],
] as const) {
  test(`${name}後下一個請求 401，不落回同時帶著的舊密碼`, async (t) => {
    const app = await startApp(t);
    await app.centralLogin();
    await end(app);
    const reply = await app.writeRules({ ...app.same, ...PASSWORD });
    assert.equal(reply.status, 401);
    assert.equal(app.jar.has("daos_auth"), false);
    assert.equal(app.audits.length, 0);
  });
}

test("跨站請求檢查只套用在員工 cookie 登入的寫入", async (t) => {
  const app = await startApp(t);
  await app.centralLogin();
  for (const headers of [{}, { origin: "https://evil.invalid" }, { origin: "null" }, { referer: "https://evil.invalid/x" }, { origin: "https://evil.invalid", ...PASSWORD }]) {
    assert.equal((await app.writeRules(headers as Record<string, string>)).status, 403, JSON.stringify(headers));
  }
  assert.equal(app.audits.length, 0);
  assert.equal((await app.writeRules({ referer: `${app.base}${PAGE}` })).status, 200);
  assert.equal((await app.request("/api/admin/session")).status, 200);
});

test("登出清掉 cookie 並交給中央撤銷 sid；跨站登出被拒", async (t) => {
  const app = await startApp(t);
  for (const [path, target] of [["/__auth/logout", "/session/end?client_id=co-teaching"], ["/__auth/logout-all", "/session/end-all"]]) {
    await app.centralLogin();
    assert.equal((await app.request(path, "POST", undefined, { origin: "https://evil.invalid" })).status, 403);
    const reply = await app.request(path, "POST", undefined, app.same);
    assert.deepEqual([reply.status, reply.location], [303, `${app.central.issuer}${target}`]);
    assert.equal((await app.writeRules()).status, 401);
  }
});

test("教練入口與教師入口：有權限的員工視同管理員，紀錄記個人", async (t) => {
  const app = await startApp(t);
  assert.equal((await app.request("/api/coach-portal/me/synthetic-coach")).status, 403);
  assert.equal((await app.request("/test/teacher-portal")).status, 503);
  await app.centralLogin();
  assert.equal((await app.request("/api/coach-portal/me/synthetic-coach")).status, 200);
  assert.equal((await app.request("/test/teacher-portal")).status, 200);
  const save = await app.request("/api/coach-portal/availability", "POST", { coachName: "別位虛構教練", weekStart: "2026-12-21", slots: [] }, app.same);
  assert.equal(save.status, 200);
  assert.deepEqual(app.audits.map((entry) => entry.actor), ["9000001 測試甲"]);
});

test("教練、LINE、教師連結、內部喚醒、MCP、健康檢查路徑不受員工 cookie 影響", async (t) => {
  t.mock.method(console, "error", () => {});
  const app = await startApp(t);
  const probe = async () => {
    const results: unknown[] = [];
    for (const [path, method, body] of [
      ["/api/internal/notification-wake", "POST", {}],
      ["/api/mcp", "GET"],
      ["/api/mcp", "POST", {}],
      ["/api/grok-scheduling-mcp", "POST", {}],
      ["/api/auth/line/status", "GET"],
      ["/api/auth/line/exchange", "POST", { token: "none" }],
      ["/api/coach-portal/availability", "POST", { coachName: "虛構教練", weekStart: "2026-12-21", slots: [] }],
      ["/api/synthetic-school/teacher/me", "GET"],
      ["/api/deployment-test", "GET"],
    ] as const) {
      const reply = await app.request(path, method, body);
      results.push([path, method, reply.status, reply.body?.code ?? reply.body?.message ?? null]);
    }
    return results;
  };
  const anonymous = await probe();
  app.jar.set("daos_auth", "broken");
  assert.deepEqual(await probe(), anonymous);
  await app.centralLogin();
  // 教練填班那一列在員工登入下依任務改由員工身分判斷（沒帶 Origin 所以不算管理員），結果仍相同
  assert.deepEqual(await probe(), anonymous);
});

test("MCP 授權頁：登入中的員工免密碼授權，跨站送出被拒；沒登入仍可用舊密碼", async (t) => {
  const app = await startApp(t);
  const query = new URLSearchParams({ client_id: "synthetic-client", redirect_uri: "http://127.0.0.1:9/cb", response_type: "code", code_challenge: "c".repeat(43), code_challenge_method: "S256" }).toString();
  const anonymous = await app.request(`/authorize?${query}`);
  assert.match(anonymous.body, /name="password"/);
  assert.equal((await app.request("/authorize", "POST", query)).status, 401);
  assert.equal((await app.request("/authorize", "POST", `${query}&password=synthetic-staff-admin`)).status, 302);
  await app.centralLogin();
  const page = await app.request(`/authorize?${query}`);
  assert.doesNotMatch(page.body, /name="password"/);
  assert.match(page.body, /9000001 測試甲/);
  assert.equal(app.oauthCodes.length, 1);
  assert.equal((await app.request("/authorize", "POST", query, { origin: "https://evil.invalid" })).status, 401);
  assert.equal(app.oauthCodes.length, 1);
  assert.equal((await app.request("/authorize", "POST", query, app.same)).status, 302);
  assert.equal(app.oauthCodes.length, 2);
});

const authorizeQuery = (redirectUri: string) => new URLSearchParams({ client_id: "synthetic-client", redirect_uri: redirectUri, response_type: "code", code_challenge: "c".repeat(43), code_challenge_method: "S256" }).toString();

test("MCP 授權頁顯示的回呼位置是這次實際要導向的主機", async (t) => {
  const app = await startApp(t);
  app.redirectUris.splice(0, 1, "https://first.example/cb", "https://second.example/cb");
  await app.centralLogin();
  const page = await app.request(`/authorize?${authorizeQuery("https://second.example/cb")}`);
  assert.match(page.body, /回呼位置：second\.example</);
  assert.doesNotMatch(page.body, /回呼位置：first\.example/);
  const reply = await app.request("/authorize", "POST", authorizeQuery("https://second.example/cb"), app.same);
  assert.equal(new URL(reply.location!).host, "second.example");
});

test("員工授權 MCP 時操作紀錄留下員工與 clientId，不含授權碼；舊密碼授權不另記", async (t) => {
  const app = await startApp(t);
  const query = authorizeQuery(app.redirectUris[0]);
  assert.equal((await app.request("/authorize", "POST", `${query}&password=synthetic-staff-admin`)).status, 302);
  assert.equal(app.audits.length, 0);
  await app.centralLogin();
  const reply = await app.request("/authorize", "POST", query, app.same);
  assert.deepEqual(app.audits, [{ actor: "9000001 測試甲", requestId: null, action: "mcp.authorize", entity: "mcp_client", entityId: "synthetic-client" }]);
  assert.ok(!JSON.stringify(app.audits).includes(new URL(reply.location!).searchParams.get("code")!));
});

test("未登入或登入過期時查登入狀態不寫 app_log，其他拒絕照記", async (t) => {
  const app = await startApp(t);
  assert.equal((await app.request("/api/admin/session")).status, 401);
  await app.centralLogin();
  app.clock.offset = 36_001_000;
  assert.equal((await app.request("/api/admin/session")).status, 401);
  assert.equal((await app.writeRules(app.same)).status, 401);
  assert.deepEqual((await app.appLogRows()).map((row) => [row.route, row.status]), [["/api/admin/settings/coach-rules", 401]]);
});

test("四種角色放行，其他角色與空角色拒絕", async () => {
  const { canAccessAdmin } = await import("./staffPermissions");
  for (const role of ["主管職", "行政專員", "資訊工程師", "行政櫃台"]) {
    assert.equal(await canAccessAdmin([role]), true, role);
    assert.equal(await canAccessAdmin(["教練", role]), true, role);
  }
  for (const roles of [[], [""], ["教練"], ["救生員", "教練"], ["行政櫃台 "], ["constructor"]]) {
    assert.equal(await canAccessAdmin(roles), false, JSON.stringify(roles));
  }
});

test("中央連不上時導回後台頁，舊登入可用", async (t) => {
  const app = await startApp(t, (_issuer, base) => fullEnv("http://127.0.0.1:1", base));
  const reply = await app.request("/__auth/login");
  assert.deepEqual([reply.status, reply.location], [303, `${PAGE}?central=down`]);
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
});

test("登入逾時回後台頁重來，中央拒絕時帶無權限原因", async (t) => {
  const app = await startApp(t);
  const expired = await app.request("/__auth/callback?code=fake-code&state=old");
  assert.deepEqual([expired.status, expired.location], [303, PAGE]);
  const start = await app.request("/__auth/login");
  const state = new URL(start.location!).searchParams.get("state");
  const denied = await app.request(`/__auth/callback?error=access_denied&state=${state}`);
  assert.deepEqual([denied.status, denied.location], [303, `${PAGE}?central=denied`]);
});

test("環境變數全沒設：不掛、不出聲，舊登入行為不變", async (t) => {
  const error = t.mock.method(console, "error", () => {});
  const app = await startApp(t, () => ({}));
  assert.deepEqual((await app.request("/api/admin/session")).body, { centralLogin: false, legacyLogin: true });
  assert.equal((await app.request("/__auth/login")).status, 404);
  app.jar.set("daos_auth", "leftover");
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
  assert.equal((await app.writeRules({})).status, 401);
  assert.deepEqual(app.audits.map((entry) => entry.actor), ["共用管理員"]);
  assert.equal(error.mock.callCount(), 0);
});

test("只設一部分或建立失敗：停用、日誌只列名稱，伺服器照常", async (t) => {
  const error = t.mock.method(console, "error", () => {});
  const partial = await startApp(t, (issuer) => ({ DAOS_AUTH_ISSUER: issuer, DAOS_AUTH_COOKIE_SECRET: COOKIE_SECRET }));
  const broken = await startApp(t, (issuer, base) => ({ ...fullEnv(issuer, base), DAOS_AUTH_COOKIE_SECRET: "too-short" }));
  for (const app of [partial, broken]) {
    assert.deepEqual((await app.request("/api/admin/session")).body, { centralLogin: false, legacyLogin: true });
    assert.equal((await app.writeRules(PASSWORD)).status, 200);
  }
  const output = error.mock.calls.flatMap((call) => call.arguments).join(" ");
  assert.match(output, /DAOS_AUTH_CLIENT_SECRET/);
  assert.match(output, /DAOS_AUTH_BASE_URL/);
  for (const value of [COOKIE_SECRET, "too-short", partial.central.issuer]) assert.ok(!output.includes(value));
});

test("掛在既有登入之後、功能模組之前", async () => {
  const source = await readFile(new URL("../../routes.ts", import.meta.url), "utf8");
  const order = ["registerNotificationWakeRoutes(app)", "await setupAuth(app)", "installStaffAuth(app)", "registerAllModules(app)", "registerSchedulingOAuthRoutes(app)"].map((call) => source.indexOf(call));
  assert.ok(order.every((index) => index >= 0), String(order));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("確認權杖改用 SCHEDULE_CONFIRM_SECRET，不再用管理密碼當金鑰", async () => {
  const { env } = await import("../../config/env");
  assert.equal(env.scheduleConfirmSecret, "synthetic-confirm-secret");
  for (const file of ["../../infrastructure/scheduling/composition.ts", "../../adapters/repositories/schedule-batch.repository.ts"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.match(source, /env\.scheduleConfirmSecret/);
    assert.doesNotMatch(source, /env\.adminPassword/);
  }
});

/** 模擬正式站；breakGlass 是中央停機時的緊急入口。模組載入完才改，兩個變數都在呼叫時讀。 */
function production(t: TestContext, breakGlass = false) {
  const before = { NODE_ENV: process.env.NODE_ENV, DAOS_AUTH_BREAK_GLASS: process.env.DAOS_AUTH_BREAK_GLASS };
  process.env.NODE_ENV = "production";
  if (breakGlass) process.env.DAOS_AUTH_BREAK_GLASS = "1"; else delete process.env.DAOS_AUTH_BREAK_GLASS;
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
}

/** 教練與公開頁實際呼叫的路由。 */
const PUBLIC_ROUTES = [
  "/api/coaches",
  "/api/coach-schedules?coachName=x&startDate=2026-12-21&endDate=2026-12-27",
  "/api/venues",
  "/api/venue-infos",
  "/api/time-slots",
  "/api/schedules?startDate=2026-12-21&endDate=2026-12-27",
  "/api/schedules/2026-12-21",
  "/api/schedules/vacant?venueId=1&startDate=2026-12-21&endDate=2026-12-27",
  "/api/conflicts/2026-12-21",
  "/api/settings/coach-rules",
  "/api/coach-portal/my-schedule?coachName=x&startDate=2026-12-21&endDate=2026-12-27",
  "/api/auth/line/status",
  "/api/deployment-test",
];

const assertPublicOpen = async (app: Awaited<ReturnType<typeof startApp>>) => {
  for (const path of PUBLIC_ROUTES) assert.equal((await app.request(path)).status, 200, path);
};

test("正式部署漏設 NODE_ENV：舊密碼一樣不能用", async (t) => {
  const app = await startApp(t);
  production(t);
  delete process.env.NODE_ENV;
  const before = process.env.REPLIT_DEPLOYMENT;
  process.env.REPLIT_DEPLOYMENT = "1";
  t.after(() => { if (before === undefined) delete process.env.REPLIT_DEPLOYMENT; else process.env.REPLIT_DEPLOYMENT = before; });
  assert.equal((await app.request("/api/admin/verify-password", "POST", {}, PASSWORD)).status, 404);
  assert.equal((await app.writeRules(PASSWORD)).status, 401);
});

test("正式站：舊密碼登入路由 404，舊密碼不論放哪裡都是 401，員工登入與公開頁不受影響", async (t) => {
  const app = await startApp(t);
  production(t);
  for (const path of ["/api/admin/verify-password", "/api/admin/verify-password?password=synthetic-staff-admin"]) {
    assert.equal((await app.request(path, "POST", {}, PASSWORD)).status, 404, path);
  }
  const header = await app.writeRules(PASSWORD);
  assert.deepEqual([header.status, header.body], [401, { message: "尚未登入" }]);
  assert.equal((await app.request("/api/admin/coach-users?password=synthetic-staff-admin")).status, 401);
  assert.equal((await app.request("/api/admin/settings/coach-rules", "PUT", { content: "x", password: "synthetic-staff-admin" })).status, 401);
  assert.equal((await app.request("/api/coach-portal/me/synthetic-coach", "GET", undefined, PASSWORD)).status, 403);
  assert.equal((await app.request("/test/teacher-portal", "GET", undefined, PASSWORD)).status, 503);
  assert.deepEqual((await app.request("/api/admin/session")).body, { centralLogin: true, legacyLogin: false, message: "尚未登入" });
  assert.equal(app.audits.length, 0);
  await assertPublicOpen(app);
  await app.centralLogin();
  assert.equal((await app.writeRules(app.same)).status, 200);
  assert.equal(app.central.state.events.filter((event) => event.includes("break_glass")).length, 0);
});

test("正式站中央沒掛上：後台回 503，不上鎖與退回舊密碼都不行，公開頁照常", async (t) => {
  t.mock.method(console, "error", () => {});
  const app = await startApp(t, () => ({}));
  production(t);
  const unconfigured = { message: "登入服務尚未設定" };
  for (const headers of [{}, PASSWORD]) {
    const reply = await app.writeRules(headers as Record<string, string>);
    assert.deepEqual([reply.status, reply.body], [503, unconfigured]);
  }
  assert.equal((await app.request("/api/admin/coach-users?password=synthetic-staff-admin")).status, 503);
  assert.equal((await app.request("/api/admin/verify-password", "POST", {}, PASSWORD)).status, 404);
  const session = await app.request("/api/admin/session");
  assert.deepEqual([session.status, session.body], [503, { centralLogin: false, legacyLogin: false, ...unconfigured }]);
  const query = authorizeQuery(app.redirectUris[0]);
  const page = await app.request(`/authorize?${query}`);
  assert.equal(page.status, 503);
  assert.match(page.body, /登入服務尚未設定/);
  assert.doesNotMatch(page.body, /name="password"|<button/);
  assert.equal((await app.request("/authorize", "POST", `${query}&password=synthetic-staff-admin`)).status, 503);
  assert.equal(app.oauthCodes.length, 0);
  assert.equal(app.audits.length, 0);
  await assertPublicOpen(app);
});

test("正式站 MCP 授權頁：只有 Google 登入，登入後回到原授權頁再核准", async (t) => {
  const app = await startApp(t);
  production(t);
  const query = `${authorizeQuery(app.redirectUris[0])}&state=${"s".repeat(43)}&scope=scheduling%3Amanage`;
  const anonymous = await app.request(`/authorize?${query}`);
  assert.doesNotMatch(anonymous.body, /name="password"|<button/);
  const href = /href="(\/__auth\/login\?return_to=[^"]+)"[^>]*>使用 Google 登入</.exec(anonymous.body)?.[1];
  assert.ok(href, "授權頁要有 Google 登入連結");
  assert.equal((await app.request("/authorize", "POST", `${query}&password=synthetic-staff-admin`)).status, 401);
  assert.equal(app.oauthCodes.length, 0);
  const start = await app.request(href);
  const state = new URL(start.location!).searchParams.get("state");
  const back = await app.request(`/__auth/callback?code=fake-code&state=${state}`);
  assert.equal(back.status, 303);
  const returned = new URL(back.location!, app.base);
  assert.equal(returned.pathname, "/authorize");
  assert.deepEqual(Object.fromEntries(returned.searchParams), Object.fromEntries(new URLSearchParams(query)));
  const page = await app.request(back.location!);
  assert.match(page.body, /9000001 測試甲/);
  assert.equal((await app.request("/authorize", "POST", query, app.same)).status, 302);
  assert.equal(app.oauthCodes.length, 1);
});

test("緊急入口開著：正式站舊密碼可用，登入時回報中央", async (t) => {
  const app = await startApp(t);
  production(t, true);
  assert.equal((await app.request("/api/admin/session")).body.legacyLogin, true);
  assert.equal((await app.request("/api/admin/verify-password", "POST", {}, { "x-admin-password": "wrong" })).status, 401);
  assert.equal(app.central.state.events.filter((event) => event.includes("break_glass")).length, 0);
  assert.equal((await app.request("/api/admin/verify-password", "POST", {}, PASSWORD)).status, 200);
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
  assert.equal((await app.request("/authorize", "POST", `${authorizeQuery(app.redirectUris[0])}&password=synthetic-staff-admin`)).status, 302);
  assert.equal(app.central.state.events.filter((event) => event.includes("break_glass")).length, 2);
});

test("緊急入口開著且中央停機：舊密碼照樣可用", async (t) => {
  t.mock.method(console, "warn", () => {});
  const app = await startApp(t);
  production(t, true);
  await app.central.stop();
  assert.equal((await app.request("/api/admin/verify-password", "POST", {}, PASSWORD)).status, 200);
  assert.equal((await app.writeRules(PASSWORD)).status, 200);
});
