import { and, eq, inArray } from "drizzle-orm";
import { staffRoles } from "@shared/schema";
import { currentDb } from "../dbContext";

/** 角色對系統權限查 staff_roles；表不存在或查詢失敗會丟出例外，由呼叫端拒絕。 */
export async function canAccessAdmin(roles: string[]): Promise<boolean> {
  if (roles.length === 0) return false;
  const rows = await currentDb()
    .select({ roleCode: staffRoles.roleCode })
    .from(staffRoles)
    .where(and(inArray(staffRoles.roleCode, roles), eq(staffRoles.canAccessAdmin, true)))
    .limit(1);
  return rows.length > 0;
}
