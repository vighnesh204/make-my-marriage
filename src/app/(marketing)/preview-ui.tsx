import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { RsvpStatus, TaskStatus } from "./sample-wedding";
import { Icon } from "./preview-icon";

export function ActionLink({ href, children, secondary = false }: {
  href: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  const color = secondary
    ? "border-border bg-surface text-primary hover:bg-soft"
    : "border-transparent bg-primary text-white hover:bg-primary-hover";

  return (
    <Link href={href} className={`homepage-action inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-7 py-3 text-sm font-semibold ${color}`}>
      {children}
      {!secondary && <Icon name="arrow" />}
    </Link>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div data-reveal="" className={`rounded-2xl border border-outline bg-surface p-5 shadow-card sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

const STATUS_COLORS = {
  "To Do": "bg-subtle text-copy",
  "In Progress": "bg-champagne text-bronze",
  Completed: "bg-blush/60 text-primary",
  Pending: "bg-subtle text-copy",
  Attending: "bg-blush/60 text-primary",
  "Not Attending": "bg-subtle text-copy",
} satisfies Record<TaskStatus | RsvpStatus, string>;

export function Status({ label }: { label: TaskStatus | RsvpStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] leading-4 font-semibold whitespace-nowrap ${STATUS_COLORS[label]}`}>
      {label}
    </span>
  );
}

export function WeddingPhoto({ family = false, thumbnail = false, className }: {
  family?: boolean;
  thumbnail?: boolean;
  className: string;
}) {
  return (
    <div className={`wedding-photo overflow-hidden ${className}`}>
      <Image
        src={family ? "/homepage/mehendi-and-sangeet.jpg" : "/homepage/aarav-and-meera.jpg"}
        width={family ? 1200 : 1264}
        height={family ? 896 : 848}
        alt={family ? "Family celebrating the Mehendi and Sangeet" : "Aarav and Meera on their wedding day"}
        sizes={thumbnail ? "(min-width: 768px) 180px, 45vw" : "(min-width: 768px) 380px, 90vw"}
        className="size-full object-cover"
      />
    </div>
  );
}

export function GalleryPreview({ large = false }: { large?: boolean }) {
  const style = large ? "h-36 rounded-xl" : "h-28 rounded-lg";
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <WeddingPhoto family thumbnail className={style} />
      <WeddingPhoto thumbnail className={style} />
    </div>
  );
}

export function SampleAction({ children, secondary = false }: { children: ReactNode; secondary?: boolean }) {
  const color = secondary ? "border border-outline bg-subtle text-foreground" : "bg-primary text-white";
  return (
    <span className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center text-xs font-semibold ${color}`}>
      {children}
    </span>
  );
}
