import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import {
  adminAuthHeaders, adminPassword, adminReturnUrl, decideAdminGate, forgetAdminPassword,
  rememberAdminPassword, restoreAdminPassword, startCentralLogin, watchStaffSession,
} from "./adminAuth";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}
Object.assign(globalThis, { sessionStorage: fakeStorage(), localStorage: fakeStorage() });

const staff = { employeeCode: "9000001", name: "測試甲" };

const open = { centralLogin: true, legacyLogin: true };
const closed = { centralLogin: true, legacyLogin: false };

test("舊登入可用且中央未啟用時走舊登入", () => {
  assert.deepEqual(decideAdminGate(200, { centralLogin: false, legacyLogin: true }, "?legacy=1"), { view: "legacy", googleLogin: false });
});

test("舊登入可用時：已登入放行、未登入導向、?legacy=1 顯示舊密碼", () => {
  assert.deepEqual(decideAdminGate(200, { ...open, staff }, ""), { view: "staff", staff });
  assert.equal(decideAdminGate(401, open, "").view, "redirect");
  assert.deepEqual(decideAdminGate(401, open, "?legacy=1"), { view: "legacy", googleLogin: true });
});

test("這個分頁已用舊密碼登入時，不強制導向中央（舊登入可用時不中斷）", () => {
  assert.deepEqual(decideAdminGate(401, open, "", true), { view: "legacy", googleLogin: true });
  assert.equal(decideAdminGate(200, { ...open, staff }, "", true).view, "staff");
  assert.equal(decideAdminGate(403, open, "", true).view, "stuck");
});

test("舊登入不可用時：?legacy=1 與殘留舊密碼都當成沒登入", () => {
  assert.equal(decideAdminGate(401, closed, "?legacy=1").view, "redirect");
  assert.equal(decideAdminGate(401, closed, "", true).view, "redirect");
});

test("中央連不上、拒絕或沒權限時停下來說明，不自動導向", () => {
  for (const [body, legacy] of [[open, true], [closed, false]] as const) {
    for (const search of ["?central=down", "?central=denied"]) {
      const gate = decideAdminGate(401, body, search);
      assert.ok(gate.view === "stuck" && gate.message, search);
      assert.equal(gate.canUseLegacy, legacy);
      assert.equal(gate.message.includes("舊登入"), legacy);
      // 沒權限的帳號再按一次登入也一樣，要先登出換帳號
      assert.equal(gate.switchAccount, search === "?central=denied");
    }
  }
  // 已持有中央 cookie 時舊密碼不會被接受，只給重試與換帳號
  for (const status of [403, 503]) {
    const gate = decideAdminGate(status, { ...open, message: "沒有此系統權限" }, "");
    assert.deepEqual(gate, { view: "stuck", message: "沒有此系統權限", canUseLegacy: false, switchAccount: status === 403 });
  }
});

test("查不到狀態或正式站未設定中央：不給舊表單，停在有 Google 登入按鈕的畫面", () => {
  for (const [status, body] of [[0, null], [500, null], [503, { centralLogin: false, legacyLogin: false, message: "登入服務尚未設定" }]] as const) {
    const gate = decideAdminGate(status, body, "?legacy=1", true);
    assert.ok(gate.view === "stuck" && gate.message, String(status));
    assert.deepEqual([gate.canUseLegacy, gate.switchAccount], [false, false]);
  }
});

test("返回網址去掉 legacy、central 參數，且只能是本站路徑", () => {
  assert.equal(adminReturnUrl({ pathname: "/mgt-x9k7p2/assign", search: "?week=2&central=down&legacy=1", hash: "#a" }), "/mgt-x9k7p2/assign?week=2#a");
  assert.equal(adminReturnUrl({ pathname: "//evil.invalid/x", search: "", hash: "" }), "/evil.invalid/x");
});

test("導向中央有防迴圈：短時間內第二次不再導向", () => {
  const visited: string[] = [];
  const page = { pathname: "/mgt-x9k7p2/class-edit", search: "", hash: "", replace: (url: string) => { visited.push(url); } };
  assert.equal(startCentralLogin(page, 100_000), true);
  assert.equal(startCentralLogin(page, 105_000), false);
  assert.deepEqual(visited, ["/__auth/login?return_to=%2Fmgt-x9k7p2%2Fclass-edit"]);
  assert.equal(startCentralLogin(page, 200_000), true);
});

test("員工登入後清掉舊密碼，之後不再帶 x-admin-password；舊登入重新記住", () => {
  rememberAdminPassword("synthetic", 0);
  assert.deepEqual(adminAuthHeaders(), { "x-admin-password": "synthetic" });
  forgetAdminPassword({ staffLogin: true });
  assert.deepEqual(adminAuthHeaders(), {});
  assert.equal(restoreAdminPassword(0), null);
  // 別的分頁 sessionStorage 裡還留著舊密碼，也不再送出
  sessionStorage.setItem("admin-password", "stale");
  assert.equal(adminPassword(), "");
  rememberAdminPassword("synthetic", 0);
  assert.equal(adminPassword(), "synthetic");
});

test("確認已過期後停止定時查詢，重新登入後恢復", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let status = 200;
  let calls = 0;
  const watcher = watchStaffSession(async () => { calls += 1; return status; }, 1000);
  const tick = async () => { t.mock.timers.tick(1000); await new Promise((resolve) => setImmediate(resolve)); };
  await tick();
  status = 0;
  await tick();
  await tick();
  assert.equal(calls, 3, "連線失敗不算過期");
  status = 401;
  await tick();
  await tick();
  await tick();
  assert.equal(calls, 4, "過期後不再定時查詢");
  status = 200;
  await watcher.check();
  await tick();
  assert.equal(calls, 6, "重新登入後恢復");
  watcher.stop();
  await watcher.check();
  await tick();
  assert.equal(calls, 7, "停用後不再啟動計時");
});

test("舊密碼只有 adminAuth.ts 直接讀寫瀏覽器儲存", async () => {
  const root = new URL("../", import.meta.url);
  const offenders: string[] = [];
  for (const file of await readdir(root, { recursive: true })) {
    const path = file.replaceAll("\\", "/");
    if (!/\.tsx?$/.test(path) || path.startsWith("lib/adminAuth")) continue;
    if (/["']admin-(password|session)["']|["']admin_authorized["']/.test(await readFile(new URL(path, root), "utf8"))) offenders.push(path);
  }
  assert.deepEqual(offenders, []);
});
