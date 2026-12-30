"use client";

import Link from "next/link";

export default function WeddingError({ retry }: { retry: () => void }) {
  return (
    <main className="grid min-h-svh place-content-center gap-6 px-6 text-center">
      <h1 className="text-4xl text-primary">We couldn’t load your wedding.</h1>
      <button type="button" onClick={retry} className="cursor-pointer rounded-xl bg-primary p-3 text-white">Try again</button>
      <Link href="/" className="underline">Return home</Link>
    </main>
  );
}
