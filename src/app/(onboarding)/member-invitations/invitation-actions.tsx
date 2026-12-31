"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoutButton } from "@/modules/auth/components/logout-button";
import { authPath } from "@/modules/auth/navigation";
import { onSessionChange } from "@/modules/auth/session-events";
import { primary, secondary } from "./invitation-card";

const login = authPath("login", "/member-invitations");

type Props = {
  account: "signed-out" | "wrong-email" | "already-member" | "match" | "switch";
  confirmation?: string;
};

export function InvitationActions({ account, confirmation }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => onSessionChange(() => window.location.reload()), []);

  async function accept() {
    if (busy || !confirmation) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/member-invitations/confirm/accept", {
        method: "POST", referrerPolicy: "no-referrer",
        headers: { "X-Invitation-Confirmation": confirmation },
      });
      if (response.ok) return window.location.replace("/member-invitations/joined");
      if (response.status === 401) return window.location.replace(login);
      if ([400, 403, 409].includes(response.status)) return window.location.reload();
      setError(response.status === 429 ? "Please wait a minute before trying again." : "Unable to accept invitation. Please try again.");
    } catch {
      setError("Check your connection and try again.");
    }
    setBusy(false);
  }

  if (account === "signed-out") {
    return (
      <div className="space-y-3">
        <Link prefetch={false} className={primary} href={login}>Sign in to accept <span aria-hidden="true">→</span></Link>
        <Link prefetch={false} className={secondary + " border border-outline"} href={authPath("signup", "/member-invitations")}>Create an account</Link>
        <p className="text-sm text-copy">Use the email address that received this invitation.</p>
      </div>
    );
  }

  return (
    <div aria-busy={busy} className="space-y-3 text-sm">
      {account === "wrong-email" && <p role="alert">Your signed-in email doesn’t match. Switch to the invited account to continue.</p>}
      {account === "already-member" && <p role="alert">This account already belongs to a wedding. Each account can join only one wedding.</p>}
      {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
      {confirmation && (
        <>
          <p role="status" className="text-copy">{busy ? "Preparing your workspace access…" : "You’re signed in with the invited email."}</p>
          <button type="button" onClick={accept} disabled={busy} className={primary + " cursor-pointer disabled:cursor-wait disabled:opacity-70"}>
            {busy ? "Accepting invitation…" : error ? "Try again" : "Accept invitation"}
          </button>
        </>
      )}
      {!busy && <LogoutButton switchAccount className={secondary + " cursor-pointer border border-outline"} />}
    </div>
  );
}
