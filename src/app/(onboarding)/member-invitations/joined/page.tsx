import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinedWedding } from "@/modules/members/acceptance.service";
import { INVITATION_COOKIE, readInvitationCookie } from "@/modules/members/invitation-token";
import { Countdown } from "@/modules/wedding/components/countdown";
import { WeddingSession } from "@/modules/wedding/components/wedding-session";
import { formatWeddingDate } from "@/modules/wedding/wedding-date";
import { requirePageSession } from "@/server/auth/current-user";
import { requestTime } from "@/server/request-time";
import styles from "../../celebration/celebration.module.css";
import { InvitationBrand, primary } from "../invitation-card";

export default async function JoinedWeddingPage() {
  const session = await requirePageSession("/member-invitations");
  const hash = readInvitationCookie((await cookies()).get(INVITATION_COOKIE)?.value);
  const active = await joinedWedding(hash, session).catch(() => {
    throw new Error("Wedding details unavailable.");
  });
  if (!active) redirect("/member-invitations");

  const { member, wedding } = active;
  const place = wedding.location.formattedAddress || wedding.location.city;
  const isAdmin = member.role === "ADMIN";
  return (
    <WeddingSession userId={session.user.id} expiresAt={session.expiresAt.getTime()} destination="/member-invitations"
      weddingId={member.weddingId.toHexString()} role={member.role}>
      <div aria-hidden="true" className={styles.decoration + " before:hidden after:hidden bg-[radial-gradient(ellipse_at_center,var(--color-soft),transparent_68%)]"}>
        {["top-0 left-0", "top-0 right-0 -scale-x-100", "bottom-0 left-0 -scale-y-100", "bottom-0 right-0 rotate-180"].map((corner, index) => (
          <svg key={corner} viewBox="0 0 180 180" fill="none" stroke="currentColor" strokeLinecap="round"
            className={"absolute -m-6 size-32 opacity-45 sm:m-8 sm:size-44 " + corner}>
            <path d="M12 132C18 68 68 18 132 12" />
            {index < 2 && <path d="M28 152C36 96 84 48 148 36" strokeDasharray="3 5" strokeWidth=".75" />}
            <path d="M123 76l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z" fill="currentColor" />
          </svg>
        ))}
        {[5, 94, 12, 86, 7, 92, 16, 82, 10, 90].map((left, i) => (
          <i key={left} style={{ left: left + "%", top: (i * 29 + 9) % 96 + "%", animationDelay: i * 85 + "ms" }} />
        ))}
      </div>
      <main className={styles.reveal + " text-center wrap-anywhere"}>
        <InvitationBrand />
        <div className="mt-9 grid size-20 place-items-center rounded-full border border-accent/60 bg-surface sm:mt-12">
          <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-blush text-2xl text-primary">✓</span>
        </div>
        <p className="mt-5 text-xs font-semibold tracking-widest text-bronze">INVITATION ACCEPTED</p>
        <h1 className="mt-3 text-[34px] tracking-tight text-primary sm:text-[56px]">You’re part of the celebration!</h1>
        <p className="mt-3 max-w-md text-copy">Welcome aboard, <bdi>{session.user.name.split(/\s+/)[0]}</bdi>. The best moments are even better when planned together.</p>
        <div className="my-7 max-w-full before:mx-auto before:mb-6 before:block before:h-px before:w-24 before:bg-accent/50 after:mx-auto after:mt-6 after:block after:h-px after:w-24 after:bg-accent/50">
          <h2 className="text-3xl text-primary sm:text-[40px]"><bdi>{wedding.groomName}</bdi> &amp; <bdi>{wedding.brideName}</bdi></h2>
          <p className="mt-2 text-sm text-copy">{formatWeddingDate(wedding.weddingDate)}{place && <> · {place}</>}</p>
          <p className="mt-4 inline-flex rounded-full border border-accent/50 bg-surface px-4 py-1.5 text-sm text-bronze">
            <Countdown date={wedding.weddingDate} timeZone={wedding.timeZone} initialTime={requestTime()} />
          </p>
        </div>
        <p className="rounded-full bg-blush px-4 py-1 text-sm font-semibold text-primary">{isAdmin ? "Admin" : "Manager"}</p>
        <p className="mt-3 max-w-md text-sm text-copy sm:text-base">{isAdmin ? "You can now plan the wedding, invite collaborators and manage the wedding team." : "You can now collaborate with the wedding team and help bring their special day together."}</p>
        <Link className={primary + " mt-9 max-w-sm sm:w-auto sm:px-9"} href="/celebration">Go to Wedding Overview <span aria-hidden="true">→</span></Link>
        <p className="mt-4 text-sm text-copy">Let the planning begin.</p>
      </main>
    </WeddingSession>
  );
}
