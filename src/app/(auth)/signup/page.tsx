import type { Metadata } from "next";
import { AuthPanel } from "../auth-panel";

export const metadata: Metadata = {
  title: "Create an account | Make My Marriage",
  description: "Start planning your wedding in one shared space.",
};

function SignupPortrait() {
  return (
    <aside
      aria-hidden="true"
      className="auth-enter col-start-2 row-span-2 row-start-1 hidden flex-col justify-end border-l border-border bg-primary bg-[url('/authentication/signup-portrait.webp')] bg-cover bg-position-[center_35%] lg:flex"
    >
      <div className="flex flex-1 flex-col justify-end bg-linear-to-t from-[#2a0c18]/90 via-[#2a0c18]/35 to-transparent p-12 text-background">
        <p className="font-display text-[2.5rem] leading-tight">
          Big day ahead.<br />
          <em className="text-blush">Let’s make it simple.</em>
        </p>
        <p className="mt-2.5 text-[13px] leading-5 tracking-wide text-background/90">
          Your celebrations, guest list, and calm — all in one place.
        </p>
      </div>
    </aside>
  );
}

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <>
      <AuthPanel mode="signup" searchParams={searchParams} />
      <SignupPortrait />
    </>
  );
}
