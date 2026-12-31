"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type SubmitEvent } from "react";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";
import { invitationSchema, type InvitationInput, type PendingInvitation } from "../invitation.schema";

type Identity = { userId: string; weddingId: string };
const endpoint = "/api/members/invitations";
const noLongerPending = "This invitation is no longer pending.";
const field = "mt-1.5 h-11 w-full rounded-xl border border-outline bg-surface px-3.5 text-base font-normal focus:border-primary focus:ring-2 focus:ring-blush sm:text-sm";
const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold motion-safe:transition-colors disabled:cursor-wait disabled:opacity-60";

async function mutate(identity: Identity, action: InvitationInput | string) {
  const revoke = typeof action === "string";
  try {
    const response = await fetch(revoke ? endpoint + "/" + action : endpoint, {
      method: revoke ? "DELETE" : "POST",
      headers: {
        "X-Expected-User-Id": identity.userId,
        "X-Expected-Wedding-Id": identity.weddingId,
        "Content-Type": "application/json",
      },
      body: revoke ? undefined : JSON.stringify(action),
    });
    if (response.status === (revoke ? 200 : 201)) return null;
    if (response.status === 401 || response.status === 403) {
      window.location.reload();
      return "Your access has changed.";
    }
    if (response.status === 404) return noLongerPending;
    if (response.status === 429) return "Please wait a minute before trying again.";
    if (response.status === 409) {
      const body = await response.json();
      if (typeof body?.error?.message === "string") return body.error.message;
    }
  } catch {
    return "Couldn’t reach the workspace. Check your connection and try again.";
  }
  return revoke ? "Couldn’t revoke the invitation. Please try again." : "Couldn’t send the invitation. Please try again.";
}

export function InviteForm({ couple, page, ...identity }: Identity & { couple: string; page: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [sent, setSent] = useState<InvitationInput | null>(null);
  const [error, setError] = useState("");
  const email = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = invitationSchema.safeParse(Object.fromEntries(new FormData(form)));
    setSent(null);
    setError("");
    if (!input.success) {
      setError("Enter a valid email address and choose a role.");
      email.current?.focus();
      return;
    }
    start(async () => {
      const problem = await mutate(identity, input.data);
      if (problem) {
        setError(problem);
        return;
      }
      form.reset();
      setSent(input.data);
      if (page !== 1) router.replace("?page=1", { scroll: false });
      else router.refresh();
    });
  }

  return (
    <section aria-labelledby="invite-heading" className="mb-8 space-y-5">
      {sent && (
        <div className="workspace-reveal flex items-center justify-between gap-3 rounded-xl border border-accent bg-surface p-4 text-sm">
          <p role="status" className="wrap-anywhere">Invitation sent to <strong>{sent.email}</strong> as {sent.role === "ADMIN" ? "Admin" : "Manager"}.</p>
          <button type="button" className="cursor-pointer font-semibold text-primary" onClick={() => setSent(null)}>Dismiss</button>
        </div>
      )}
      <form noValidate onSubmit={submit} aria-busy={busy} className="flex flex-col gap-5 rounded-2xl border border-outline bg-surface p-5 shadow-card sm:p-6">
        <div>
          <h2 id="invite-heading" className="font-sans text-lg font-semibold sm:text-xl">Invite a <span className="hidden sm:inline">wedding </span>member</h2>
          <p className="mt-1 hidden text-sm wrap-anywhere text-copy sm:block">Add family members or planners to collaborate on {couple}’s wedding.</p>
        </div>
        <div className="grid items-end gap-4 text-sm font-semibold md:grid-cols-[2fr_1fr_auto] xl:grid-cols-[2fr_1fr_1fr]">
          <label>Email address
            <input ref={email} type="email" name="email" required maxLength={254} placeholder="name@example.com" onChange={() => setError("")}
              autoComplete="off" className={field} disabled={busy} aria-describedby={error ? "invitation-error" : undefined} />
          </label>
          <label>Role
            <select name="role" defaultValue="MANAGER" disabled={busy} className={field} aria-describedby="role-help">
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <button type="submit" disabled={busy} className={button + " bg-primary text-white hover:bg-primary-hover max-md:order-last"}>
            <WeddingIcon name="send" />{busy ? "Sending…" : "Send invitation"}
          </button>
          <div id="role-help" className="grid gap-2 rounded-xl bg-subtle p-3 text-sm font-normal text-copy md:col-span-full md:flex md:flex-wrap md:justify-between md:rounded-none md:border-t md:border-border md:bg-transparent md:p-0 md:pt-4">
            <span><strong>Manager:</strong> Can manage wedding planning details.</span>
            <span><strong>Admin:</strong> Can also invite and manage members.</span>
            <span className="hidden md:inline">Invitations expire after 7 days.</span>
          </div>
        </div>
        <p className="text-center text-sm text-copy md:hidden">Invitations expire after 7 days.</p>
        {error && <p role="alert" id="invitation-error" className="text-sm font-semibold text-primary">{error}</p>}
      </form>
    </section>
  );
}

const day = 86_400_000;
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

type PendingProps = Identity & { items: PendingInvitation[]; total: number; page: number; totalPages: number; now: number };

export function PendingInvitations({ items, total, page, totalPages, now, ...identity }: PendingProps) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [target, setTarget] = useState<PendingInvitation | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, start] = useTransition();

  useEffect(() => {
    if (!items.length) return;
    // Recheck when the next rounded day label changes, including the final expiry.
    // Use server-relative delays so an incorrect device clock cannot trigger a refresh loop.
    const nextChange = Math.min(...items.map((item) => {
      const remaining = Date.parse(item.expiresAt) - now;
      return remaining <= 0 ? 1000 : (remaining % day || day);
    }));
    const timer = window.setTimeout(() => router.refresh(), nextChange);
    return () => window.clearTimeout(timer);
  }, [items, now, router]);

  function confirm() {
    if (!target || busy) return;
    start(async () => {
      const problem = await mutate(identity, target.id);
      if (problem && problem !== noLongerPending) {
        setError(problem);
        return;
      }
      dialog.current?.close();
      heading.current?.focus();
      setNotice(problem ?? "Invitation revoked for " + target.email + ".");
      if (page > 1 && items.length === 1) router.replace("?page=" + (page - 1), { scroll: false });
      else router.refresh();
    });
  }

  return (
    <section aria-labelledby="pending-heading" className="mt-8 sm:rounded-2xl sm:border sm:border-outline sm:shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3 sm:px-6 sm:py-4">
        <h2 id="pending-heading" ref={heading} tabIndex={-1} className="font-sans text-lg font-semibold sm:text-xl">Pending invitations</h2>
        <span className="text-xs text-copy">{total} pending</span>
      </div>
      {notice && <p role="status" className="bg-soft p-4 text-sm wrap-anywhere text-primary">{notice}</p>}
      <div className="space-y-3 sm:space-y-0 sm:divide-y sm:divide-outline sm:rounded-b-2xl sm:border-t sm:border-outline sm:bg-surface">
        {!items.length && <p className="rounded-2xl bg-surface p-6 text-center text-sm text-copy">{total ? "No invitations on this page." : "No pending invitations"}</p>}
        {items.map((item) => {
          const days = Math.ceil((Date.parse(item.expiresAt) - now) / day);
          return (
            <article key={item.id} className="flex flex-col gap-4 rounded-2xl border-outline bg-surface p-4 shadow-card max-sm:border sm:flex-row sm:items-center sm:rounded-none sm:bg-transparent sm:px-6 sm:shadow-none">
              <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-subtle sm:grid"><WeddingIcon name="mail" /></span>
              <div className="contents sm:block sm:min-w-0 sm:flex-1">
                <h3 className="font-sans font-semibold wrap-anywhere">{item.email}</h3>
                <p className="order-2 flex flex-wrap justify-between gap-x-2 text-xs text-copy sm:mt-1 sm:justify-start">
                  <time dateTime={item.createdAt}>Sent {date.format(Date.parse(item.createdAt))}</time>
                  <time dateTime={item.expiresAt} title={new Date(item.expiresAt).toUTCString()}>
                    <span className="mr-2 hidden sm:inline" aria-hidden="true">·</span>
                    {days > 1 ? "Expires in " + days + " days" : "Expires within 24 hours"}
                  </time>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs font-medium">
                <span className="rounded-full bg-subtle px-3 py-1">{item.role === "ADMIN" ? "Admin" : "Manager"}</span>
                <span className="rounded-full border border-accent px-3 py-1 text-bronze">Pending</span>
              </div>
              <button type="button" aria-label={"Revoke invitation for " + item.email}
                className="order-3 min-h-11 shrink-0 cursor-pointer rounded-xl border-outline text-sm font-semibold text-red-800 hover:underline max-sm:border"
                onClick={() => {
                  setTarget(item);
                  setError("");
                  setNotice("");
                  dialog.current?.showModal();
                }}>Revoke invitation</button>
            </article>
          );
        })}
      </div>
      {(page > 1 || page < totalPages) && (
        <nav aria-label="Invitation pages" className="flex justify-between p-4 text-sm text-primary underline">
          {page > 1 && <Link scroll={false} href={"?page=" + Math.max(1, Math.min(totalPages, page - 1))}>Previous</Link>}
          {page < totalPages && <Link scroll={false} href={"?page=" + (page + 1)}>Next</Link>}
        </nav>
      )}
      <dialog ref={dialog} aria-labelledby="revoke-title" aria-describedby="revoke-description" onCancel={(event) => {
        if (busy) event.preventDefault();
      }} className="workspace-reveal m-auto w-[min(26rem,92vw)] rounded-2xl bg-surface p-6 text-foreground shadow-card backdrop:bg-foreground/40">
        <h3 id="revoke-title" className="text-3xl text-primary">Revoke invitation?</h3>
        <p id="revoke-description" className="my-4 text-sm wrap-anywhere text-copy">Revoke the pending invitation for {target?.email}? The invitation link will no longer work.</p>
        {error && <p role="alert" className="mb-3 text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className={button + " border border-outline"}>Cancel</button>
          <button type="button" disabled={busy} onClick={confirm} className={button + " bg-red-800 text-white hover:bg-red-900"}>{busy ? "Revoking…" : "Revoke invitation"}</button>
        </div>
      </dialog>
    </section>
  );
}
