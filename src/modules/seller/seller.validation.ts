import { z } from "zod";

export const applySchema = z.object({
  storeName: z.string().trim().min(3, "Store name needs at least 3 characters").max(50),
  storeDescription: z
    .string()
    .trim()
    .min(30, "Tell buyers a bit more about your store (at least 30 characters)")
    .max(500),
  portfolioUrl: z.union([z.string().trim().url("Portfolio must be a valid link"), z.literal("")]).optional(),
  specialties: z.array(z.string().trim()).min(1, "Pick at least one category").max(4, "Pick up to 4 categories"),
  agreeToTerms: z.literal(true, { message: "Please accept the seller terms" }),
});

export const reviewSchema = z
  .object({
    action: z.enum(["approve", "reject"]),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((data) => data.action === "approve" || (data.reason && data.reason.length >= 5), {
    message: "Give the applicant a reason (at least 5 characters)",
    path: ["reason"],
  });

export type ApplyPayload = z.infer<typeof applySchema>;