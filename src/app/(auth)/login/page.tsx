import type { Metadata } from "next";
import { AuthPanel } from "../auth-panel";

export const metadata: Metadata = {
  title: "Sign in | Make My Marriage",
  description: "Sign in to your Make My Marriage wedding workspace.",
};

function CelebrationPreview() {
  return (
    <aside aria-hidden="true" className="auth-enter col-start-2 row-span-2 row-start-1 hidden items-center justify-center border-l border-border bg-soft px-12 lg:flex">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-border bg-background p-10 shadow-preview">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-primary">
            <span className="tracking-[0.14em] uppercase">Active celebration</span>
            <span className="flex items-center gap-1.5 rounded-full border border-border bg-champagne/40 px-2.5 py-1">
              <span className="size-1.5 rounded-full bg-primary" />42 days to go
            </span>
          </div>
          <h2 className="mb-5 text-4xl leading-tight">Aarav &amp; Meera</h2>
          <dl className="divide-y divide-border/70 border-y border-border/80 text-sm text-copy">
            <div className="flex items-center justify-between py-3">
              <dt className="font-medium text-foreground">Udaipur</dt>
              <dd className="rounded-md border border-border bg-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">Nov 14 – 16</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt>Haldi &amp; Mehendi</dt>
              <dd className="text-[11px] font-semibold text-muted">Nov 14</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt>Sangeet &amp; Wedding</dt>
              <dd className="text-[11px] font-semibold text-muted">Nov 15 – 16</dd>
            </div>
          </dl>
          <p className="pt-4 text-[11px] font-medium tracking-wide text-muted">3 Celebrations · 240 Guests</p>
        </div>
        <p className="mt-8 text-center font-display text-[2.5rem] leading-tight">
          Less chaos. <em className="text-primary">More celebration.</em>
        </p>
        <p className="mt-3 text-center text-[13px] tracking-wide text-copy">Aarav &amp; Meera — Udaipur</p>
      </div>
    </aside>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <AuthPanel mode="login" searchParams={searchParams} />
      <CelebrationPreview />
    </>
  );
}
