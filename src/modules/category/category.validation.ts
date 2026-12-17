import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name is too short").max(50),
  description: z.string().trim().max(200).optional(),
  icon: z.string().trim().optional(),
  isActive: z.boolean().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CategoryPayload = z.infer<typeof createCategorySchema>;