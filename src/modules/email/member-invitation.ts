import "server-only";
import type { EmailTransport } from "@/server/email/transport";
import { applicationOrigin } from "@/server/security/origin";
import { formatWeddingDate } from "@/modules/wedding/wedding-date";
import type { InvitationInput } from "@/modules/members/invitation.schema";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export async function sendMemberInvitation(
  transport: EmailTransport, invitation: InvitationInput, token: string, expiresAt: Date,
  wedding: { brideName: string; groomName: string; weddingDate: string },
) {
  // Fragments stay out of HTTP request paths, including proxy and framework traces.
  const url = new URL("/member-invitations/open#" + token, applicationOrigin()).href;
  const role = invitation.role === "ADMIN" ? "Admin" : "Manager";
  const title = wedding.groomName + " & " + wedding.brideName;
  const date = formatWeddingDate(wedding.weddingDate);
  const subject = "You’re invited to plan a wedding • Make My Marriage";
  const details = "Join as " + role + " using the email address that received this invitation.";
  const expiry = "This private link is valid for 7 days and expires on " + expiresAt.toUTCString() + ".";
  const help = "Please don’t forward this link. If you weren’t expecting this invitation, you can ignore it.";
  await transport.send({
    to: invitation.email, subject,
    text: [subject, title, date, details, url, expiry, help].join("\n\n"),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${subject}</title></head>
<body style="margin:0;padding:32px 16px;background:#faf8f5;color:#262326;font:16px/1.6 Arial,sans-serif">
  <div style="max-width:500px;margin:auto;padding:32px;background:white;border:1px solid #e7dde1;border-radius:16px">
    <p style="margin:0;color:#632c40;font:bold 18px Georgia,serif">Make My Marriage</p>
    <h1 style="font:normal 34px/1.15 Georgia,serif">You’re invited to plan something special.</h1>
    <p style="color:#632c40;font:24px Georgia,serif">${escapeHtml(title)}<br><small>${escapeHtml(date)}</small></p>
    <p>${details}</p>
    <p><a href="${url}" style="display:inline-block;background:#632c40;color:white;padding:14px 24px;border-radius:10px;text-decoration:none">View invitation &#8594;</a></p>
    <p>${expiry}</p>
    <p style="word-break:break-all;font-size:14px">Or copy this link into your browser<br>${url}</p>
    <p style="font-size:14px;color:#514347;border-top:1px solid #e7dde1;padding-top:16px">${help}</p>
  </div>
</body></html>`,
  });
}
