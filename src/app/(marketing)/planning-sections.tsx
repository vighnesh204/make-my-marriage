import { SAMPLE_WEDDING } from "./sample-wedding";
import { Icon } from "./preview-icon";
import { Card } from "./preview-ui";

const PLANNING = [
  ["notes", "Scattered guest lists", "Keep one guest list and choose who to invite to each event."],
  ["messages", "Endless group messages", "Give each family member a clear set of tasks."],
  ["money", "Expense notes", "Record expenses in rupees and see totals by category."],
  ["list", "Forgotten tasks", "See who’s responsible, what’s due and what’s done."],
  ["people", "Vendor contact details", "Keep contact details, event information and notes together."],
] as const;

export function Planning() {
  return (
    <section className="bg-subtle px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div data-reveal="" className="lg:col-span-5">
          <h2 className="mb-6 text-section">
            Your wedding has enough moving parts.<br />
            <em className="text-primary">Your plans deserve one place.</em>
          </h2>
          <p className="text-base leading-relaxed text-copy">
            Between guest lists, family group chats, vendor calls and spreadsheets named <span className="font-medium text-foreground">final_final_v7</span>,
            wedding planning can get overwhelming surprisingly quickly. Bring everything together and spend more time looking forward to your wedding.
          </p>
        </div>
        <div data-reveal="" className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {PLANNING.map(([icon, title, copy]) => (
            <div key={title} className="flex gap-3 rounded-xl border border-outline bg-surface p-4 shadow-card sm:last:col-span-2">
              <Icon name={icon} className="mt-0.5 size-5 text-primary" />
              <div>
                <h3 className="mb-1 font-sans text-base font-semibold">{title}</h3>
                <p className="text-[13px] leading-5 text-copy">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STAGES = [
  ["01 · Before the wedding", "Plan & organize", "Create your workspace, invite your family, plan events, manage guests, assign responsibilities and organize expenses."],
  ["02 · During the wedding", "Coordinate & celebrate", "Share the schedule and venue details on your wedding website. Add a YouTube livestream for guests joining from afar."],
  ["03 · After the wedding", "Collect & revisit", "Collect photos from your guests, share the gallery with family and revisit your favorite moments together."],
];

export function Journey() {
  return (
    <section id="how-it-works" className="bg-subtle px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 data-reveal="" className="mb-10 max-w-2xl text-section sm:mb-14">From saying yes to remembering every moment.</h2>
        <div className="preview-group grid gap-5 md:grid-cols-3 lg:gap-8">
          {STAGES.map(([stage, title, copy]) => (
            <Card key={stage}>
              <p className="text-xs font-semibold tracking-wide text-bronze">{stage}</p>
              <h3 className="mt-2 mb-3 text-card">{title}</h3>
              <p className="text-copy">{copy}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

const THEMES = [
  ["Classic Indian", "border-double border-4 border-accent bg-primary font-display text-background"],
  ["Minimal Elegant", "border border-border bg-surface font-display text-foreground"],
  ["Modern Celebration", "border border-primary/20 bg-champagne/50 font-sans text-primary"],
];

export function Themes() {
  return (
    <section id="themes" className="px-4 py-14 sm:px-8 sm:py-20">
      <div data-reveal="" className="mx-auto max-w-5xl rounded-2xl border border-outline bg-blush/40 px-5 py-10 text-center sm:p-14">
        <h2 className="mb-4 text-section">One wedding, three website themes.</h2>
        <p className="text-base leading-relaxed text-copy">See how the same wedding details look in three different styles.</p>
        <fieldset className="mt-8 grid min-w-0 gap-5 sm:grid-cols-3">
          <legend className="sr-only">Highlight a wedding website preview</legend>
          {THEMES.map(([theme, style], index) => (
            <label key={theme} className="theme-option relative cursor-pointer">
              <input
                type="radio"
                name="theme-preview"
                value={theme}
                defaultChecked={index === 0}
                className="sr-only"
              />
              <span aria-hidden="true" className={`theme-sample grid min-h-28 place-content-center gap-1 rounded-xl p-3 ${style}`}>
                <span className="text-2xl">{SAMPLE_WEDDING.couple}</span>
                <span className="font-sans text-[11px] tracking-wider uppercase">{SAMPLE_WEDDING.date} · {SAMPLE_WEDDING.city}</span>
              </span>
              <span className="mt-2 block font-semibold text-primary">{theme}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </section>
  );
}

const PRIVACY = [
  ["lock", "Private wedding workspace", "Only wedding members can access the planning workspace."],
  ["shield", "Controlled collaboration", "Admins manage membership and roles. Managers help coordinate the wedding."],
  ["link", "Personalized guest access", "Each invitation shows the events selected for that guest."],
  ["photo", "Shared memories", "Anyone with your gallery link can view the photos. Share it with people you trust."],
] as const;

export function Privacy() {
  return (
    <section id="privacy" className="bg-subtle px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 data-reveal="" className="mb-12 text-center text-section">Your wedding. Your people. Your privacy.</h2>
        <div className="preview-group grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PRIVACY.map(([icon, title, copy]) => (
            <Card key={title}>
              <Icon name={icon} className="mb-4 size-6 text-primary" />
              <h3 className="mb-1 font-sans text-base font-semibold">{title}</h3>
              <p className="text-[13px] leading-5 text-copy">{copy}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
