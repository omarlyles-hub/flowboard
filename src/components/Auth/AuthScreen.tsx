import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { Button, Input, Logo, PasswordInput, SegmentedControl, ThemeSwitch } from "../../design-system";
import "./AuthScreen.css";

type Mode = "signin" | "signup";
type Method = "password" | "link";
type Sent = "signup" | "link" | "reset"; // which email was last sent (so it can be sent again)

const MODES: { value: Mode; label: string }[] = [
  { value: "signin", label: "Sign in" },
  { value: "signup", label: "Create account" },
];

const MIN_PASSWORD = 6;
const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters.`;
const RESEND_SECONDS = 30;
const ERROR_ID = "auth-error";

const SENT_MESSAGE: Record<Sent, string> = {
  signup: "Account created. Check your email to confirm it, then sign in.",
  link: "Sign-in link sent. Check your email and open the link to sign in.",
  reset: "Password reset email sent. Open the link in it to choose a new password.",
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
  const [mode, setMode] = useState<Mode>("signin");
  const [method, setMethod] = useState<Method>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [cooldown, setCooldown] = useState(0); // seconds until "Resend" works again
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const clearMessages = () => {
    setError(null);
    setInfo(null);
    setSent(null);
  };

  // Sends one of the three emails; resolves to an error message, or null on success.
  const deliver = async (kind: Sent): Promise<string | null> => {
    const redirect = window.location.origin;
    if (kind === "link") {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
      return error?.message ?? null;
    }
    if (kind === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect });
      return error?.message ?? null;
    }
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirect } });
    return error?.message ?? null;
  };

  const markSent = (kind: Sent) => {
    setSent(kind);
    setInfo(SENT_MESSAGE[kind]);
    setCooldown(RESEND_SECONDS);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    clearMessages();
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setError(error.message);
      else if (!data.session) markSent("signup");
    } else if (method === "password") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const message = await deliver("link");
      if (message) setError(message);
      else markSent("link");
    }
    setBusy(false);
  };

  const forgotPassword = async () => {
    clearMessages();
    if (!email) {
      // Put the cursor where the answer goes instead of just showing an error.
      setError("Enter your email address above, then choose “Forgot password?” again.");
      emailRef.current?.focus();
      return;
    }
    setBusy(true);
    const message = await deliver("reset");
    if (message) setError(message);
    else markSent("reset");
    setBusy(false);
  };

  const resend = async () => {
    if (!sent || busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    const message = await deliver(sent);
    if (message) setError(message);
    else {
      setInfo("Sent again. Check your email, including the spam folder.");
      setCooldown(RESEND_SECONDS);
    }
    setBusy(false);
  };

  const showPassword = mode === "signup" || method === "password";
  const submitLabel = mode === "signup" ? "Create account" : method === "password" ? "Sign in" : "Send sign-in link";
  const errorProps = error ? { "aria-invalid": true as const, "aria-describedby": ERROR_ID } : {};

  return (
    <Shell subtitle={mode === "signin" ? "Sign in to manage your boards" : "Create an account to start your first board"}>
      <SegmentedControl
        label="Sign in or create an account"
        options={MODES}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setMethod("password");
          clearMessages();
        }}
      />
      <form className="auth__form" onSubmit={submit}>
        <p className="ds-field__hint">All fields are required.</p>
        <Input
          ref={emailRef}
          label="Email address"
          type="email"
          required
          autoFocus
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          {...errorProps}
        />
        {showPassword && (
          <PasswordInput
            label="Password"
            required
            minLength={MIN_PASSWORD}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            hint={mode === "signup" ? PASSWORD_HINT : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            {...errorProps}
          />
        )}
        {mode === "signin" && method === "password" && (
          <div className="auth__forgot">
            <button type="button" className="auth__link" onClick={forgotPassword} disabled={busy}>
              Forgot password?
            </button>
          </div>
        )}
        {error && (
          <p id={ERROR_ID} className="auth__message auth__message--error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="auth__message auth__message--info" role="status">
            {info}
          </p>
        )}
        {sent && (
          <div className="auth__resend">
            <button type="button" className="auth__link" onClick={resend} disabled={busy || cooldown > 0}>
              Resend email
            </button>
            {cooldown > 0 && <span className="text-caption text-muted">Available again in {cooldown}s</span>}
          </div>
        )}
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Please wait…" : submitLabel}
        </Button>
      </form>
      {mode === "signin" && (
        <p className="auth__alt">
          <button
            type="button"
            className="auth__link"
            onClick={() => {
              setMethod((m) => (m === "password" ? "link" : "password"));
              clearMessages();
            }}
          >
            {method === "password" ? "Email me a sign-in link instead" : "Use a password instead"}
          </button>
        </p>
      )}
      {mode === "signup" && sent === "signup" && (
        <p className="auth__alt text-body-sm">
          Already confirmed your email?{" "}
          <button
            type="button"
            className="auth__link"
            onClick={() => {
              setMode("signin");
              clearMessages();
            }}
          >
            Sign in
          </button>
        </p>
      )}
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
        <PasswordInput
          label="New password"
          required
          minLength={MIN_PASSWORD}
          autoFocus
          autoComplete="new-password"
          hint={PASSWORD_HINT}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...(error ? { "aria-invalid": true as const, "aria-describedby": ERROR_ID } : {})}
        />
        {error && (
          <p id={ERROR_ID} className="auth__message auth__message--error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Please wait…" : "Update password"}
        </Button>
      </form>
    </Shell>
  );
}
