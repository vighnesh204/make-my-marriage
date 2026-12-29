import { Icon } from "./preview-icon";
import { EVENTS, FAMILY_TASKS, INVITATIONS, SAMPLE_WEDDING } from "./sample-wedding";

const SIDEBAR = [
  ["Overview", "overview"], ["Events", "calendar"], ["Tasks", "check"],
  ["Guests", "people"], ["Expenses", "money"], ["Vendors", "shop"],
  ["Wedding website", "globe"], ["Gallery", "photo"], ["Settings", "settings"],
] as const;

const STATS = [
  ["Guest invitations", SAMPLE_WEDDING.invitations],
  ["People attending", SAMPLE_WEDDING.peopleAttending],
  ["Tasks completed", `${SAMPLE_WEDDING.tasksCompleted} of ${SAMPLE_WEDDING.totalTasks}`],
  ["Recorded expenses", SAMPLE_WEDDING.recordedExpenses],
];

function Summary({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="rounded-xl border border-outline p-4 sm:p-5">
      <h3 className="mb-3 font-sans text-base font-semibold">{title}</h3>
      <ul className="space-y-3 text-xs leading-5">
        {rows.map(([label, status]) => (
          <li key={label} className="flex items-start justify-between gap-2">
            {label}<span className="shrink-0 font-semibold text-copy">{status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DashboardPreview() {
  return (
    <figure id="workspace" data-reveal="dashboard" className="mx-auto mt-12 max-w-6xl overflow-hidden rounded-2xl border border-outline bg-surface shadow-preview sm:mt-14">
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-b border-outline bg-subtle px-4 py-4 sm:px-6">
        <h2 className="flex items-center gap-3 font-sans text-base font-semibold">
          <span className="size-3 rounded-full border border-primary/40 bg-primary/20" />
          <span><span className="sr-only">Example workspace for </span>{SAMPLE_WEDDING.couple}’s Wedding</span>
        </h2>
        <span className="flex items-center gap-2 rounded-full border border-outline bg-surface px-3 py-1 text-xs font-semibold text-bronze">
          <Icon name="clock" />{SAMPLE_WEDDING.daysUntilWedding} days until the wedding
        </span>
      </figcaption>
      <div className="grid lg:grid-cols-12">
        <ul className="hidden gap-1 border-r border-outline bg-background/50 p-4 text-xs font-semibold text-copy lg:col-span-3 lg:flex lg:flex-col">
          {SIDEBAR.map(([label, icon]) => (
            <li key={label} className="flex items-center gap-3 rounded-lg px-3 py-2 first:bg-blush/60 first:text-primary">
              <Icon name={icon} className="size-5" />{label}
            </li>
          ))}
        </ul>
        <div className="min-w-0 space-y-4 p-3 sm:space-y-6 sm:p-6 lg:col-span-9">
          <dl className="grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-4">
            {STATS.map(([label, value]) => (
              <div key={label} className="flex flex-col justify-between gap-1 rounded-xl border border-outline bg-subtle p-3 sm:p-4">
                <dt className="text-[11px] leading-4 font-semibold tracking-wide text-copy">{label}</dt>
                <dd className="text-base leading-7 font-semibold min-[360px]:text-lg sm:text-xl">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-outline p-4 sm:p-5">
              <h3 className="mb-4 font-sans text-base font-semibold">Upcoming celebrations</h3>
              <ul className="space-y-3">
                {EVENTS.slice(0, 4).map(({ name, date, time, venue, featured }) => (
                  <li key={name} className={`flex items-center justify-between gap-2 border-l-2 pl-3 ${featured ? "border-primary" : "border-accent"}`}>
                    <div>
                      <p className="font-display text-2xl leading-tight sm:text-[28px]">{name}</p>
                      <p className="text-xs leading-5 text-copy">{date} · {venue}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${featured ? "bg-blush/60 text-primary" : "bg-subtle text-copy"}`}>{time}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4">
              <Summary
                title="RSVP overview"
                rows={INVITATIONS.map(({ guest, status, attending }) => [
                  status === "Attending" ? `${guest} (${attending})` : guest,
                  status,
                ])}
              />
              <Summary
                title="Assigned family responsibilities"
                rows={FAMILY_TASKS.slice(-3).map(([name, task, status]) => [`${name} · ${task}`, status])}
              />
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
