"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { notifySessionChange } from "../session-events";
import { authPath } from "../navigation";

export function LogoutButton({ onLoggedOut, className, icon, switchAccount = false }: {
  switchAccount?: boolean;
  onLoggedOut?: () => void;
  className?: string;
  icon?: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function logOut() {
    setFailed(false);
    startTransition(async () => {
      try {
        const response = await fetch("/api/auth/logout", { method: "POST" });
        // A session that expired in another tab is already signed out.
        if (response.status !== 200 && response.status !== 401) {
          setFailed(true);
          return;
        }
        notifySessionChange("logout");
        if (!onLoggedOut) {
          window.location.replace(switchAccount ? authPath("login", "/member-invitations") : "/");
          return;
        }
        onLoggedOut();
        router.refresh();
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={logOut}
        disabled={pending}
        className={className ?? "homepage-action mt-2 w-full cursor-pointer rounded-xl bg-primary px-5 py-3 text-white hover:bg-primary-hover disabled:cursor-wait disabled:opacity-75 lg:mt-0 lg:py-2.5"}
      >
        {icon}{pending ? "Logging out…" : switchAccount ? "Switch account" : "Log out"}
      </button>
      {failed && (
        <p role="alert" className={className ? "px-3 text-sm text-primary" : "mt-2 text-sm text-primary lg:absolute lg:right-4 lg:rounded-lg lg:bg-surface lg:p-3 lg:shadow-card"}>
          Couldn’t log out. Please try again.
        </p>
      )}
    </div>
  );
}
