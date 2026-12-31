export default function MembersLoading() {
  return (
    <div role="status" className="mx-auto max-w-[1030px] px-4 py-8 sm:px-8">
      <p className="font-display text-3xl text-primary">Loading wedding members…</p>
      <div aria-hidden="true" className="mt-6 h-48 rounded-2xl border border-border bg-surface motion-safe:animate-pulse" />
    </div>
  );
}
