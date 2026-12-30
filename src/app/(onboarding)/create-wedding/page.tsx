import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasMembership } from "@/modules/members/membership.repository";
import { WeddingForm } from "@/modules/wedding/components/wedding-form";
import { requirePageSession } from "@/server/auth/current-user";
import { requestTime } from "@/server/request-time";

export const metadata = { title: "Create your wedding | Make My Marriage" };

export default async function CreateWeddingPage() {
  const session = await requirePageSession("/create-wedding");
  if (await hasMembership(session.userId)) redirect("/celebration");

  return (
    <main className="mx-auto grid min-h-svh max-w-7xl content-center gap-y-5 px-5 py-6 sm:px-8 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-6 lg:py-10">
      <Link href="/" className="flex w-fit items-center gap-3 text-primary lg:mt-2">
        <Image src="/homepage/monogram.svg" width={44} height={44} alt="" className="size-10 rounded-lg border border-outline/60 lg:size-11" />
        <span className="text-lg leading-tight font-bold tracking-tight lg:text-xl">
          Make My Marriage
          <span className="block text-[11px] font-medium tracking-widest text-bronze lg:uppercase">Wedding Workspace</span>
        </span>
      </Link>
      <WeddingForm key={session.user.id} userId={session.user.id} expiresAt={session.expiresAt.getTime()} initialTime={requestTime()} />
    </main>
  );
}
