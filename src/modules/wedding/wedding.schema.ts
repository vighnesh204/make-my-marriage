import { z } from "zod";

export const defaultTimeZone = "Asia/Kolkata";

function validZone(timeZone: string) {
  if (timeZone.length > 80 || !/^[A-Za-z][\w+/-]*$/.test(timeZone)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const line = (limit: number) => z.string().trim().max(limit, "Use up to " + limit + " characters.")
  .regex(/^[^\p{Cc}]*$/u, "Use a single line.");
const location = z.strictObject({
  formattedAddress: line(300).optional(),
  city: line(150).optional(),
  state: line(100).optional(),
  country: line(100).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  googlePlaceId: line(256).optional(),
}).refine((value) => value.city || value.formattedAddress, "Enter your wedding city or location.")
  .refine((value) => (value.latitude === undefined) === (value.longitude === undefined),
    "Include both coordinates.");

export const createWeddingSchema = z.strictObject({
  brideName: line(100).min(1, "Enter the bride’s name."),
  groomName: line(100).min(1, "Enter the groom’s name."),
  title: line(150).optional(),
  description: z.string().trim().max(1000, "Use up to 1,000 characters.").optional(),
  weddingDate: z.iso.date("Choose a valid date.").refine((date) => !date.startsWith("0000"), "Choose a valid year."),
  timeZone: z.string().max(80).refine(validZone, "Choose a valid time zone.").default(defaultTimeZone),
  location,
});

export type WeddingInput = z.infer<typeof createWeddingSchema>;
export type WeddingErrors = Partial<Record<keyof WeddingInput, string>>;

export function weddingErrors(error: z.ZodError) {
  const errors: WeddingErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && Object.hasOwn(createWeddingSchema.shape, field)) {
      errors[field as keyof WeddingInput] ??= issue.message;
    }
  }
  return errors;
}
