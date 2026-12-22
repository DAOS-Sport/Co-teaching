/* daos-auth-client v0.1.0 */
import type { IncomingHttpHeaders } from 'node:http';
import type { Request, RequestHandler, Response, Router } from 'express';

export interface StaffProfile {
    employmentStatus: string;
    accountStatus: string | null;
    employmentType: string | null;
    grade: string | null;
}
export interface StaffIdentity {
    employeeCode: string;
    name: string;
    roles: string[];
    venues: string[];
    profile: StaffProfile;
    sid: string;
    expiresAt: number;
}
export interface LoginIdentity extends StaffIdentity {
    email: string;
    systemGroups: string[];
}
export interface AuthStatus {
    loggedIn: boolean;
    employeeCode?: string;
    name?: string;
    roles?: string[];
    venues?: string[];
    profile?: StaffProfile;
    expiresAt?: number;
}
export interface DaosAuthOptions {
    issuer: string;
    clientId: string;
    clientSecret: string;
    cookieSecret: string;
    baseUrl: string;
    routePrefix?: string;
    now?: () => number;
    revocationPollMs?: number;
    directReturn?: boolean;
    afterLogin?: (identity: LoginIdentity, req: Request, res: Response) => Promise<void> | void;
}
export interface DaosAuth {
    router: Router;
    identify: RequestHandler;
    requireStaff: RequestHandler;
    readStaff: (headers: IncomingHttpHeaders | Record<string, string | string[] | undefined>) => StaffIdentity | null;
    renderNoAccess: (res: Response) => void;
    breakGlassEnabled: () => boolean;
    reportBreakGlass: (note?: string) => Promise<void>;
    close: () => void;
}
declare global {
    namespace Express {
        interface Request {
            staff?: StaffIdentity;
        }
    }
}

export declare const STAFF_COOKIE_NAME = "daos_auth";
export declare const TX_COOKIE_NAME = "daos_auth_tx";
export declare const STAFF_COOKIE_KEY_LABEL = "daos_auth";
export declare const TX_COOKIE_KEY_LABEL = "daos_auth_tx";
export interface CookieKeyContext {
    issuer: string;
    clientId: string;
    baseUrl: string;
}
export declare function deriveCookieSigningKey(cookieSecret: string, purposeLabel: string, context: CookieKeyContext): string;
export interface StaffCookiePayload {
    e: string;
    sid: string;
    exp: number;
    r: string[];
    v: string[];
    n: string;
    p: StaffProfile;
}
export interface TxCookiePayload {
    v: string;
    s: string;
    rt: string;
    exp: number;
}
export declare function assertCookieSecret(secret: string): void;
export declare function signCookieJson<T>(payload: T, secret: string): string;
export declare function verifyCookieJson<T>(raw: string | undefined, secret: string): T | null;
export declare function signStaffCookie(payload: StaffCookiePayload, secret: string): string;
export declare function verifyStaffCookie(raw: string | undefined, secret: string, nowMs?: number): StaffCookiePayload | null;
export declare function verifyTxCookie(raw: string | undefined, secret: string, nowMs?: number): TxCookiePayload | null;
export declare function buildDaosAuthCookieHeader(value: string, opts: {
    maxAgeSec: number;
    secure: boolean;
}): string;
export declare function buildTxCookieHeader(value: string, opts: {
    maxAgeSec: number;
    secure: boolean;
}): string;
export declare function buildClearCookieHeader(name: string, opts: {
    secure: boolean;
}): string;
export declare function parseCookies(cookieHeader: string | string[] | undefined): Record<string, string>;

export declare function sanitizeReturnTo(raw: unknown): string;

export declare function isNonNavigateFetch(req: Pick<Request, 'headers'>): boolean;
export declare function isApiRequest(req: Pick<Request, 'headers'>): boolean;
export declare function renderNoAccess(res: Response): void;
export declare function renderCentralUnavailable(req: Request, res: Response): void;

export declare function createDaosAuth(options: DaosAuthOptions): DaosAuth;
