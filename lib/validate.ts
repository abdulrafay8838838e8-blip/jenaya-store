import { z } from "zod";

const uuid = z.uuid();
export const cartItems = z
  .array(
    z.object({
      product_id: uuid,
      variant_id: uuid.nullable(),
      quantity: z.number().int().min(1).max(50),
      customization: z.string().max(500).default(""),
    }),
  )
  .min(1, "Your cart is empty.")
  .max(40);

const phone = z
  .string()
  .trim()
  .refine((v) => /^(\+|00)?[0-9]{10,15}$/.test(v.replace(/[\s()-]/g, "")), "Enter a valid phone number, for example 0300 1234567.");
const email = z.string().trim().max(200).pipe(z.email("Enter a valid email address."));

export const checkout = z.object({
  idempotency_key: uuid,
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  phone,
  email,
  address: z.string().trim().min(8, "Enter your complete delivery address.").max(400),
  city: z.string().trim().min(2, "Enter your city.").max(80),
  postal_code: z.string().trim().max(12, "That postal code is too long.").default(""),
  notes: z.string().trim().max(1000).default(""),
  payment_method: z.string().min(1, "Choose how you would like to pay."),
  discount_code: z.string().max(30).nullable(),
  expected_total_paisa: z.number().int().min(0),
  items: cartItems,
});
export type CheckoutInput = z.input<typeof checkout>;

export const contact = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email,
  phone: z.string().trim().max(30).default(""),
  message: z.string().trim().min(5, "Write a little more so we can help.").max(3000),
});
export const emailOnly = email;

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

export const proofTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
