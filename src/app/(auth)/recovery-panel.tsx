"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode, type SubmitEvent } from "react";
import {
  fieldErrors, forgotPasswordSchema, PASSWORD_HINT, resetPasswordSchema, resetTokenSchema, type AuthErrors,
} from "@/modules/auth/auth.schema";
import { AuthField } from "@/modules/auth/components/auth-field";
import { notifySessionChange } from "@/modules/auth/session-events";
import { AuthHeader } from "./auth-header";

type Mode = "forgot-password" | "reset-password";
type Result = "sent" | "changed" | "expired" | "invalid";

const captions = {
  "forgot-password": "A calm moment, then back to planning.",
  "reset-password": "Big day ahead. Let’s make it simple.",
  sent: "Your celebrations, guest list, and calm — all in one place.",
  changed: "Welcome back to your shared space.",
  expired: "No worries — let’s get you a fresh link.",
  invalid: "No worries — let’s get you a fresh link.",
};

const button = "flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-75 motion-reduce:transition-none";
const link = "font-semibold text-primary underline underline-offset-4 hover:text-primary-hover";
const heading = "text-[1.75rem] leading-tight text-foreground lg:text-[2.5rem]";
const card = "rounded-xl border border-border bg-surface p-6 shadow-card";

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

function currentToken() {
  // Fragments stay in the browser, out of server request URLs and access logs.
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
}

function StatusIcon({ result }: { result: Result }) {
  return (
    <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full border border-border bg-soft text-primary lg:mx-0">
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {result === "sent" ? (
          <path d="M2 4h20v16H2z M2 5l10 8 10-8" />
        ) : (
          <>
            <circle cx="12" cy="12" r="10" />
            <path d={result === "changed" ? "m7 12 3 3 7-7" : "M12 7v5l3 2"} />
          </>
        )}
      </svg>
    </div>
  );
}

const titles = {
  sent: "Check your inbox.",
  changed: "You’re all set.",
  expired: "This reset link has expired.",
  invalid: "This reset link is invalid.",
};

function RecoveryResult({ result, children }: { result: Result; children?: ReactNode }) {
  const retry = result === "expired" || result === "invalid";
  return (
    <section role="status" className={`${card} text-center lg:text-left ${result === "changed" ? "lg:p-10" : "lg:border-0 lg:p-0 lg:shadow-none"}`}>
      <StatusIcon result={result} />
      <h1 tabIndex={-1} ref={focusHeading} className={heading + " focus-visible:outline-none"}>{titles[result]}</h1>
      <p className="mt-3 text-sm leading-relaxed text-copy">
        {result === "sent" && "If an account exists with this email, you’ll receive a password reset link."}
        {result === "changed" && "Your password has been updated successfully. Sign in again with your new password."}
        {retry && "For your security, reset links work only once and for a limited time. Request a new one to continue."}
      </p>
      <Link href={retry ? "/forgot-password" : "/login"} className={button + " mt-8"}>
        {retry ? "Request a new reset link" : "Back to Sign in"} <span aria-hidden="true">→</span>
      </Link>
      {retry && <Link href="/login" className={link + " mt-5 block text-center text-sm"}>Back to Sign in</Link>}
      {children}
    </section>
  );
}

function focusHeading(node: HTMLHeadingElement | null) {
  node?.focus({ preventScroll: true });
}

export function RecoveryPanel({ mode }: { mode: Mode }) {
  const forgot = mode === "forgot-password";
  const token = useSyncExternalStore(subscribe, currentToken, () => null);
  const [result, setResult] = useState<Result>();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<AuthErrors & { confirm?: string }>({});
  const checking = !forgot && token === null;
  const state = result ?? (!forgot && !checking && !resetTokenSchema.safeParse(token).success ? "invalid" : undefined);

  useEffect(() => {
    if (forgot) return;
    // Navigating to a different reset fragment need not remount the page.
    function clearPreviousLink() {
      setResult(undefined);
      setMessage("");
      setErrors({});
    }
    window.addEventListener("hashchange", clearPreviousLink);
    return () => window.removeEventListener("hashchange", clearPreviousLink);
  }, [forgot]);

  async function send(input: { email: string } | { token: string; password: string }) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/" + mode, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      const body = await response.json();
      if ("token" in input && input.token !== currentToken()) return;
      if (response.ok && body.success === true) {
        if ("email" in input) {
          setEmail(input.email);
          if (result === "sent") setMessage("Request received. Check your inbox and spam folder.");
          setResult("sent");
        } else {
          window.history.replaceState(null, "", window.location.pathname);
          notifySessionChange("changed");
          setResult("changed");
        }
      } else if (!forgot && ["INVALID_TOKEN", "TOKEN_EXPIRED"].includes(body.error?.code)) {
        window.history.replaceState(null, "", window.location.pathname);
        setResult(body.error.code === "TOKEN_EXPIRED" ? "expired" : "invalid");
      } else {
        setMessage(response.status === 429 ? "Too many attempts. Wait a minute and try again." : "We couldn’t process your request. Please try again.");
      }
    } catch {
      setMessage("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const input = forgot
      ? forgotPasswordSchema.safeParse({ email: fields.get("email") })
      : resetPasswordSchema.safeParse({ token, password: fields.get("password") });
    setMessage("");
    if (!input.success || (!forgot && fields.get("password") !== fields.get("confirm"))) {
      setErrors(!input.success ? fieldErrors(input.error) : { confirm: "Passwords don’t match." });
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setErrors({});
    void send(input.data);
  }

  return (
    <>
      <AuthHeader backToLogin={state !== "changed"} />
      <main className={`col-start-1 row-start-2 flex flex-col px-4 py-10 lg:justify-center lg:px-12 lg:pb-24 ${state ? "justify-center" : ""}`}>
        <div key={state ?? mode} className="auth-enter mx-auto w-full max-w-md">
          {checking ? <p role="status">Opening your reset link…</p> : state ? (
            <RecoveryResult result={state}>
              {state === "sent" && (
                <p className="mt-6 border-t border-border pt-4 text-center text-sm text-copy">
                  Didn’t receive the email?{" "}
                  <button type="button" className={link + " cursor-pointer disabled:opacity-70"} disabled={busy} onClick={() => send({ email })}>
                    {busy ? "Sending…" : "Resend link"}
                  </button>
                </p>
              )}
            </RecoveryResult>
          ) : (
            <>
              <div className={card + " lg:border-0 lg:p-0 lg:shadow-none"}>
                <h1 className={heading}>{forgot ? "Forgot your password?" : "Create a new password."}</h1>
                <p className="mt-2 mb-7 text-sm leading-relaxed text-copy">
                  {forgot ? "Enter your email and we’ll help you get back to planning." : "Choose a strong password to keep your wedding workspace secure."}
                </p>
                <form method="post" onSubmit={submit} noValidate aria-busy={busy}>
                  <fieldset key={token} disabled={busy} className="space-y-5">
                    {forgot ? (
                      <AuthField name="email" type="email" label="Email address" autoComplete="email" placeholder="aarav@example.com" error={errors.email} />
                    ) : (
                      <>
                        <AuthField name="password" type="password" label="New password" autoComplete="new-password" placeholder="Enter new password" describedBy="password-tips" error={errors.password} />
                        <ul id="password-tips" className="list-[circle] space-y-2 rounded-xl border border-border bg-subtle py-3 pr-3 pl-8 text-sm text-copy lg:mt-3 lg:border-0 lg:bg-transparent lg:py-0 lg:pl-5">
                          <li>{PASSWORD_HINT}</li>
                          <li>Try a phrase you can remember.</li>
                          <li>Choose a password unique to this account.</li>
                        </ul>
                        <AuthField name="confirm" type="password" label="Confirm password" autoComplete="new-password" placeholder="Re-enter new password" error={errors.confirm} />
                      </>
                    )}
                    <button className={button} type="submit">
                      {busy ? (forgot ? "Sending…" : "Resetting…") : (forgot ? "Send reset link" : "Reset password")}
                      {!busy && <span aria-hidden="true">→</span>}
                    </button>
                  </fieldset>
                </form>
              </div>
              {forgot && (
                <p className="mt-7 text-center text-sm text-copy">
                  Remember your password? <Link className={link} href="/login">Sign in</Link>
                </p>
              )}
            </>
          )}
          {message && <p role="alert" className="mt-4 text-center text-sm text-primary">{message}</p>}
        </div>
      </main>
      <aside aria-hidden="true" className="auth-enter col-start-2 row-span-2 row-start-1 hidden border-l border-border bg-primary bg-[url('/authentication/signup-portrait.webp')] bg-cover bg-center lg:flex">
        <div className="flex w-full flex-col justify-end bg-linear-to-t from-[#400e23]/95 via-[#632c40]/35 to-transparent p-14 text-background">
          <p className="max-w-lg font-display text-[2.5rem] leading-tight">{captions[state ?? mode]}</p>
          {forgot && !state && <p className="mt-4 text-sm">One step closer to your shared workspace.</p>}
        </div>
      </aside>
    </>
  );
}
