"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { AuthForm } from "@/modules/auth/components/auth-form";
import { formatWeddingDate } from "../wedding-date";
import { createWeddingSchema, defaultTimeZone, weddingErrors, type WeddingErrors } from "../wedding.schema";
import { Countdown } from "./countdown";
import { SessionNotice, useWeddingSession } from "./wedding-session";
import { WeddingIcon, type WeddingIconName } from "./wedding-icon";

const zones = [
  [defaultTimeZone, "India Standard Time (UTC+05:30), Asia/Kolkata"],
  ["Asia/Dubai", "Gulf Standard Time, Asia/Dubai"],
  ["Europe/London", "United Kingdom, Europe/London"],
  ["America/New_York", "Eastern Time, America/New_York"],
  ["America/Los_Angeles", "Pacific Time, America/Los_Angeles"],
  ["Asia/Singapore", "Singapore Standard Time, Asia/Singapore"],
];

const emptyForm = {
  brideName: "", groomName: "", title: "", weddingDate: "", location: "", timeZone: defaultTimeZone, description: "",
};
type Draft = typeof emptyForm;

function WeddingPreview({ draft, initialTime }: { draft: Draft; initialTime: number }) {
  const { brideName, groomName, weddingDate, location, timeZone } = draft;
  const names = [groomName.trim(), brideName.trim()].filter(Boolean).map((name) => name.split(/\s+/)[0]);
  const validDate = createWeddingSchema.shape.weddingDate.safeParse(weddingDate).success;
  const details = [validDate && formatWeddingDate(weddingDate), location.trim()].filter(Boolean).join(" • ");

  return (
    <aside aria-label="Wedding preview" className="relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-xl bg-foreground p-4 text-white shadow-card sm:min-h-64 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:rounded-2xl lg:px-10 lg:pb-14">
      <Image src="/wedding/portrait.jpg" alt="" fill preload sizes="(min-width: 1024px) 50vw, 100vw" className="-z-20 object-cover object-[center_48%] sm:object-[center_33%] lg:object-center" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-foreground/95 via-foreground/45 to-transparent lg:via-foreground/20" />
      <p className="mb-1 text-[11px] font-semibold tracking-[0.14em] text-champagne uppercase lg:mb-3">The beginning of forever</p>
      <p className="font-display text-[1.8rem] leading-[1.08] tracking-tight wrap-anywhere lg:text-[clamp(2.75rem,4.4vw,3.5rem)]">
        {names.join(" & ") || "Your story begins here."}
      </p>
      {(details || validDate) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] wrap-anywhere lg:text-sm">
          {details}
          {validDate && <span className="rounded-full border border-white/30 bg-white/10 px-2 py-0.5 text-xs font-semibold text-champagne"><Countdown date={weddingDate} timeZone={timeZone} initialTime={initialTime} /></span>}
        </div>
      )}
    </aside>
  );
}

export function WeddingForm({ userId, expiresAt, initialTime }: {
  userId: string; expiresAt: number; initialTime: number;
}) {
  const router = useRouter();
  const session = useWeddingSession({ userId, expiresAt, destination: "/create-wedding" });
  const [draft, setDraft] = useState(emptyForm);
  const [errors, setErrors] = useState<WeddingErrors>({});
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "created" | "exists">("idle");
  const busy = status === "saving" || status === "created";

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "idle" || session.state !== "active") return;
    const form = event.currentTarget;
    const input = createWeddingSchema.safeParse({
      ...draft, title: draft.title.trim() || undefined, description: draft.description.trim() || undefined,
      location: { formattedAddress: draft.location },
    });
    setMessage("");
    if (!input.success) {
      setErrors(weddingErrors(input.error));
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setErrors({});
    setStatus("saving");
    try {
      const response = await fetch("/api/wedding", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Expected-User-Id": userId },
        body: JSON.stringify(input.data),
      });
      if (response.status === 201) {
        setStatus("created");
        window.location.replace("/celebration");
        return;
      }
      if (response.status === 401 || response.status === 403) {
        setStatus("idle");
        session.lock(response.status === 401 ? "expired" : "changed");
        return;
      }
      if (response.status === 409) return setStatus("exists");
      setMessage(response.status === 400 ? "Please check your wedding details." :
        "We couldn’t save your wedding. Please try again.");
    } catch {
      setMessage("Check your connection and try again.");
    }
    setStatus("idle");
  }

  // Keep the draft in this component only. Remove all of its fields and preview from
  // the DOM until the server confirms that the original account is signed in.
  if (session.state === "expired") {
    return (
      <section className="col-span-full mx-auto w-full max-w-md">
        <AuthForm mode="login" destination="/create-wedding" onSignedIn={async () => {
          if (await session.verify()) router.refresh();
        }} />
      </section>
    );
  }
  if (session.state !== "active") return <SessionNotice {...session} />;

  function field(name: keyof Draft, label: string, icon?: WeddingIconName, placeholder?: string) {
    const optional = name === "title" || name === "description";
    const error = errors[name];
    const control = {
      id: name, name, value: draft[name], required: !optional,
      "aria-invalid": Boolean(error), "aria-describedby": error ? name + "-error" : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        setDraft({ ...draft, [name]: event.target.value });
        setErrors({ ...errors, [name]: undefined });
        setMessage("");
      },
      className: "block w-full min-w-0 rounded-xl border border-outline bg-surface px-3.5 text-base text-foreground transition-colors placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-soft focus:outline-none aria-invalid:border-primary lg:text-sm " +
          (name === "location" ? "pl-10 " : icon ? "lg:pl-10 " : "") +
          (name === "description" ? "min-h-24 resize-y py-2.5 lg:min-h-16" : "h-11"),
    };
    return (
      <div className="min-w-0">
        <label className="mb-1.5 flex items-baseline gap-1 text-[13px] font-semibold" htmlFor={name}>
          {label}
          {optional ? <span className="ml-auto font-normal text-copy lg:ml-0">(Optional)</span> : <span aria-hidden="true" className="text-primary">*</span>}
        </label>
        <div className="relative">
          {icon && (
            <span className={`pointer-events-none absolute top-3 left-3.5 text-muted ${name === "location" ? "" : "hidden lg:block"}`}>
              <WeddingIcon name={icon} />
            </span>
          )}
          {name === "timeZone" ? (
            <>
              <select {...control} className={control.className + " max-lg:text-transparent max-lg:appearance-none"}>
                {zones.map(([value, text]) => <option key={value} value={value} className="text-foreground">{text}</option>)}
              </select>
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-between px-3.5 text-sm lg:hidden">
                {draft.timeZone === defaultTimeZone ? "Asia/Kolkata (UTC+05:30)" : draft.timeZone}
                <span>⌄</span>
              </span>
            </>
          ) : name === "description" ? (
            <textarea {...control} rows={2} placeholder={placeholder} maxLength={1000} />
          ) : (
            <input {...control} type={name === "weddingDate" ? "date" : "text"} placeholder={placeholder}
              maxLength={name === "location" ? 300 : name === "title" ? 150 : 100} />
          )}
        </div>
        {error && <p role="alert" id={name + "-error"} className="mt-1 text-sm font-medium text-primary">{error}</p>}
      </div>
    );
  }

  return (
    <>
      <WeddingPreview draft={draft} initialTime={initialTime} />
      <section className="min-w-0 lg:mb-2">
        <h1 className="mb-2 text-[2rem] tracking-tight lg:text-[2.5rem]">Let’s make it official.</h1>
        <p className="mb-6 text-sm text-copy lg:text-base">Every beautiful celebration starts with a little planning.</p>
        <form method="post" action="/api/wedding" noValidate onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={status !== "idle"} className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {field("brideName", "Bride’s name", "person", "e.g. Meera")}
              {field("groomName", "Groom’s name", "person", "e.g. Aarav")}
            </div>
            {field("title", "Wedding title", "heart", "e.g. Aarav & Meera")}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("weddingDate", "Wedding date")}
              {field("location", "Wedding city / location", "pin", "e.g. Pune, Maharashtra")}
            </div>
            {field("timeZone", "Time zone", "clock")}
            {field("description", "Wedding description", undefined, "Share a brief note about your multi-day celebrations, theme, or traditions…")}
            {message && <p role="alert" className="text-sm font-semibold text-primary">{message}</p>}
            {status === "exists" ? (
              <p role="alert">You already belong to a wedding. <Link className="text-primary underline" href="/celebration">Open your wedding</Link></p>
            ) : (
              <button type="submit" className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:cursor-wait disabled:opacity-75 motion-safe:active:scale-[0.99]">
                <span role="status">{status === "created" ? "Wedding created!" : busy ? "Creating your wedding…" : "Create your wedding →"}</span>
              </button>
            )}
          </fieldset>
          <p className="mt-3 text-center text-[13px] text-copy">Your wedding details are private.</p>
        </form>
      </section>
    </>
  );
}
