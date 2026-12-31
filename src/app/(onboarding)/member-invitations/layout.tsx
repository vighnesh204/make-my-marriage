import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Wedding invitation | Make My Marriage",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function InvitationLayout({ children }: { children: ReactNode }) {
  return <div className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden px-4 py-7 sm:py-10">{children}</div>;
}
