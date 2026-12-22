import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { CentralStuck, SessionExpiredBar, StaffContext } from "@/components/staff-session";
import {
  clearCentralAttempt, decideAdminGate, fetchAdminSession, forgetAdminPassword, LOOP_MESSAGE,
  rememberAdminPassword, restoreAdminPassword, startCentralLogin, type AdminGate,
} from "@/lib/adminAuth";

interface PasswordProtectProps {
  children: React.ReactNode;
}

export default function PasswordProtect({ children }: PasswordProtectProps) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [gate, setGate] = useState<AdminGate | null>(null);

  useEffect(() => {
    void fetchAdminSession().then(({ status, body }) => {
      const next = decideAdminGate(status, body, window.location.search, restoreAdminPassword() !== null);
      if (next.view === "redirect") {
        if (!startCentralLogin(window.location)) setGate({ view: "stuck", message: LOOP_MESSAGE, canUseLegacy: true });
        return;
      }
      if (next.view === "staff") {
        clearCentralAttempt();
        forgetAdminPassword({ staffLogin: true });
      }
      setGate(next);
    });
  }, []);

  const legacy = gate?.view === "legacy";
  useEffect(() => {
    if (!legacy) return;
    const savedPassword = restoreAdminPassword();
    if (!savedPassword) {
      setIsLoading(false);
      return;
    }
    fetch("/api/admin/verify-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": savedPassword },
      body: JSON.stringify({}),
    }).then((res) => {
      if (!res.ok) throw new Error("expired");
      rememberAdminPassword(savedPassword);
      setIsAuthorized(true);
    }).catch(() => {
      forgetAdminPassword();
    }).finally(() => setIsLoading(false));
  }, [legacy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/verify-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        rememberAdminPassword(password);
        setIsAuthorized(true);
        toast({
          title: "驗證成功",
          description: "歡迎使用管理功能",
        });
      } else {
        toast({
          title: "密碼錯誤",
          description: "請輸入正確的管理密碼",
          variant: "destructive",
        });
        setPassword("");
      }
    } catch {
      toast({
        title: "連線失敗",
        description: "無法連到伺服器，請稍後再試",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (gate?.view === "staff") {
    return (
      <StaffContext.Provider value={gate.staff}>
        <SessionExpiredBar staff={gate.staff} />
        {children}
      </StaffContext.Provider>
    );
  }

  if (gate?.view === "stuck") {
    return <CentralStuck message={gate.message} canUseLegacy={gate.canUseLegacy} />;
  }

  if (!legacy || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-primary">載入中...</div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">管理功能驗證</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Input
                  type="password"
                  placeholder="請輸入管理密碼"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="input-password"
                />
              </div>
              <div className="space-y-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting}
                  data-testid="button-submit"
                >
                  {submitting ? "驗證中…" : "驗證"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setLocation('/coach')}
                  data-testid="button-back-to-coach"
                >
                  返回教練視圖
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
