import { z } from "zod";

export const requestVerificationSchema = z.object({
  portfolioUrl: z.string().trim().url("Add a link to your website or portfolio"),
  note: z
    .string()
    .trim()
    .min(30, "Tell us a bit about yourself and your work (at least 30 characters)")
    .max(500, "Keep it under 500 characters"),
});

export const reviewVerificationSchema = z
  .object({
    action: z.enum(["approve", "reject", "revoke"]),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((d) => d.action === "approve" || (d.reason && d.reason.length >= 5), {
    message: "Give the seller a reason (at least 5 characters)",
    path: ["reason"],
  });

export type RequestVerificationPayload = z.infer<typeof requestVerificationSchema>;