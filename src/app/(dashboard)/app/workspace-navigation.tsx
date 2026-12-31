"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { initials } from "@/lib/initials";
import { LogoutButton } from "@/modules/auth/components/logout-button";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";

const links = [
  { href: "/celebration", label: "Wedding Overview", icon: "heart" },
  { href: "/app/settings/members", label: "Wedding Members", icon: "members" },
] as const;

const navItem = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm hover:bg-soft motion-safe:transition-colors";
const iconButton = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-soft";

type Identity = { couple: string; monogram: string; date: string; name: string; role: string };

export function WorkspaceNavigation({ couple, monogram, date, name, role }: Identity) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) drawer.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const sidebar = (
    <div className="flex min-h-full flex-col gap-6 px-4 py-6">
      <div className="flex items-center gap-3 pl-1">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-blush font-display text-lg text-primary">{monogram}</span>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p className="font-display text-xl leading-tight text-primary">{couple}</p>
          <p className="mt-1 text-xs text-copy">{date}</p>
        </div>
        <button type="button" className={iconButton + " lg:hidden"} aria-label="Close navigation" onClick={() => drawer.current?.close()}>
          <WeddingIcon name="close" />
        </button>
      </div>
      <nav aria-label="Workspace" className="space-y-1">
        {links.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
            onNavigate={() => drawer.current?.close()}
            className={navItem + " aria-[current=page]:bg-blush aria-[current=page]:font-bold aria-[current=page]:text-primary"}>
            <WeddingIcon name={icon} /> {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto border-t border-border pt-3">
        <p className="flex items-center gap-3 px-3 py-2 text-sm wrap-anywhere">
          <WeddingIcon name="person" /><span><bdi>{name}</bdi> ({role})</span>
        </p>
        <LogoutButton icon={<WeddingIcon name="logout" />} className={navItem + " cursor-pointer disabled:cursor-wait disabled:opacity-75"} />
      </div>
    </div>
  );

  return (
    <>
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh w-[250px] shrink-0 overflow-y-auto border-r border-outline bg-surface lg:block">
        {sidebar}
      </aside>
      <header className="fixed inset-x-0 top-0 z-20 flex h-[68px] items-center gap-3 bg-background/95 px-4 shadow-card backdrop-blur lg:left-[250px] lg:px-8 lg:shadow-none">
        <button type="button" className={iconButton + " -ml-2 lg:hidden"} aria-label="Open navigation"
          aria-haspopup="dialog" aria-controls="workspace-drawer" onClick={() => drawer.current?.showModal()}>
          <WeddingIcon name="menu" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-tight font-semibold text-primary lg:text-[28px]">Make My Marriage</p>
          <p className="truncate text-xs text-copy lg:hidden">{couple}</p>
        </div>
        <span aria-label={name} role="img" className="grid size-10 place-items-center rounded-full border border-outline bg-blush text-sm font-semibold text-primary lg:hidden">{initials(name)}</span>
      </header>
      <dialog ref={drawer} id="workspace-drawer" aria-label="Wedding navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[92vw] overflow-y-auto bg-surface text-foreground backdrop:bg-foreground/40"
        onClick={(event) => {
          if (event.target === event.currentTarget && event.clientX > event.currentTarget.getBoundingClientRect().right) {
            event.currentTarget.close();
          }
        }}>
        {sidebar}
      </dialog>
    </>
  );
}
