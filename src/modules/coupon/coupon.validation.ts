import { z } from "zod";
import { COUPON_TYPES } from "../user/user.model";

export const couponCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,20}$/, "Use 4 to 20 letters or numbers, no spaces");

export const createCouponSchema = z
  .object({
    code: couponCode,
    type: z.enum(COUPON_TYPES),
    value: z.number().positive("Discount must be more than 0"),
    minSubtotal: z.number().min(0).default(0),
    maxUses: z.number().int().positive().nullable().optional(),
    expiresAt: z.coerce.date().nullable().optional(),
  })
  .refine((d) => d.type !== "percent" || d.value <= 90, {
    message: "A percentage discount can be at most 90%",
    path: ["value"],
  })
  .refine((d) => d.type !== "fixed" || d.value <= 500, {
    message: "A fixed discount can be at most $500",
    path: ["value"],
  })
  .refine((d) => !d.expiresAt || d.expiresAt.getTime() > Date.now(), {
    message: "The expiry date has to be in the future",
    path: ["expiresAt"],
  });

export const toggleCouponSchema = z.object({ active: z.boolean() });

export type CreateCouponPayload = z.infer<typeof createCouponSchema>;