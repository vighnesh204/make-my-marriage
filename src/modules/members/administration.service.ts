import "server-only";
import { ForbiddenError } from "@/server/auth/authorization";
import {
  adminTransaction, applyChange, countAdmins, findTarget, type AdminScope, type MemberChange,
} from "./administration.repository";

export class MemberConflict extends Error {
  readonly code: "NOT_FOUND" | "LAST_ADMIN" | "CONFLICT";

  constructor(code: MemberConflict["code"]) {
    super(code);
    this.code = code;
  }
}

export function changeMember(admin: AdminScope, id: string, change: MemberChange, expectedRole?: AdminScope["role"]) {
  return adminTransaction(admin, async (session) => {
    const target = await findTarget(admin.weddingId, id, session);
    if (!target) throw new MemberConflict("NOT_FOUND");
    const remove = "remove" in change;
    if (target.role === "ADMIN" && (remove || change.role !== "ADMIN") &&
        await countAdmins(admin.weddingId, session) <= 1) throw new MemberConflict("LAST_ADMIN");
    // The verified acting Admin must always survive the operation as an Admin.
    if (admin.userId.equals(target.userId)) throw new ForbiddenError();
    if (expectedRole && target.role !== expectedRole) throw new MemberConflict("CONFLICT");
    if (!await applyChange(target, change, session)) throw new MemberConflict("CONFLICT");
    return remove ? { success: true } : { data: { membershipId: target._id.toHexString(), role: change.role } };
  });
}
