"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { InvitationCard, primary } from "../invitation-card";
import LoadingInvitation from "../loading";

export default function OpenInvitationPage() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = window.location.hash.slice(1);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    fetch("/member-invitations/context", {
      method: "POST", headers: { "Content-Type": "application/json" },
      referrerPolicy: "no-referrer", body: JSON.stringify(token),
    }).then((response) => {
      if (response.ok) window.location.replace("/member-invitations");
      else setFailed(true);
    }).catch(() => setFailed(true));
  }, []);

  if (!failed) return <LoadingInvitation />;
  return (
    <InvitationCard notice="error">
      <h1 className="mt-10 text-3xl text-primary">Unable to open invitation</h1>
      <p role="alert" className="my-6 text-copy">Please check your connection and reopen the link in your invitation email.</p>
      <Link className={primary} href="/">Back to homepage</Link>
    </InvitationCard>
  );
}
