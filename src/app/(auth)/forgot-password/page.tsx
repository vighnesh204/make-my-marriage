import type { Metadata } from "next";
import { RecoveryPanel } from "../recovery-panel";

export const metadata: Metadata = {
  title: "Forgot password | Make My Marriage",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return <RecoveryPanel mode="forgot-password" />;
}
