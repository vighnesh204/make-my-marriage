"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { PageSession } from "@/modules/auth/auth.types";
import { LogoutButton } from "@/modules/auth/components/logout-button";

const LINKS = [
  ["Features", "#features"],
  ["How it works", "#how-it-works"],
  ["Themes", "#themes"],
];

export function Header({ session }: { session: PageSession }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const router = useRouter();
  const expiresAt = session.status === "authenticated" ? session.expiresAt : null;

  useEffect(() => {
    const refresh = () => router.refresh();
    const timer = expiresAt ? window.setTimeout(refresh, Math.max(0, expiresAt - Date.now())) : undefined;
    function onRestore(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    window.addEventListener("pageshow", onRestore);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [expiresAt, router]);

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <header
      className="sticky top-0 z-10 bg-background/95 shadow-sm backdrop-blur-md"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open) {
          menu.current.querySelector("summary")?.focus({ preventScroll: true });
          closeMenu();
        }
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8 sm:py-4">
        <a href="#top" className="flex items-center gap-3" onClick={closeMenu}>
          <Image src="/homepage/monogram.svg" width={36} height={36} alt="" />
          <span>
            <span className="block font-display text-2xl tracking-tight text-primary sm:text-card">Make My Marriage</span>
            <span className="block text-[11px] leading-4 font-semibold tracking-wide text-copy">Wedding Workspace</span>
          </span>
        </a>
        <details ref={menu} className="group lg:hidden">
          <summary
            aria-controls="site-nav"
            className="grid size-11 cursor-pointer list-none place-content-center rounded-lg text-primary hover:bg-soft"
          >
            <span className="sr-only">Navigation menu</span>
            <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path className="group-open:hidden" d="M3 6h18M3 12h18M3 18h18" />
              <path className="hidden group-open:block" d="M5 5l14 14M5 19 19 5" />
            </svg>
          </summary>
        </details>
        <nav
          id="site-nav"
          aria-label="Main"
          className="absolute inset-x-0 top-full flex max-h-[75dvh] flex-col overflow-y-auto bg-surface px-5 pb-5 text-sm font-semibold text-copy shadow-card lg:static lg:flex-row lg:items-center lg:gap-6 lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none xl:gap-8"
        >
          {LINKS.map(([label, href]) => (
            <a key={href} href={href} className="py-3 hover:text-primary" onClick={closeMenu}>{label}</a>
          ))}
          <a href="#guests" className="py-3 hover:text-primary" onClick={closeMenu}>Guest view</a>
          {session.status === "authenticated" ? (
            <>
              <span className="truncate py-3 text-primary lg:max-w-36 xl:max-w-52">
                Hi, <bdi>{session.name}</bdi>
              </span>
              <LogoutButton onLoggedOut={closeMenu} />
            </>
          ) : session.status === "unavailable" ? (
            <button type="button" onClick={() => router.refresh()} className="cursor-pointer py-3 text-primary underline">
              Session unavailable. Retry
            </button>
          ) : (
            <>
              <Link href="/login" className="py-3 text-primary hover:underline lg:ml-[clamp(0rem,6vw,6rem)]" onClick={closeMenu}>
                Sign In
              </Link>
              <Link href="/signup" className="homepage-action mt-2 rounded-xl bg-primary px-5 py-3 text-center text-white hover:bg-primary-hover lg:mt-0 lg:py-2.5" onClick={closeMenu}>
                Start Planning
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
