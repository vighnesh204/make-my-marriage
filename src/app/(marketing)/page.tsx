export default function HomePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-12 text-center">
      <div>
        <svg
          aria-hidden="true"
          viewBox="0 0 64 40"
          className="mx-auto mb-6 w-16 text-accent"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <circle cx="22" cy="22" r="15" />
          <circle cx="42" cy="22" r="15" />
          <path d="M32 1v7M28.5 4.5h7" />
        </svg>
        <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
          Wedding Workspace
        </p>
        <h1 className="mt-3 text-4xl tracking-tight text-primary sm:text-6xl">
          Make My Marriage
        </h1>
        <p className="mt-5 text-sm text-muted sm:text-base">
          Application foundation successfully initialized.
        </p>
      </div>
    </main>
  );
}
