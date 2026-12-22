import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// 在拋棄式 PostgreSQL 上跑權限表 SQL，確認查詢結果與「表不存在就丟例外」。
const url = process.env.AUDIT_PG_URL;
if (!url || process.env.CT_THROWAWAY_PG !== "1") throw new Error("Explicit isolated PostgreSQL URL and opt-in are required");
const isolated = new URL(url);
if (isolated.hostname !== "127.0.0.1" || !/^\/ct_(?:a1|ca3)_[a-zA-Z0-9_]+$/.test(isolated.pathname) || !isolated.port || isolated.port === "5432") throw new Error("Refusing a non-isolated PostgreSQL target");
process.env.DATABASE_URL ??= "postgres://unused:unused@127.0.0.1:1/isolated";

test("staff_roles SQL can be re-run and drives the admin permission lookup", { timeout: 60000 }, async () => {
  const pg = (await import("pg")).default;
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const schema = await import("@shared/schema");
  const { setBaseDbForTest } = await import("./shared/dbContext");
  const { canAccessAdmin } = await import("./shared/auth/staffPermissions");
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  setBaseDbForTest(drizzle(pool, { schema }));
  try {
    // 只在暫時 schema 操作，不動其他測試的資料表。
    await pool.query("DROP SCHEMA IF EXISTS staff_roles_test CASCADE; CREATE SCHEMA staff_roles_test; SET search_path TO staff_roles_test");
    await assert.rejects(canAccessAdmin(["行政櫃台"]));
    const sql = await readFile(new URL("../migrations/manual/20261222_staff_roles.sql", import.meta.url), "utf8");
    await pool.query(sql);
    await pool.query(sql);
    for (const role of ["主管職", "行政專員", "資訊工程師", "行政櫃台"]) assert.equal(await canAccessAdmin([role]), true, role);
    assert.equal(await canAccessAdmin(["虛構角色"]), false);
    assert.equal(await canAccessAdmin([]), false);
    await pool.query("UPDATE staff_roles SET can_access_admin = false");
    assert.equal(await canAccessAdmin(["主管職"]), false);
    await pool.query("DROP SCHEMA staff_roles_test CASCADE");
  } finally {
    setBaseDbForTest(null);
    await pool.end();
  }
});
