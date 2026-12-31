import { cookies } from "next/headers";
import Link from "next/link";
import { authPath } from "@/modules/auth/navigation";
import { resolveSession } from "@/modules/auth/session.service";
import { reviewInvitation } from "@/modules/members/acceptance.service";
import { confirmationReference, INVITATION_COOKIE, readInvitationCookie } from "@/modules/members/invitation-token";
import { formatWeddingDate } from "@/modules/wedding/wedding-date";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";
import { SESSION_COOKIE } from "@/server/auth/session";
import { InvitationActions } from "./invitation-actions";
import { InvitationCard, primary, secondary } from "./invitation-card";

const notices = {
  invalid: ["This invitation link isn’t valid.", "The link may be incomplete or your review session may have ended. Reopen the original invitation email or contact the person who invited you."],
  expired: ["This invitation has expired.", "Wedding workspace invitations are valid for 7 days. Please ask the wedding Admin to send you a fresh invitation."],
  revoked: ["This invitation is no longer available.", "The wedding Admin has withdrawn this invitation. Please contact them if you believe this was a mistake."],
  accepted: ["This invitation has already been used.", "Each invitation can be accepted only once. Use the account that joined the wedding to continue."],
};

async function loadInvitation(context?: string, sessionToken?: string) {
  const hash = readInvitationCookie(context);
  const session = await resolveSession(sessionToken);
  const review = await reviewInvitation(hash, session);
  return { hash, session, review };
}

export default async function MemberInvitationPage() {
  const jar = await cookies();
  const { hash, session, review } = await loadInvitation(
    jar.get(INVITATION_COOKIE)?.value, jar.get(SESSION_COOKIE)?.value,
  ).catch(() => {
    throw new Error("Invitation verification unavailable.");
  });
  if (review.state !== "pending") {
    const [heading, description] = notices[review.state];
    const canOpen = review.state === "accepted" && review.canOpen;
    return (
      <InvitationCard notice={review.state}>
        <h1 className="mt-10 text-[32px] text-primary sm:text-[40px]">{heading}</h1>
        <p className="my-6 text-sm leading-relaxed text-copy sm:text-base">{description}</p>
        <div className="mx-auto max-w-72">
          <Link className={primary} href={canOpen ? "/celebration" : "/"}>{canOpen ? "Go to Wedding Overview" : "Back to homepage"}</Link>
          {!session && (review.state === "accepted" || review.state === "expired") && (
            <Link prefetch={false} className={secondary} href={authPath("login", "/member-invitations")}>Sign in</Link>
          )}
          {review.state === "accepted" && session && !canOpen && <InvitationActions account="switch" />}
        </div>
      </InvitationCard>
    );
  }

  const { wedding, role, email } = review.data;
  const isAdmin = role === "ADMIN";
  const confirmation = review.account === "match" && hash && session
    ? confirmationReference(hash, session.sessionId.toHexString()) : undefined;

  return (
    <InvitationCard>
      <p className="mb-3 text-xs font-semibold tracking-widest text-bronze">WEDDING WORKSPACE INVITATION</p>
      <h1 className="text-[30px] tracking-tight sm:text-[40px]">You’re invited to plan something special.</h1>
      <p className="mt-3 text-sm text-copy sm:text-base">Help the couple plan their wedding together.</p>
      <div className="my-6 rounded-xl border border-border bg-subtle px-4 py-5">
        <p className="font-display text-[28px] wrap-anywhere text-primary"><bdi>{wedding.groomName}</bdi> &amp; <bdi>{wedding.brideName}</bdi></p>
        <p className="mt-1 text-sm text-copy">{formatWeddingDate(wedding.weddingDate)}</p>
      </div>
      <div className="border-t border-outline pt-5 text-left">
        <p className="flex items-center justify-between text-xs font-semibold">
          <span className="tracking-wider text-copy">YOUR ROLE</span>
          <span className="rounded-full bg-blush px-3 py-1 text-primary">{isAdmin ? "Admin" : "Manager"}</span>
        </p>
        <p className="mt-2 text-sm leading-relaxed text-copy">
          {isAdmin ? "You can plan the wedding, invite people and manage wedding members and their roles."
            : "You can help organize events, manage tasks and coordinate guests. Only Admins can manage members."}
        </p>
      </div>
      <div className="my-6 grid gap-3 rounded-xl border border-border bg-background p-3 text-left text-sm wrap-anywhere text-copy sm:grid-cols-[3fr_2fr]">
        <div className="flex items-center gap-2">
          <WeddingIcon name="mail" />
          <p>Invited email<br /><strong className="text-foreground">{email[0]}*****{email.slice(email.lastIndexOf("@"))}</strong></p>
        </div>
        <div className="flex items-center gap-2">
          <WeddingIcon name="clock" />
          <p>Invitation validity<br /><strong className="text-foreground">7 days</strong></p>
        </div>
      </div>
      <InvitationActions account={review.account} confirmation={confirmation} />
    </InvitationCard>
  );
}
