import "server-only";
import type { EmailTransport } from "@/server/email/transport";
import { applicationOrigin } from "@/server/security/origin";

export async function sendPasswordReset(
  transport: EmailTransport, to: string, token: string, minutes: number,
) {
  const url = new URL("/reset-password", applicationOrigin());
  url.hash = new URLSearchParams({ token }).toString();
  const subject = "Reset your Make My Marriage password";
  const details = `This link works once and expires in ${minutes} minutes. After resetting your password, sign in again on each device.`;
  const help = "If you didn’t request this, you can ignore this email. Your password will stay the same.";

  await transport.send({
    to, subject,
    text: [subject, "Use this link to choose a new password.", url.href, details, help, "Make My Marriage"].join("\n\n"),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${subject}</title></head>
<body style="margin:0;background:#faf8f5;color:#262326;font:16px/1.6 Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:32px 16px">
    <div style="max-width:500px;margin:auto;padding:32px;background:white;border:1px solid #e7dde1;border-radius:16px">
      <p style="margin:0;color:#632c40;font:bold 18px Georgia,serif">Make My Marriage</p>
      <h1 style="margin:28px 0 12px;font:normal 34px/1.15 Georgia,serif">Reset your password</h1>
      <p>Use the button below to choose a new password for your wedding workspace.</p>
      <p style="margin:26px 0"><a href="${url.href}" style="display:inline-block;background:#632c40;color:white;padding:14px 24px;border-radius:10px;text-decoration:none;font-weight:bold">Reset password &#8594;</a></p>
      <p>${details}</p>
      <p style="font-size:14px;color:#514347">If the button doesn’t work, copy this link into your browser.<br>
        <a href="${url.href}" style="color:#632c40;word-break:break-all">${url.href}</a></p>
      <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #e7dde1;font-size:14px;color:#514347">${help}</p>
    </div>
  </td></tr></table>
</body></html>`,
  });
}
