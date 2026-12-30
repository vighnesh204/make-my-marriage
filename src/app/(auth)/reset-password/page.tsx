import type { Metadata } from "next";
import { RecoveryPanel } from "../recovery-panel";

export const metadata: Metadata = {
  title: "Reset password | Make My Marriage",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return <RecoveryPanel mode="reset-password" />;
}
