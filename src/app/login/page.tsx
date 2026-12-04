"use client";
/** 登录与注册页：前期默认账号密码登录/注册，支持切换手机验证码；未配置后端时不假成功。 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { featureFlags } from "@/shared/config/features";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";

type LoginMethod = "account" | "phone";
type AuthMode = "login" | "register";

const METHOD_OPTIONS = [
  { value: "account" as const, label: "账号密码" },
  { value: "phone" as const, label: "手机验证码" },
];

export default function LoginPage() {
  const router = useRouter();
  const { configured, user, loginWithAccount, registerWithAccount } = useMistoSdk();
  const [method, setMethod] = useState<LoginMethod>("account");
  const [mode, setMode] = useState<AuthMode>("login");
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [legalKind, setLegalKind] = useState<"terms" | "privacy" | null>(null);

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  const handleSendCode = () => {
    if (!configured) {
      setError("尚未配置 .env.local 中的 IM 导航地址，暂无法发送真实短信验证码");
      return;
    }
    setError("短信验证码登录需先完成后端短信网关对接，前期请使用「账号密码」登录");
  };

  const handleSubmit = async () => {
    if (busy) return;
    if (!agreed) {
      setError("请先阅读并勾选《晨雾语社用户协议》与《隐私政策》");
      return;
    }
    if (method === "phone") {
      if (phone.trim().length < 11 || code.trim().length < 4) {
        setError("请输入正确的 11 位手机号和短信验证码");
        return;
      }
      setError("手机验证码通道待接入短信服务，前期请切换「账号密码」登录");
      return;
    }
    if (!account.trim() || password.length < 6) {
      setError("请输入账号，且密码不少于 6 位");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await loginWithAccount(account, password);
      } else {
        await registerWithAccount(account, password);
      }
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 bg-[var(--e-bg)] overflow-hidden">
      <div
        className="pointer-events-none absolute -top-28 right-12 w-[460px] h-[460px] rounded-full opacity-70"
        style={{ background: "var(--e-aura-1)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-1/4 w-[420px] h-[420px] rounded-full opacity-70"
        style={{ background: "var(--e-aura-2)" }}
      />

      <section className="relative z-10 w-full max-w-[420px] rounded-2xl bg-[var(--e-surface)] border border-[var(--e-border)] shadow-[var(--e-shadow)] p-7 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full misto-orb mx-auto" />
          <h1 className="text-xl font-semibold tracking-tight">
            {mode === "login" ? "登录 晨雾语社 · Misto" : "注册 晨雾语社账号"}
          </h1>
          <p className="text-xs text-[var(--e-muted)]">少爬楼，多同频 · 轻量兴趣社群</p>
        </div>

        <div className="flex justify-center">
          <SegmentedControl<LoginMethod>
            value={method}
            options={METHOD_OPTIONS}
            onChange={(next) => {
              setMethod(next);
              setError("");
            }}
          />
        </div>

        <div className="space-y-3">
          {method === "account" ? (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--e-ink2)]">账号</label>
                <input
                  type="text"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder="请输入账号 / 手机号 / 邮箱"
                  className="w-full h-[38px] px-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)] outline-none text-sm text-[var(--e-ink)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--e-ink2)]">密码</label>
                <div className="flex items-center gap-2 h-[38px] px-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)]">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="至少 6 位密码"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSubmit();
                    }}
                    className="flex-1 bg-transparent outline-none text-sm text-[var(--e-ink)]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "隐藏密码" : "显示密码"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-[var(--e-muted)] hover:text-[var(--e-ink)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--e-ink2)]">手机号</label>
                <div className="flex items-center gap-2 h-[38px] px-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)]">
                  <span className="text-xs font-medium text-[var(--e-muted)]">+86</span>
                  <input
                    type="tel"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="请输入 11 位手机号"
                    className="flex-1 bg-transparent outline-none text-sm text-[var(--e-ink)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--e-ink2)]">短信验证码</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="6 位验证码"
                    className="flex-1 h-[38px] px-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)] outline-none text-sm text-[var(--e-ink)]"
                  />
                  <Button
                    variant="glass"
                    className="h-[38px] px-3.5 shrink-0"
                    onClick={handleSendCode}
                  >
                    获取验证码
                  </Button>
                </div>
              </div>
            </>
          )}

          <label className="flex items-start gap-2 pt-1 text-xs text-[var(--e-muted)] cursor-pointer leading-relaxed">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 accent-[var(--e-accent)]"
            />
            <span>
              我已阅读并同意
              <button
                type="button"
                onClick={() => setLegalKind("terms")}
                className="underline mx-1 text-[var(--e-accent)] cursor-pointer"
              >
                《晨雾语社用户协议》
              </button>
              与
              <button
                type="button"
                onClick={() => setLegalKind("privacy")}
                className="underline ml-1 text-[var(--e-accent)] cursor-pointer"
              >
                《隐私政策》
              </button>
            </span>
          </label>

          {error && (
            <div className="text-xs px-3 py-2 rounded-lg bg-[rgba(239,68,68,0.08)] text-[var(--e-danger)] leading-relaxed">
              {error}
            </div>
          )}

          <Button
            variant="primary"
            className="w-full h-10 text-sm"
            disabled={busy}
            onClick={() => void handleSubmit()}
          >
            {busy ? "正在连接…" : mode === "login" ? "登录" : "注册并登录"}
          </Button>

          {method === "account" && (
            <div className="flex items-center justify-between text-xs text-[var(--e-muted)] pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === "login" ? "register" : "login"));
                  setError("");
                }}
                className="text-[var(--e-accent)] hover:underline cursor-pointer"
              >
                {mode === "login" ? "没有账号？去注册" : "已有账号？返回登录"}
              </button>
              <span>忘记密码请联系管理员或用手机重置</span>
            </div>
          )}
        </div>

        {/* 第三方登录仅在 NEXT_PUBLIC_ENABLE_OAUTH=true 时开放 */}
        {featureFlags.enableOAuth && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3 text-[11px] text-[var(--e-muted)]">
              <span className="flex-1 h-px bg-[var(--e-border)]" />
              <span>或使用第三方账号登录</span>
              <span className="flex-1 h-px bg-[var(--e-border)]" />
            </div>
            <div
              className={
                featureFlags.enableGoogleLogin ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"
              }
            >
              <Button variant="glass" className="h-9" onClick={() => setError("微信开放平台尚未配置")}>
                <span className="w-2 h-2 rounded-full bg-[#07C160]" />
                <span>微信</span>
              </Button>
              <Button variant="glass" className="h-9" onClick={() => setError("Sign in with Apple 尚未配置")}>
                <span>Apple</span>
              </Button>
              {featureFlags.enableGoogleLogin && (
                <Button variant="glass" className="h-9" onClick={() => setError("Google OAuth 尚未配置")}>
                  <span>Google</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(legalKind)}
        onClose={() => setLegalKind(null)}
        title={legalKind === "terms" ? "《晨雾语社用户协议》摘要" : "《晨雾语社隐私政策》摘要"}
        size="md"
        footer={
          <Button variant="primary" onClick={() => setLegalKind(null)}>
            我知道了
          </Button>
        }
      >
        <p className="text-xs text-[var(--e-ink2)] leading-relaxed">
          {legalKind === "terms"
            ? "晨雾语社（Misto）提供兴趣社群交流与 1 对 1 即时通讯服务。严禁发布涉诈引流、违法违规或骚扰信息，平台提供一键举报、屏蔽与 24 小时核实处理机制。"
            : "我们仅收集实现账号登录与即时通讯所必需的最少信息，不向无关第三方出售个人数据；你可随时在「设置 → 安全与合规」中管理黑名单或自助注销账号。"}
        </p>
      </Dialog>
    </main>
  );
}
