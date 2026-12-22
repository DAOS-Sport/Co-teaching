/** 可以進入系統後台的員工角色。 */
const ADMIN_ROLES: ReadonlySet<string> = new Set(["主管職", "行政專員", "資訊工程師", "行政櫃台"]);

export const canAccessAdmin = (roles: string[]): boolean => roles.some((role) => ADMIN_ROLES.has(role));
