import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMembershipContext } from "@/modules/members/membership.service";
import { Countdown } from "@/modules/wedding/components/countdown";
import { WeddingSession } from "@/modules/wedding/components/wedding-session";
import { WeddingIcon, type WeddingIconName } from "@/modules/wedding/components/wedding-icon";
import { formatWeddingDate } from "@/modules/wedding/wedding-date";
import { requirePageSession } from "@/server/auth/current-user";
import { requestTime } from "@/server/request-time";
import styles from "./celebration.module.css";

export const metadata = { title: "Your wedding | Make My Marriage" };

function Detail({ label, icon, text }: { label: string; icon: WeddingIconName; text: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 py-2.5 md:px-6 md:py-0">
      <dt className="flex shrink-0 items-center gap-2 text-bronze">
        <WeddingIcon name={icon} /><span className="md:sr-only">{label}</span>
      </dt>
      <dd className="text-right font-medium wrap-anywhere md:text-left">{text}</dd>
    </div>
  );
}

export default async function CelebrationPage() {
  const { userId, expiresAt } = await requirePageSession("/celebration");
  const active = await getMembershipContext(userId, "overview");
  if (active.status === "none") redirect("/create-wedding");
  if (active.status === "unavailable") {
    // An orphaned or archived membership still occupies the unique user index.
    return (
      <main className="grid min-h-svh place-content-center gap-6 px-6 text-center">
        <h1 className="text-4xl text-primary">Your wedding is unavailable.</h1>
        <Link href="/" className="underline">Return home</Link>
      </main>
    );
  }

  const { brideName, groomName, weddingDate, location, timeZone, title, description } = active.wedding;
  const place = location.formattedAddress || location.city || "";
  return (
    <WeddingSession destination="/celebration" userId={userId.toHexString()} weddingId={active.member.weddingId.toHexString()} role={active.member.role} expiresAt={expiresAt.getTime()}>
      <main className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden bg-background px-6 py-10 text-center">
        <div aria-hidden="true" className={styles.decoration}>
          {Array.from({ length: 24 }, (_, index) => (
            <i key={index} style={{
              left: (index * 37 + 3) % 99 + "%", top: (index * 53 + 7) % 96 + "%",
              animationDelay: (index % 7) * 100 + "ms",
            }} />
          ))}
        </div>
        <section className={styles.reveal}>
          <Link href="/" className="mb-6 inline-block rounded-xl">
            <Image src="/homepage/monogram.svg" alt="Make My Marriage home" width={56} height={56} className="rounded-xl" />
          </Link>
          <p className="mb-2 text-xs font-bold tracking-[0.2em] text-bronze uppercase">Congratulations!</p>
          <h1 className="text-[2rem] tracking-tight text-primary md:text-[2.5rem]">Your wedding workspace is ready.</h1>
          <h2 className="my-4 max-w-full text-[clamp(3rem,8vw,5.25rem)] leading-[1.05] tracking-tight wrap-anywhere text-primary">
            <bdi>{groomName.split(/\s+/)[0]}</bdi> <em className="text-accent">&amp;</em> <bdi>{brideName.split(/\s+/)[0]}</bdi>
          </h2>
          <p className="mb-7 max-w-lg text-base wrap-anywhere text-copy md:text-lg">{title || "A beautiful beginning to our forever."}</p>
          <dl className="mb-6 w-full max-w-md divide-y divide-outline/60 rounded-xl border border-outline/60 bg-surface/80 px-4 py-2 text-[13px] shadow-card md:flex md:w-fit md:max-w-full md:divide-x md:divide-y-0 md:px-0 md:py-4 md:text-sm">
            <Detail label="Wedding date" icon="calendar" text={formatWeddingDate(weddingDate)} />
            <Detail label="Location" icon="pin" text={place} />
            <Detail label="Time zone" icon="clock" text={timeZone === "Asia/Kolkata" ? "IST (UTC+05:30)" : timeZone} />
          </dl>
          <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-accent/40 bg-subtle px-6 py-2 font-display text-2xl tracking-tight text-primary before:size-1.5 before:rounded-full before:bg-accent after:size-1.5 after:rounded-full after:bg-accent md:text-[28px]">
            <Countdown date={weddingDate} timeZone={timeZone} initialTime={requestTime()} />
          </div>
          <p className="mb-7 max-w-[265px] text-sm leading-relaxed text-copy md:max-w-md">You’ve found each other. Now let’s bring everything else together.</p>
          <details className="group w-full max-w-md">
            <summary className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary px-8 text-sm font-semibold text-white shadow-[0_4px_20px_-2px_rgba(99,44,64,0.22)] transition hover:bg-primary-hover md:w-auto">
              View wedding details <span aria-hidden="true" className="transition-transform group-open:rotate-90">→</span>
            </summary>
            <div className="mt-5 space-y-2 rounded-xl border border-border bg-surface p-5 text-sm wrap-anywhere text-copy">
              <h3 className="text-2xl text-primary">{groomName} &amp; {brideName}</h3>
              {description && <p className="whitespace-pre-wrap">{description}</p>}
              <p>Your role · {active.member.role === "ADMIN" ? "Admin" : "Manager"}</p>
            </div>
          </details>
          <nav aria-label="Wedding navigation" className="mt-3 flex flex-wrap justify-center text-sm">
            <Link href="/app/settings/members" className="px-3 py-3 font-semibold text-primary underline-offset-4 hover:underline">Wedding Members</Link>
            <Link href="/" className="px-3 py-3 text-copy underline underline-offset-4 hover:text-primary">Return home</Link>
          </nav>
        </section>
      </main>
    </WeddingSession>
  );
}
