import { z } from "zod";
import { signupSchema } from "@/modules/auth/auth.schema";

export const invitationSchema = z.strictObject({
  email: signupSchema.shape.email,
  role: z.enum(["ADMIN", "MANAGER"]).default("MANAGER"),
});

const positive = z.string().regex(/^[1-9]\d{0,6}$/).transform(Number);
export const invitationPage = z.strictObject({
  page: positive.default(1),
  limit: positive.pipe(z.number().max(100)).default(50),
});

export type InvitationInput = z.infer<typeof invitationSchema>;
export type PendingInvitation = InvitationInput & {
  id: string;
  status: "PENDING";
  createdAt: string;
  expiresAt: string;
};
