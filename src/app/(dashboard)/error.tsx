"use client";

import Link from "next/link";

export default function WorkspaceError({ retry }: { retry: () => void }) {
  return (
    <main className="grid min-h-svh place-content-center gap-5 px-5 text-center">
      <h1 role="alert" className="text-4xl text-primary">We couldn’t load your workspace.</h1>
      <button type="button" onClick={retry} className="min-h-12 cursor-pointer rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-hover">Try again</button>
      <Link className="underline underline-offset-4" href="/">Return home</Link>
    </main>
  );
}
