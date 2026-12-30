"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { onSessionChange } from "@/modules/auth/session-events";

type PageIdentity = { userId: string; expiresAt: number; weddingId?: string };
type State = "active" | "checking" | "expired" | "unavailable" | "changed";

export function useOnboardingSession({ userId, expiresAt, weddingId }: PageIdentity) {
  const [state, setState] = useState<State>("active");
  const pending = useRef<AbortController | null>(null);

  const lock = useCallback((reason: "expired" | "changed") => {
    pending.current?.abort();
    pending.current = null;
    setState(reason);
    if (reason === "expired" && weddingId) window.location.replace("/login?next=%2Fcelebration");
  }, [weddingId]);

  const verify = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response.status === 401) return lock("expired");
      if (!response.ok) return setState("unavailable");
      const { data } = await response.json();
      if (controller.signal.aborted) return;
      if (data?.user?.id !== userId || data.wedding?.id !== weddingId) return lock("changed");
      setState("active");
      return true;
    } catch {
      if (!controller.signal.aborted) setState("unavailable");
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [lock, userId, weddingId]);

  useEffect(() => {
    const unsubscribe = onSessionChange((change) => {
      if (change === "logout") {
        lock("changed");
        window.location.replace(weddingId ? "/login?next=%2Fcelebration" : "/login?next=%2Fcreate-wedding");
      } else {
        setState("checking");
        void verify();
      }
    });
    function resume() {
      if (!document.hidden && !pending.current) void verify();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setState("checking");
        void verify();
      }
    }
    const timer = window.setTimeout(verify, Math.max(0, expiresAt - Date.now()));
    window.addEventListener("pageshow", restore);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      pending.current?.abort();
      pending.current = null;
      unsubscribe?.();
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [expiresAt, lock, verify, weddingId]);

  return { state, verify, lock };
}

export function SessionNotice({ state, verify }: { state: State; verify: () => void }) {
  if (state === "changed") {
    return (
      <div role="alert" className="col-span-full text-center">
        <p>Your account or wedding changed. This page is out of date.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-3 cursor-pointer text-primary underline">Reopen with current account</button>
      </div>
    );
  }
  if (state === "unavailable") {
    return (
      <div role="alert" className="col-span-full text-center">
        <p>We couldn’t check your session.</p>
        <button type="button" onClick={verify} className="mt-3 cursor-pointer text-primary underline">Try again</button>
      </div>
    );
  }
  return <p role="status" className="col-span-full text-center">Checking your session…</p>;
}

export function CelebrationSession({ children, ...identity }: PageIdentity & { children: ReactNode }) {
  const session = useOnboardingSession(identity);
  return session.state === "active" ? children : (
    <main className="grid min-h-svh place-content-center p-6"><SessionNotice {...session} /></main>
  );
}
