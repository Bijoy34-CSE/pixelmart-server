export const PRODUCT_STATUSES = ["pending", "approved", "rejected", "archived"] as const;

export const FILE_TYPES = [
  "ZIP",
  "PDF",
  "EPUB",
  "Figma",
  "PSD",
  "AI",
  "SVG",
  "PNG",
  "PPTX",
  "Keynote",
  "TTF/OTF",
  "BLEND/GLB",
] as const;

export const PRODUCT_SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type ProductSort = (typeof PRODUCT_SORTS)[number];
// extensions we accept for the downloadable file
export const ALLOWED_FILE_EXTENSIONS = [
  "zip", "rar", "7z", "pdf", "epub", "fig", "psd", "ai", "svg", "png",
  "pptx", "key", "ttf", "otf", "woff2", "blend", "glb",
];

export const MAX_FILE_SIZE = 50 * 1024 * 1024; // supabase free tier limit per file