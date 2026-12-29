import type { ReactNode } from "react";
import { EVENTS, INVITATIONS, SAMPLE_TASKS, SAMPLE_WEDDING } from "./sample-wedding";
import { Icon } from "./preview-icon";
import { Card, GalleryPreview, SampleAction, Status, WeddingPhoto } from "./preview-ui";

function Feature({ label, title, children, span = "lg:col-span-4" }: {
  label: string;
  title: string;
  children: ReactNode;
  span?: string;
}) {
  return (
    <Card className={`flex min-w-0 flex-col justify-between gap-5 ${span}`}>
      <div>
        <p className="text-xs font-semibold tracking-wide text-bronze">{label}</p>
        <h3 className="mt-1 text-card">{title}</h3>
      </div>
      {children}
    </Card>
  );
}

function GuestList() {
  return (
    <div className="overflow-hidden rounded-xl border border-outline">
      <table className="w-full text-left text-xs leading-5">
        <caption className="sr-only">Sample guest list</caption>
        <thead className="bg-subtle text-copy">
          <tr>
            <th className="px-3 py-2 font-semibold">Guest</th>
            <th className="hidden font-semibold sm:table-cell md:hidden lg:table-cell">Events</th>
            <th className="px-3 font-semibold">RSVP</th>
          </tr>
        </thead>
        <tbody>
          {INVITATIONS.map(({ guest: name, events, status }) => (
            <tr key={name} className="border-t border-outline">
              <td className="px-3 py-2.5">
                {name}
                <span className="block text-muted sm:hidden md:block lg:hidden">{events}</span>
              </td>
              <td className="hidden sm:table-cell md:hidden lg:table-cell">{events}</td>
              <td className="px-3"><Status label={status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExpenseSummary() {
  return (
    <div className="space-y-3 rounded-xl border border-outline bg-subtle p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <span className="text-xs text-copy">Total recorded</span>
        <strong className="text-xl font-semibold">{SAMPLE_WEDDING.recordedExpenses}</strong>
      </div>
      {[["Catering", "62%"], ["Decoration", "24%"]].map(([category, share]) => (
        <div key={category}>
          <div className="mb-1 flex justify-between text-xs text-copy">{category}<span>{share}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-accent" style={{ width: share }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="px-4 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-7xl">
        <div data-reveal="" className="mb-10 max-w-2xl sm:mb-14">
          <h2 className="mb-4 text-section">Your wedding plans, together in one place.</h2>
          <p className="text-base leading-relaxed text-copy">One shared workspace for every celebration, responsibility and detail.</p>
        </div>
        <div className="feature-grid grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-12">
          <Feature label="Wedding Events" title="Every celebration, beautifully organized." span="lg:col-span-5">
            <ul className="space-y-3 rounded-xl border border-outline bg-subtle p-4 text-xs leading-5">
              {EVENTS.map(({ name, date, time }) => (
                <li key={name} className="flex justify-between gap-2">
                  <span className="font-medium">{name}</span>
                  <span className="shrink-0 text-copy">{date} · {time}</span>
                </li>
              ))}
            </ul>
          </Feature>
          <Feature label="Guest Management & RSVPs" title="Know who’s coming." span="lg:col-span-7">
            <GuestList />
          </Feature>
          <Feature label="Task Management" title="Less reminding. More getting things done.">
            <ul className="space-y-3">
              {SAMPLE_TASKS.map(([task, detail, status]) => (
                <li key={task} className="flex items-center justify-between gap-2 rounded-xl border border-outline bg-subtle p-3">
                  <div>
                    <p className="font-semibold">{task}</p>
                    <p className="text-xs text-copy">{detail}</p>
                  </div>
                  <span className="sr-only">{status}</span>
                  <Icon name={status === "Completed" ? "check" : "circle"} className="size-5 text-primary" />
                </li>
              ))}
            </ul>
          </Feature>
          <Feature label="Expense Management" title="Keep track of where it all goes.">
            <ExpenseSummary />
          </Feature>
          <Feature label="Vendor Management" title="All your vendors. All in one place.">
            <ul className="space-y-3">
              {[
                ["Saffron & Sage Catering", "Catering", "Reception"],
                ["Studio Kora", "Photography", "Mehendi"],
              ].map(([name, category, event]) => (
                <li key={name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline p-3">
                  <div><p className="font-semibold">{name}</p><p className="text-xs text-copy">{category}</p></div>
                  <span className="rounded-full bg-soft px-2.5 py-1 text-[11px] font-semibold text-primary">{event}</span>
                </li>
              ))}
            </ul>
          </Feature>
          <Feature label="Personalized Wedding Website" title="A little corner of the internet for your big day.">
            <div className="overflow-hidden rounded-xl border border-outline bg-subtle">
              <WeddingPhoto className="h-36" />
              <div className="p-3.5">
                <p className="font-display text-card">{SAMPLE_WEDDING.couple}</p>
                <p className="text-xs text-copy">{SAMPLE_WEDDING.date} · {SAMPLE_WEDDING.city}</p>
                <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Icon name="tv" />YouTube livestream configured
                </span>
              </div>
            </div>
          </Feature>
          <Feature label="Digital Invitations" title="An invitation made personal.">
            <div className="rounded-xl border border-outline bg-subtle p-5 text-center">
              <p className="text-[11px] font-semibold tracking-widest text-copy uppercase">You are invited</p>
              <p className="mt-2 font-display text-card">{SAMPLE_WEDDING.couple}</p>
              <p className="text-xs text-copy">{SAMPLE_WEDDING.celebrationDates} · {SAMPLE_WEDDING.city}</p>
              <div className="mx-auto mt-4 w-fit"><SampleAction>Confirm RSVP</SampleAction></div>
            </div>
          </Feature>
          <Feature label="Private Wedding Gallery" title="Every memory, together.">
            <div className="space-y-3">
              <GalleryPreview />
              <SampleAction secondary><Icon name="upload" />Upload photos</SampleAction>
            </div>
          </Feature>
        </div>
      </div>
    </section>
  );
}
