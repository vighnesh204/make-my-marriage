import type { ReactNode } from "react";
import { initials } from "@/lib/initials";
import { WeddingSession } from "@/modules/wedding/components/wedding-session";
import { formatWeddingDate } from "@/modules/wedding/wedding-date";
import { requireWorkspace } from "@/server/auth/current-user";
import { WorkspaceNavigation } from "./workspace-navigation";
import "./workspace.css";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { user, expiresAt, wedding, member } = await requireWorkspace();
  const groom = wedding.groomName.split(/\s+/)[0];
  const bride = wedding.brideName.split(/\s+/)[0];

  return (
    <WeddingSession userId={user.id} weddingId={member.weddingId.toHexString()} role={member.role}
      expiresAt={expiresAt.getTime()} destination="/app/settings/members">
      <div className="flex min-h-svh">
        <WorkspaceNavigation
          couple={groom + " & " + bride}
          monogram={initials(groom) + "&" + initials(bride)}
          date={formatWeddingDate(wedding.weddingDate)}
          name={user.name}
          role={member.role === "ADMIN" ? "Admin" : "Manager"}
        />
        <main id="workspace-content" tabIndex={-1} className="min-w-0 flex-1 pt-[68px]">
          {children}
        </main>
      </div>
    </WeddingSession>
  );
}
