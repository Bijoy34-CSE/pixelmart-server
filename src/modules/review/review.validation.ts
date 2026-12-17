import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const createReviewSchema = z.object({
  product: objectId,
  rating: z.number().int().min(1, "Pick a rating").max(5),
  comment: z.string().trim().min(10, "Write at least 10 characters").max(1000),
});

export const updateReviewSchema = createReviewSchema.omit({ product: true }).partial();

export const removeReviewSchema = z.object({
  reason: z.string().trim().min(5, "Add a moderation reason (at least 5 characters)").max(300),
});