// 員工中央登入的畫面元件：停下說明、登出表單、登入過期提示。
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { queryClient } from "@/lib/queryClient";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminReturnUrl, clearCentralAttempt, fetchAdminSession, startCentralLogin, watchStaffSession, type Staff } from "@/lib/adminAuth";

export const StaffContext = createContext<Staff | null>(null);

/** 登出要用表單送出，瀏覽器才會跟著中央的轉址走。 */
export function LogoutForm({ action, label, className }: { action: "/__auth/logout" | "/__auth/logout-all"; label: string; className?: string }) {
  return (
    <form method="post" action={action}>
      <button type="submit" className={className ?? "text-xs text-muted-foreground underline"}>{label}</button>
    </form>
  );
}

/** 員工姓名與登出；舊登入時不顯示任何東西。 */
export function StaffMenu() {
  const staff = useContext(StaffContext);
  if (!staff) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs whitespace-nowrap">{staff.name}</span>
      <LogoutForm action="/__auth/logout" label="登出" />
      <LogoutForm action="/__auth/logout-all" label="登出所有裝置" />
    </div>
  );
}

export function GoogleLoginButton() {
  return (
    <Button type="button" className="w-full" onClick={() => { clearCentralAttempt(); startCentralLogin(window.location); }} data-testid="button-google-login">
      使用 Google 登入
    </Button>
  );
}

export function CentralStuck({ message, canUseLegacy, switchAccount }: { message: string; canUseLegacy: boolean; switchAccount: boolean }) {
  const page = window.location;
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle className="text-center">員工登入</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-center">
          <p className="text-sm">{message}</p>
          {switchAccount ? (
            <LogoutForm action="/__auth/logout" label="換 Google 帳號登入" className={buttonVariants({ className: "w-full" })} />
          ) : (
            <>
              <GoogleLoginButton />
              <LogoutForm action="/__auth/logout" label="換帳號登入" />
            </>
          )}
          {canUseLegacy && (
            <a className="block text-xs underline" href={`${page.pathname}?legacy=1`}>使用舊登入</a>
          )}
          <a className="block text-xs underline" href="/coach">返回教練視圖</a>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * 員工登入過期或被撤銷時只在上方提示，畫面與正在填的內容保持原狀。
 */
export function SessionExpiredBar({ staff }: { staff: Staff }) {
  const [message, setMessage] = useState<string | null>(null);
  const check = useCallback(async () => {
    const { status, body } = await fetchAdminSession();
    if (status === 0) return status;
    const session = body as { staff?: Staff; message?: string } | null;
    if (status === 200 && session?.staff?.employeeCode === staff.employeeCode) {
      setMessage((previous) => {
        if (previous) void queryClient.refetchQueries({ predicate: (query) => query.state.status === "error" });
        return null;
      });
    } else if (status === 200) {
      setMessage("登入的員工已經換人。請重新整理頁面後再操作。");
    } else if (status === 401) {
      setMessage("登入已過期。請在新分頁重新登入，再回到這一頁繼續操作。");
    } else {
      setMessage(session?.message || "目前無法確認登入狀態。");
    }
    return status;
  }, [staff.employeeCode]);

  useEffect(() => {
    // 有些頁面直接用 fetch，錯誤不會經過 react-query，所以另外定時確認。
    const watcher = watchStaffSession(check);
    const onFocus = () => void watcher.check();
    const onFailure = (event: { type: string; action?: { type: string } }) => {
      if (event.type === "updated" && event.action?.type === "error") void watcher.check();
    };
    const offQueries = queryClient.getQueryCache().subscribe(onFailure);
    const offMutations = queryClient.getMutationCache().subscribe(onFailure);
    window.addEventListener("focus", onFocus);
    return () => {
      offQueries();
      offMutations();
      watcher.stop();
      window.removeEventListener("focus", onFocus);
    };
  }, [check]);

  if (!message) return null;
  return (
    // 對話框開著時 body 會停用點擊；提示條要自己開回來，且按它不能讓對話框關掉。
    <div
      role="alert"
      className="pointer-events-auto fixed inset-x-0 top-0 z-[100] bg-amber-100 border-b border-amber-400 px-3 py-2 text-center text-sm text-amber-900"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {message}{" "}
      <a className="underline font-semibold" href={`/__auth/login?return_to=${encodeURIComponent(adminReturnUrl(window.location))}`} target="_blank" rel="noopener">重新登入</a>
    </div>
  );
}
