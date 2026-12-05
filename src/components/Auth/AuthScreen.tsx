import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { Button, Input, Logo, SegmentedControl, ThemeSwitch } from "../../design-system";
import "./AuthScreen.css";

type Tab = "password" | "magic" | "signup";

const TABS: { value: Tab; label: string }[] = [
  { value: "password", label: "Password" },
  { value: "magic", label: "Magic link" },
  { value: "signup", label: "Sign up" },
];

const SUBMIT_LABEL: Record<Tab, string> = {
  password: "Sign in",
  magic: "Send magic link",
  signup: "Create account",
};

function Shell({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
  return (
    <main className="auth">
      <div className="auth__theme">
        <ThemeSwitch />
      </div>
      <div className="auth__brand">
        <Logo size={48} />
        <h1 className="text-heading-xl-strong">Flowboard</h1>
        <p className="text-body-sm text-muted">{subtitle}</p>
      </div>
      <div className="auth__card">{children}</div>
    </main>
  );
}

export default function AuthScreen() {
  const [tab, setTab] = useState<Tab>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const reset = () => {
    setError(null);
    setInfo(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    reset();
    const redirect = window.location.origin;
    if (tab === "password") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else if (tab === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirect },
      });
      if (error) setError(error.message);
      else if (!data.session) setInfo("Account created. Check your email to confirm it, then sign in.");
    } else {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
      if (error) setError(error.message);
      else setInfo("Magic link sent. Check your email and open the link to sign in.");
    }
    setBusy(false);
  };

  const forgotPassword = async () => {
    reset();
    if (!email) {
      setError("Enter your email address first, then click “Forgot password?”.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) setError(error.message);
    else setInfo("Password reset email sent. Open the link in it to choose a new password.");
    setBusy(false);
  };

  return (
    <Shell subtitle="Sign in to manage your boards">
      <SegmentedControl
        label="Sign-in method"
        options={TABS}
        value={tab}
        onChange={(t) => {
          setTab(t);
          reset();
        }}
      />
      <form className="auth__form" onSubmit={submit}>
        <Input
          label="Email Address"
          type="email"
          required
          autoFocus
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {tab !== "magic" && (
          <Input
            label="Password"
            type="password"
            required
            minLength={6}
            placeholder="••••••••"
            autoComplete={tab === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
        {tab === "password" && (
          <div className="auth__forgot">
            <button type="button" className="auth__link" onClick={forgotPassword} disabled={busy}>
              Forgot password?
            </button>
          </div>
        )}
        {error && <p className="auth__message auth__message--error" role="alert">{error}</p>}
        {info && <p className="auth__message auth__message--info" role="status">{info}</p>}
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Please wait…" : SUBMIT_LABEL[tab]}
        </Button>
      </form>
    </Shell>
  );
}

/** Shown after the user opens a password-reset email link (PASSWORD_RECOVERY event). */
export function SetPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  };

  return (
    <Shell subtitle="Choose a new password">
      <form className="auth__form" onSubmit={submit}>
        <Input
          label="New password"
          type="password"
          required
          minLength={6}
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="auth__message auth__message--error" role="alert">{error}</p>}
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Please wait…" : "Update password"}
        </Button>
      </form>
    </Shell>
  );
}
