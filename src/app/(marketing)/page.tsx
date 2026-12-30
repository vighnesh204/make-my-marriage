import type { Metadata } from "next";
import { getPageSession } from "@/server/auth/current-user";
import "./homepage.css";
import { HomepageMotion } from "./homepage-motion";
import { DashboardPreview } from "./dashboard-preview";
import { Family, GuestExperience } from "./family-and-guests";
import { Features } from "./features";
import { Header } from "./header";
import { Journey, Planning, Privacy, Themes } from "./planning-sections";
import { ActionLink } from "./preview-ui";

export const metadata: Metadata = {
  title: "Make My Marriage | Indian Wedding Planning",
  description: "Plan your wedding celebrations, coordinate family tasks, manage invitations and track expenses in one shared wedding workspace.",
  icons: { icon: "/homepage/monogram.svg" },
};

function PlanningLink({ showSignup }: { showSignup: boolean }) {
  return showSignup
    ? <ActionLink href="/signup">Start Planning</ActionLink>
    : <ActionLink href="#workspace">Preview the workspace</ActionLink>;
}

function Hero({ showSignup }: { showSignup: boolean }) {
  return (
    <section className="px-4 pt-14 pb-16 sm:px-8 sm:pt-20 sm:pb-28">
      <div className="hero-copy mx-auto max-w-4xl text-center">
        <span className="mb-6 inline-block rounded-full bg-blush/60 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-primary">
          Designed for Indian weddings
        </span>
        <h1 className="mb-6 text-hero">
          Plan your entire wedding.<br />
          <em className="text-primary">Together</em>
        </h1>
        <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-copy">
          Plan every celebration, manage every guest and bring your family together, all in one beautifully organized place.
        </p>
        <div className="mb-4 flex flex-col justify-center gap-4 sm:flex-row">
          <PlanningLink showSignup={showSignup} />
          <ActionLink href="#how-it-works" secondary>See how it works</ActionLink>
        </div>
        <p className="text-[13px] leading-5 text-copy">Private planning · Shared family tasks · Guest RSVPs</p>
      </div>
      <DashboardPreview />
    </section>
  );
}

function Closing({ showSignup }: { showSignup: boolean }) {
  return (
    <section data-reveal="" className="bg-blush/30 px-4 py-16 text-center sm:px-8 sm:py-20">
      <h2 className="mb-6 text-hero">
        Less planning chaos.<br />
        <em className="text-primary">More moments that matter.</em>
      </h2>
      <p className="mx-auto mb-8 max-w-xl text-base leading-relaxed text-copy">
        Bring your people, plans and celebrations together. Give yourselves more room to enjoy the wedding you’ve been dreaming about.
      </p>
      <PlanningLink showSignup={showSignup} />
    </section>
  );
}

function Footer() {
  const groups = [
    { title: "Product", links: [["Features", "#features"], ["How it works", "#how-it-works"]] },
    { title: "Previews", links: [["Workspace", "#workspace"], ["Guest view", "#guests"]] },
    { title: "Wedding website", links: [["Themes", "#themes"], ["Privacy", "#privacy"]] },
  ];

  return (
    <footer className="border-t border-outline bg-subtle px-4 py-14 sm:px-8">
      <div data-reveal="" className="mx-auto flex max-w-7xl flex-col justify-between gap-8 md:flex-row md:items-center">
        <div>
          <a href="#top" className="font-display text-card text-primary">Make My Marriage</a>
          <p className="mt-1 text-copy">Wedding planning, beautifully organized.</p>
          <p className="mt-5 text-xs text-muted">© {new Date().getFullYear()} Make My Marriage. All rights reserved.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-[13px] sm:grid-cols-3 lg:gap-12">
          {groups.map(({ title, links }) => (
            <div key={title}>
              <p className="mb-3 font-semibold">{title}</p>
              {links.map(([label, href]) => (
                <a key={href} href={href} className="block py-1 text-copy hover:text-primary hover:underline">{label}</a>
              ))}
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}

export default async function HomePage() {
  const session = await getPageSession();
  const showSignup = session.status === "anonymous";
  return (
    <div id="top" className="homepage text-sm leading-[1.57] antialiased">
      <HomepageMotion />
      <span aria-hidden="true" data-page-start="" className="pointer-events-none absolute top-0 size-px" />
      <a className="sr-only z-20 rounded-lg bg-surface p-3 focus:not-sr-only focus:fixed focus:top-3 focus:left-3" href="#main">Skip to content</a>
      <Header session={session} />
      <main id="main" tabIndex={-1}>
        <Hero showSignup={showSignup} />
        <Planning />
        <Features />
        <Family />
        <GuestExperience />
        <Journey />
        <Themes />
        <Privacy />
        <Closing showSignup={showSignup} />
      </main>
      <Footer />
    </div>
  );
}
