import { Request, Response } from "express";
import { WishlistService } from "./wishlist.service";
import { sendResponse } from "../../utils/sendResponse";

type ProductParams = { productId: string };

const getWishlist = async (req: Request, res: Response) => {
  const data = await WishlistService.getWishlist(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Wishlist fetched", data });
};

const getIds = async (req: Request, res: Response) => {
  const data = await WishlistService.getIds(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Wishlist ids fetched", data });
};

const add = async (req: Request<ProductParams>, res: Response) => {
  const data = await WishlistService.add(req.user!.id, req.params.productId);
  sendResponse(res, { statusCode: 200, message: "Saved to your wishlist", data });
};

const remove = async (req: Request<ProductParams>, res: Response) => {
  const data = await WishlistService.remove(req.user!.id, req.params.productId);
  sendResponse(res, { statusCode: 200, message: "Removed from your wishlist", data });
};

export const WishlistController = { getWishlist, getIds, add, remove };