import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";
import styles from "../celebration/celebration.module.css";

export const primary = "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover motion-safe:transition-colors";
export const secondary = "inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-primary hover:bg-soft motion-safe:transition-colors";

export function InvitationBrand() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-display text-[28px] leading-none text-primary sm:text-[32px]">
      <Image src="/homepage/monogram.svg" alt="" width={36} height={36} loading="eager" className="size-8 rounded-lg sm:size-9" />
      Make My Marriage
    </Link>
  );
}

const noticeIcons = { invalid: "close", expired: "clock", accepted: "check", revoked: "blocked", error: "alert" } as const;

export function InvitationCard({ children, notice }: { children: ReactNode; notice?: keyof typeof noticeIcons }) {
  return (
    <main className={styles.reveal}>
      <InvitationBrand />
      <section className={"mt-7 w-full rounded-2xl border border-outline bg-surface px-6 py-6 text-center shadow-card sm:mt-9 sm:p-10 " +
        (notice ? "max-w-lg sm:py-12" : "max-w-[540px]")}>
        <div className={"relative mx-auto mb-5 grid place-items-center rounded-full border border-outline bg-subtle text-primary " +
          (notice ? "size-20 after:absolute after:-bottom-5 after:h-px after:w-12 after:bg-accent/60 [&>svg]:size-8" : "size-12 [&>svg]:size-6")}>
          <WeddingIcon name="mail" />
          {notice && <span className="absolute -right-1 bottom-0 grid size-7 place-items-center rounded-full border border-outline bg-surface text-bronze"><WeddingIcon name={noticeIcons[notice]} /></span>}
        </div>
        {children}
      </section>
    </main>
  );
}
