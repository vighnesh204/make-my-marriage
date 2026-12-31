import { MemberList } from "@/modules/members/components/member-list";
import { InviteForm, PendingInvitations } from "@/modules/members/components/invitations";
import { invitationPage } from "@/modules/members/invitation.schema";
import { listInvitations } from "@/modules/members/invitation.service";
import { listWeddingMembers } from "@/modules/members/membership.service";
import { WeddingIcon } from "@/modules/wedding/components/wedding-icon";
import { requireWorkspace } from "@/server/auth/current-user";
import { requestTime } from "@/server/request-time";

export const metadata = { title: "Wedding Members | Make My Marriage" };

export default async function MembersPage({ searchParams }: PageProps<"/app/settings/members">) {
  const { member, user, wedding } = await requireWorkspace();
  const params = invitationPage.safeParse({ page: (await searchParams).page });
  const [members, pending] = await Promise.all([
    listWeddingMembers(member),
    member.role === "ADMIN" ? listInvitations(member, params.success ? params.data : { page: 1, limit: 50 }) : null,
  ]).catch(() => {
    throw new Error("Wedding members are temporarily unavailable.");
  });
  const identity = { userId: user.id, weddingId: member.weddingId.toHexString() };
  const count = members.length;
  const noun = count === 1 ? "member" : "members";

  return (
    <div className="workspace-reveal mx-auto max-w-[1030px] px-4 py-6 sm:px-8">
      <p className="mb-6 hidden items-center gap-3 text-xs font-medium lg:flex">
        Settings <span aria-hidden="true">›</span> <span className="text-primary">Wedding Members</span>
      </p>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] tracking-tight sm:text-[40px]">Wedding members</h1>
          <p className="mt-2 text-sm text-copy sm:text-base">Plan together with the people you trust.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <span className="text-copy sm:rounded-full sm:bg-blush sm:px-3 sm:py-1.5 sm:text-primary">
            {count} active {noun}{pending && <> · {pending.pagination.total} pending<span className="hidden sm:inline"> {pending.pagination.total === 1 ? "invitation" : "invitations"}</span></>}
          </span>
          <span className="hidden items-center gap-2 rounded-full border border-outline bg-surface px-3 py-1.5 text-copy sm:flex">
            <WeddingIcon name="shield" />
            {member.role === "ADMIN" ? "You have Admin access" : "Manager view · Read-only member list"}
          </span>
        </div>
      </div>
      {pending && <InviteForm {...identity} page={pending.pagination.page}
        couple={wedding.groomName.split(/\s+/)[0] + " & " + wedding.brideName.split(/\s+/)[0]} />}
      <MemberList {...identity} members={members} canManage={member.role === "ADMIN"} />
      {pending && <PendingInvitations {...identity} items={pending.data} page={pending.pagination.page}
        total={pending.pagination.total} totalPages={pending.pagination.totalPages} now={requestTime()} />}
    </div>
  );
}
