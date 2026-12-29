"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import {
  fieldErrors, INVALID_CREDENTIALS, parseAuthInput, PASSWORD_HINT, type AuthErrors, type AuthMode,
} from "../auth.schema";
import { AuthField } from "./auth-field";

function AuthSuccess({ created }: { created: boolean }) {
  return (
    <section role="status" tabIndex={-1} ref={(node) => node?.focus()}>
      <h1 className="text-3xl text-primary lg:text-[2.5rem]">You’re signed in.</h1>
      <p className="mt-3 text-sm text-copy">
        {created ? "Your account is ready. Creating your wedding is the next step." : "Welcome back to Make My Marriage."}
      </p>
      <Link className="mt-6 inline-block font-semibold text-primary underline underline-offset-4" href="/">
        Return to homepage
      </Link>
    </section>
  );
}

export function AuthForm({ mode, signedIn }: { mode: AuthMode; signedIn: boolean }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const endpoint = "/api/auth/" + mode;
  const [errors, setErrors] = useState<AuthErrors>({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const form = event.currentTarget;
    const input = parseAuthInput(mode, Object.fromEntries(new FormData(form)));
    setMessage("");
    if (!input.success) {
      setErrors(fieldErrors(input.error));
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
      });
      if (response.status === (isLogin ? 200 : 201)) {
        form.reset();
        setComplete(true);
        router.refresh();
      } else if (isLogin && response.status === 401) {
        setMessage(INVALID_CREDENTIALS);
      } else if (!isLogin && response.status === 409) {
        setErrors({ email: "An account already uses this email address." });
        requestAnimationFrame(() => form.querySelector<HTMLInputElement>("#email")?.focus());
      } else if (response.status === 429) {
        setMessage("Too many attempts. Please wait a few minutes and try again.");
      } else if (response.status === 400) {
        setMessage("Check your details and try again.");
      } else {
        setMessage(isLogin
          ? "We couldn’t sign you in right now. Please try again later."
          : "We couldn’t create your account right now. Please try again later.");
      }
    } catch {
      setMessage("Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (complete || signedIn) return <AuthSuccess created={complete && !isLogin} />;

  return (
    <>
      <h1 className="mb-2 text-[1.75rem] text-primary lg:text-[2.5rem] lg:text-foreground">
        {isLogin ? "Welcome back." : "Let’s start planning."}
      </h1>
      <p className="mb-8 text-sm leading-[1.57] text-copy lg:mb-7">
        {isLogin ? "Your wedding plans are right where you left them." : "Your entire wedding, beautifully organized in one shared space."}
      </p>
      <form
        action={endpoint}
        method="post"
        noValidate
        onSubmit={submit}
        aria-busy={loading}
        onChange={(event) => {
          const target = event.target;
          if (target instanceof HTMLInputElement) {
            setErrors((current) => ({ ...current, [target.name]: undefined }));
            setMessage("");
          }
        }}
      >
        <fieldset disabled={loading} className="space-y-5 lg:space-y-4">
          {!isLogin && (
            <AuthField name="name" label="Full name" autoComplete="name" placeholder="Aarav Sharma" error={errors.name} />
          )}
          <AuthField name="email" type="email" label="Email address" autoComplete={isLogin ? "username" : "email"} placeholder="aarav@example.com" error={errors.email} />
          <AuthField
            name="password"
            type="password"
            label="Password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder="Enter your password"
            hint={isLogin ? undefined : PASSWORD_HINT}
            error={errors.password}
          />
          {message && <p role="alert" className="text-sm font-semibold text-primary">{message}</p>}
          <button
            type="submit"
            disabled={loading}
            className="mt-7 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-wait disabled:opacity-75 motion-reduce:transform-none motion-reduce:transition-none lg:mt-5.5 lg:min-h-11"
          >
            {loading ? (isLogin ? "Signing in…" : "Creating account…") : (
              <>{isLogin ? "Sign in to workspace" : "Create account"} <span aria-hidden="true" className="text-lg">→</span></>
            )}
          </button>
        </fieldset>
      </form>
      <p className="mt-8 text-center text-sm text-copy lg:absolute lg:bottom-7 lg:mt-0 lg:text-left">
        {isLogin ? "New to Make My Marriage?" : "Already have an account?"}{" "}
        <Link className="inline-block font-semibold text-primary underline-offset-4 hover:underline" href={isLogin ? "/signup" : "/login"}>
          {isLogin ? "Start planning" : "Sign in"}
        </Link>
      </p>
    </>
  );
}
