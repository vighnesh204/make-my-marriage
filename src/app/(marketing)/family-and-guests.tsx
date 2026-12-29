import { FAMILY_TASKS, SAMPLE_WEDDING } from "./sample-wedding";
import { Icon } from "./preview-icon";
import { Card, GalleryPreview, SampleAction, Status } from "./preview-ui";

export function Family() {
  return (
    <section className="bg-subtle px-4 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div data-reveal="" className="lg:col-span-5">
          <h2 className="text-section">
            You two are getting married.<br />
            <em className="text-primary">Everyone else can help.</em>
          </h2>
          <p className="mt-4 mb-8 text-base leading-relaxed text-copy">
            Invite the people you trust, share responsibilities and let your family help bring your wedding together.
          </p>
          <div className="space-y-3">
            <div className="rounded-xl border border-outline bg-surface p-4">
              <h3 className="mb-1 font-sans text-base font-semibold">Admin</h3>
              <p className="text-copy">Manage wedding members, roles and workspace settings.</p>
            </div>
            <div className="rounded-xl border border-outline bg-surface p-4">
              <h3 className="mb-1 font-sans text-base font-semibold">Manager</h3>
              <p className="text-copy">Help organize events, coordinate vendors and update shared tasks.</p>
            </div>
          </div>
        </div>
        <div data-reveal="" className="overflow-hidden rounded-2xl border border-outline bg-surface shadow-card lg:col-span-7">
          <table className="w-full text-left">
            <caption className="bg-subtle px-4 py-4 text-left text-base font-semibold sm:px-6">Shared family tasks</caption>
            <thead className="bg-background text-xs text-copy">
              <tr className="border-t border-outline">
                <th className="px-3 py-3 font-semibold sm:px-6">Family member</th>
                <th className="py-3 font-semibold">Responsibility</th>
                <th className="px-2 py-3 font-semibold sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="text-xs sm:text-sm">
              {FAMILY_TASKS.map(([member, task, status]) => (
                <tr key={member} className="border-t border-outline">
                  <td className="px-3 py-3.5 font-medium sm:px-6">{member}</td>
                  <td className="py-3.5 text-copy">{task}</td>
                  <td className="px-2 py-3.5 sm:px-6"><Status label={status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function GuestExperience() {
  return (
    <section id="guests" className="px-4 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div data-reveal="" className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
          <h2 className="mb-4 text-section">A beautiful experience for everyone you invite.</h2>
          <p className="text-base leading-relaxed text-copy">
            These examples show how guests can view invitations, RSVP and share photos through private links. No account required.
          </p>
        </div>
        <div className="preview-group mx-auto grid max-w-md gap-6 lg:max-w-none lg:grid-cols-3 lg:gap-8">
          <Card>
            <h3 className="mb-4 font-sans text-sm font-semibold">01 · Digital Invitation</h3>
            <div className="rounded-xl border border-outline bg-subtle p-4 text-center">
              <p className="font-display text-card">{SAMPLE_WEDDING.couple}</p>
              <p className="mt-1 text-xs text-copy">{SAMPLE_WEDDING.date} · {SAMPLE_WEDDING.city}</p>
              <p className="my-4 border-y border-outline py-3 text-[13px] leading-6">
                Haldi · Mehendi · Sangeet<br />Wedding Ceremony · Reception
              </p>
              <SampleAction>RSVP Now</SampleAction>
            </div>
          </Card>
          <Card>
            <h3 className="mb-4 font-sans text-sm font-semibold">02 · Guest RSVP</h3>
            <div className="space-y-4 rounded-xl border border-outline bg-subtle p-4 text-[13px] font-semibold">
              <div>
                <p className="mb-2">Will you be attending?</p>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <span className="rounded-lg border border-primary bg-soft p-2 text-primary">Yes, happily</span>
                  <span className="rounded-lg border border-outline bg-surface p-2">Unable to</span>
                </div>
              </div>
              <div>
                <p className="mb-2">Number of attendees</p>
                <p className="rounded-lg border border-outline bg-surface px-3 py-2 font-normal">2 guests</p>
              </div>
              <SampleAction>Submit RSVP</SampleAction>
            </div>
          </Card>
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-sans text-sm font-semibold">03 · Private Wedding Gallery</h3>
              <span className="rounded-full bg-blush/60 px-2 py-1 text-[11px] font-semibold text-primary">No account needed</span>
            </div>
            <div className="space-y-4 rounded-xl border border-outline bg-subtle p-4">
              <GalleryPreview large />
              <div className="rounded-xl border border-outline bg-surface p-4 text-center">
                <Icon name="qr" className="mx-auto size-20 rounded-xl border border-outline p-3 text-primary" />
                <p className="mt-3 text-xs text-copy">Sample QR code for gallery access.</p>
              </div>
              <SampleAction><Icon name="upload" />Upload photos</SampleAction>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
