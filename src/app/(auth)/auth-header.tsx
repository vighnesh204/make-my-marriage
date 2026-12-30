import Image from "next/image";
import Link from "next/link";

export function AuthHeader({ backToLogin = false }: { backToLogin?: boolean }) {
  return (
    <div className="px-5 pt-4 min-[360px]:px-6 lg:px-12 lg:pt-7">
      <header className="mx-auto flex w-full max-w-md flex-wrap items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2 text-primary min-[360px]:gap-3">
          <Image src="/homepage/monogram.svg" width={36} height={36} alt="" />
          <span className="text-sm leading-tight font-semibold min-[360px]:text-base lg:text-[17px]">
            Make My Marriage
            <span className="block text-[10px] tracking-wide text-copy min-[360px]:text-[11px]">Wedding Workspace</span>
          </span>
        </Link>
        <Link href={backToLogin ? "/login" : "/"} className="flex min-h-10 items-center gap-1 text-xs font-semibold text-copy hover:text-primary hover:underline">
          <span aria-hidden="true">←</span> {backToLogin ? "Back to Sign in" : "Back to home"}
        </Link>
      </header>
    </div>
  );
}
