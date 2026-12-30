import { z } from "zod";

export const PASSWORD_HINT = "Use 15 to 128 characters.";
export const INVALID_CREDENTIALS = "Invalid email or password.";
export type AuthMode = "login" | "signup";

const email = z.string().trim().max(254, "Use up to 254 characters.")
  .pipe(z.email("Enter a valid email address."));

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, "Enter your password.")
    .refine((value) => Array.from(value).length <= 128, "Use up to 128 characters."),
});

export const signupSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter your full name.").max(100, "Use up to 100 characters.")
    .regex(/^[^\p{Cc}]*$/u, "Enter your name on one line."),
  email,
  password: z.string().refine((value) => {
    const length = Array.from(value).length;
    return length >= 15 && length <= 128 && value.trim().length > 0;
  }, PASSWORD_HINT),
});

export const forgotPasswordSchema = signupSchema.pick({ email: true });
export const resetTokenSchema = z.string().regex(/^[\w-]{43}$/);
export const resetPasswordSchema = signupSchema.pick({ password: true }).extend({ token: resetTokenSchema });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AuthErrors = Partial<Record<keyof SignupInput, string>>;

export function parseAuthInput(mode: AuthMode, input: unknown) {
  if (mode === "login") return { mode, ...loginSchema.safeParse(input) };
  return { mode, ...signupSchema.safeParse(input) };
}

export function fieldErrors(error: z.ZodError): AuthErrors {
  const errors: AuthErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field === "name" || field === "email" || field === "password") {
      errors[field] ??= issue.message;
    }
  }
  return errors;
}
