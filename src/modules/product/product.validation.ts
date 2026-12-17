import { z } from "zod";
import { FILE_TYPES, MAX_FILE_SIZE, PRODUCT_SORTS } from "./product.constants";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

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

export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  fileSize: z.number().int().positive().max(MAX_FILE_SIZE, "Files can be up to 50 MB"),
});

const productFields = z.object({
  name: z.string().trim().min(3, "Product name is too short").max(100),
  category: objectId,
  shortDescription: z.string().trim().min(20, "Short description needs at least 20 characters").max(200),
  description: z.string().trim().min(80, "Full description needs at least 80 characters").max(5000),
  thumbnail: z.string().trim().url("Thumbnail must be an image link"),
  previewImages: z
    .array(z.string().trim().url("Each preview must be an image link"))
    .min(1, "Add at least one preview image")
    .max(6, "Up to 6 preview images"),
  file: z.object({
    key: z.string().min(1),
    originalName: z.string().min(1),
    mimeType: z.string().optional(),
  }),
  fileType: z.enum(FILE_TYPES),
  fileSize: z.number().int().positive().max(MAX_FILE_SIZE),
  price: z.number().min(1, "Minimum price is $1").max(999, "Maximum price is $999"),
  discountPrice: z.number().min(0).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10, "Up to 10 tags").default([]),
});

const discountBelowPrice = (data: { price?: number; discountPrice?: number | null }) =>
  data.discountPrice == null || data.price == null || data.discountPrice < data.price;

const discountMessage = {
  message: "Discount price must be lower than the regular price",
  path: ["discountPrice"],
};

export const createProductSchema = productFields.refine(discountBelowPrice, discountMessage);

export const updateProductSchema = productFields
  .partial()
  .extend({ updateNote: z.string().trim().max(200).optional() })
  .refine(discountBelowPrice, discountMessage);

export type ProductQuery = z.infer<typeof productQuerySchema>;
export type CreateProductPayload = z.infer<typeof createProductSchema>;
export type UpdateProductPayload = z.infer<typeof updateProductSchema>;
export const moderateProductSchema = z
  .object({
    action: z.enum(["approve", "reject", "archive"]),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((data) => data.action !== "reject" || (data.reason && data.reason.length >= 5), {
    message: "Tell the seller why it was rejected (at least 5 characters)",
    path: ["reason"],
  });