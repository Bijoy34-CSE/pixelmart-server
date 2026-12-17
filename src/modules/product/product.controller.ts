import { Request, Response } from "express";
import { ProductService } from "./product.service";
import { productQuerySchema } from "./product.validation";
import { sendResponse } from "../../utils/sendResponse";
import AppError from "../../utils/AppError";

const getProducts = async (req: Request, res: Response) => {
  const parsed = productQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues.map((issue) => issue.message).join(", "));
  }

  const { items, meta } = await ProductService.getPublicProducts(parsed.data);
  sendResponse(res, { statusCode: 200, message: "Products fetched", data: items, meta });
};

const getFeatured = async (_req: Request, res: Response) => {
  const data = await ProductService.getFeaturedProducts();
  sendResponse(res, { statusCode: 200, message: "Featured products fetched", data });
};

const getTrending = async (_req: Request, res: Response) => {
  const data = await ProductService.getTrendingProducts();
  sendResponse(res, { statusCode: 200, message: "Trending products fetched", data });
};

const getBySlug = async (req: Request<{ slug: string }>, res: Response) => {
  const data = await ProductService.getProductBySlug(req.params.slug);
  sendResponse(res, { statusCode: 200, message: "Product fetched", data });
};

const getRelated = async (req: Request<{ slug: string }>, res: Response) => {
  const data = await ProductService.getRelatedProducts(req.params.slug);
  sendResponse(res, { statusCode: 200, message: "Related products fetched", data });
};

export const ProductController = { getProducts, getFeatured, getTrending, getBySlug, getRelated };