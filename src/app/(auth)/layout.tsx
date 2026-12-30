import type { ReactNode } from "react";
import "./auth.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] bg-background antialiased lg:grid-cols-2 lg:bg-surface">
      {children}
    </div>
  );
}
