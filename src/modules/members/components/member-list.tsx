"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { initials } from "@/lib/initials";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";
import type { listWeddingMembers } from "../membership.service";

type Member = Awaited<ReturnType<typeof listWeddingMembers>>[number];
type Choice = { member: Member; next: Member["role"] | "remove" };
type Props = { members: Member[]; canManage: boolean; userId: string; weddingId: string };

const avatarColors = ["bg-blush text-primary", "bg-champagne text-bronze", "bg-soft text-copy", "bg-subtle text-copy"];
const names = { ADMIN: "Admin", MANAGER: "Manager" };
const button = "min-h-11 cursor-pointer rounded-xl px-4 text-sm font-semibold motion-safe:transition-colors disabled:cursor-wait disabled:opacity-60";

function Controls({ member, disabled, onChoose }: {
  member: Member; disabled: boolean; onChoose: (choice: Choice) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const alternative = member.role === "ADMIN" ? "MANAGER" : "ADMIN";
  function select(next: Choice["next"]) {
    setOpen(false);
    trigger.current?.focus();
    onChoose({ member, next });
  }
  return (
    <>
      <select disabled={disabled} value={member.role} aria-label={"Role for " + member.user.name}
        onChange={() => onChoose({ member, next: alternative })}
        className="h-11 cursor-pointer rounded-xl border border-outline bg-surface px-2 text-sm hover:border-primary disabled:cursor-not-allowed disabled:opacity-55 sm:h-9">
        <option value="ADMIN">Admin</option>
        <option value="MANAGER">Manager</option>
      </select>
      <div className="absolute top-3 right-3 sm:relative sm:inset-auto"
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            trigger.current?.focus();
          }
        }}>
        <button type="button" disabled={disabled} ref={trigger} aria-expanded={open}
          aria-label={"Member actions for " + member.user.name} onClick={() => setOpen(!open)}
          className="grid size-11 cursor-pointer place-items-center rounded-full text-xl hover:bg-blush disabled:cursor-not-allowed disabled:opacity-40 sm:size-9">
          <span aria-hidden="true">⋮</span>
        </button>
        {open && !disabled && (
          <div className="workspace-reveal absolute right-0 z-10 w-48 rounded-xl border border-outline bg-surface p-1 text-sm font-semibold shadow-card">
            <button type="button" onClick={() => select(alternative)} className="min-h-11 w-full cursor-pointer rounded-lg px-3 text-left hover:bg-soft">
              Make {names[alternative]}
            </button>
            <button type="button" onClick={() => select("remove")} className="min-h-11 w-full cursor-pointer rounded-lg px-3 text-left text-red-800 hover:bg-soft">
              Remove member
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export function MemberList({ members, canManage, userId, weddingId }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  const count = members.length;
  const noun = count === 1 ? "member" : "members";
  const lastAdmin = members.filter((member) => member.role === "ADMIN").length === 1;
  const removing = choice?.next === "remove";

  function choose(action: Choice) {
    setError("");
    setMessage("");
    setChoice(action);
    dialog.current?.showModal();
  }

  function confirm() {
    if (!choice || busy) return;
    const { member, next } = choice;
    setError("");
    start(async () => {
      try {
        const response = await fetch("/api/members/" + member.membershipId, {
          method: next === "remove" ? "DELETE" : "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Expected-User-Id": userId, "X-Expected-Wedding-Id": weddingId,
            "X-Expected-Member-Role": member.role,
          },
          body: next === "remove" ? undefined : JSON.stringify({ role: next }),
        });
        if (response.status === 401 || response.status === 403) return window.location.reload();
        if (response.status === 404 || response.status === 409) {
          const { error } = await response.json();
          setMessage(error.code === "LAST_ADMIN" ? "At least one Admin must remain. Assign another Admin first."
            : "This membership changed. Review the updated list before trying again.");
        } else if (!response.ok) {
          setError(response.status === 429 ? "Please wait a minute and try again." : "Couldn’t save changes. Please try again.");
          return;
        } else {
          setMessage(next === "remove" ? member.user.name + " was removed from this wedding."
            : member.user.name + " is now " + (next === "ADMIN" ? "an Admin." : "a Manager."));
        }
        dialog.current?.close();
        notice.current?.focus({ preventScroll: true });
        router.refresh();
      } catch {
        setError("Couldn’t confirm the change. Check your connection and try again.");
      }
    });
  }

  return (
    <section aria-labelledby="members-heading" className="sm:rounded-2xl sm:border sm:border-outline sm:shadow-card">
      <div className="flex items-center justify-between gap-3 pb-3 sm:px-6 sm:py-4">
        <h2 id="members-heading" className="font-sans text-lg font-semibold sm:text-xl">
          <span className="sm:hidden">Members</span><span className="hidden sm:inline">Active members</span>
        </h2>
        <span className="text-xs text-copy">{count} <span className="sm:hidden">active</span><span className="hidden sm:inline">{noun}</span></span>
      </div>
      <p tabIndex={-1} ref={notice} role="status" className="bg-soft p-4 text-sm wrap-anywhere text-primary empty:p-0">{message}</p>
      {count === 0 ? (
        <p className="rounded-xl bg-surface p-6 text-center text-copy">No active members to show.</p>
      ) : (
        <ul className="space-y-3 sm:space-y-0 sm:divide-y sm:divide-outline sm:rounded-b-2xl sm:border-t sm:border-outline sm:bg-surface">
          {members.map((item, index) => (
            <li key={item.membershipId} className="relative flex flex-col gap-3 rounded-2xl border-outline bg-surface p-4 shadow-card motion-safe:transition-colors max-sm:border sm:flex-row sm:items-center sm:justify-between sm:rounded-none sm:bg-transparent sm:px-6 sm:shadow-none sm:hover:bg-soft/50">
              <div className={"flex min-w-0 items-center gap-3.5 max-[360px]:gap-2" + (canManage ? " max-sm:pr-10" : "")}>
                <span aria-hidden="true" className={"grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold " + avatarColors[index % avatarColors.length]}>
                  {initials(item.user.name)}
                </span>
                <div className="min-w-0 wrap-anywhere">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <bdi>{item.user.name}</bdi>
                    {item.user.id === userId && <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-copy">You</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-copy max-[360px]:text-[13px]">{item.user.email}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border pt-3 sm:border-0 sm:pt-0">
                <span className={"inline-block rounded-full px-3 py-1 text-xs font-semibold " +
                  (item.role === "ADMIN" ? "bg-blush text-primary" : "bg-subtle text-copy")}>
                  {item.role === "ADMIN" ? "Admin" : "Manager"}
                </span>
                {canManage && <Controls member={item} disabled={busy || item.user.id === userId} onChoose={choose} />}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <p className="flex items-start gap-2 rounded-xl bg-subtle px-4 py-4 text-xs leading-relaxed text-copy sm:rounded-t-none sm:border-t sm:border-border sm:px-6">
          <WeddingIcon name="shield" />
          <span>{lastAdmin ? "You’re the only Admin. Promote another member to Admin before your access can be changed."
            : "At least one Admin must remain in the wedding workspace."} You can’t change your own role or remove yourself.</span>
        </p>
      )}
      {canManage && <dialog ref={dialog} aria-labelledby="member-title" aria-describedby="member-description"
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        className="workspace-reveal m-auto w-[min(27rem,92vw)] rounded-2xl bg-surface p-6 text-foreground shadow-card backdrop:bg-foreground/40">
        <h3 id="member-title" className="text-3xl text-primary">{removing ? "Remove member?" : "Change member role?"}</h3>
        <p id="member-description" className="my-4 text-sm leading-relaxed wrap-anywhere text-copy">
          {choice && <>
            <strong><bdi>{choice.member.user.name}</bdi></strong> ({names[choice.member.role]}){" "}
            {choice.next === "remove" ? "will immediately lose access to all planning details for this wedding. Their account will remain active."
              : choice.next === "ADMIN" ? "will become an Admin and can invite people, change roles and remove other members."
              : "will become a Manager and can still plan the wedding, but can no longer invite people or manage members."}
          </>}
        </p>
        {error && <p role="alert" className="mb-3 text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className={button + " border border-outline hover:bg-subtle"}>Cancel</button>
          <button type="button" disabled={busy} onClick={confirm}
            className={button + " text-white " + (removing ? "bg-red-800 hover:bg-red-900" : "bg-primary hover:bg-primary-hover")}>
            {busy ? "Saving…" : removing ? "Remove member" : "Update role"}
          </button>
        </div>
      </dialog>}
    </section>
  );
}
