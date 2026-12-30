import type { AuthMode } from "@/modules/auth/auth.schema";
import { AuthForm } from "@/modules/auth/components/auth-form";
import { guardAuthPage } from "@/server/auth/current-user";
import { AuthHeader } from "./auth-header";

type AuthPanelProps = { mode: AuthMode; searchParams: PageProps<"/login" | "/signup">["searchParams"] };

export async function AuthPanel({ mode, searchParams }: AuthPanelProps) {
  const destination = await guardAuthPage((await searchParams).next);
  const spacing = mode === "login"
    ? "[@media(min-height:700px)]:max-lg:pb-17 lg:pb-[clamp(5rem,100svh_-_28rem,18.25rem)]"
    : "[@media(min-height:800px)]:max-lg:pt-22 lg:pb-[clamp(5rem,100svh_-_32rem,11.25rem)]";

  return (
    <>
      <AuthHeader />
      <main className="auth-enter relative col-start-1 row-start-2 flex flex-col justify-center px-5 min-[360px]:px-6 lg:px-12">
        <div className={`mx-auto w-full max-w-md py-6 lg:pt-10 ${spacing}`}>
          {destination === null ? (
            <p role="alert">We couldn’t check your session. Please refresh and try again.</p>
          ) : (
            <AuthForm mode={mode} destination={destination} />
          )}
        </div>
      </main>
    </>
  );
}
