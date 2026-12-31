"use client";

import Link from "next/link";
import { InvitationCard, primary, secondary } from "./invitation-card";

export default function InvitationError({ retry }: { retry: () => void }) {
  return (
    <InvitationCard notice="error">
      <h1 className="mt-10 text-3xl text-primary sm:text-4xl">Something didn’t go as planned.</h1>
      <p role="alert" className="my-6 text-copy">We couldn’t verify your invitation right now. Please try again in a moment.</p>
      <button type="button" onClick={retry} className={primary + " cursor-pointer"}>Try again</button>
      <Link href="/" className={secondary}>Back to homepage</Link>
    </InvitationCard>
  );
}
