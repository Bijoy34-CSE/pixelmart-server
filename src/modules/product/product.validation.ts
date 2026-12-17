import { z } from "zod";
import { PRODUCT_SORTS } from "./product.constants";

export const productQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  category: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  fileType: z.string().trim().optional(), // comma separated, e.g. "ZIP,Figma"
  sort: z.enum(PRODUCT_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type ProductQuery = z.infer<typeof productQuerySchema>;