import { Request, Response } from "express";
import { SellerProductService } from "./seller-product.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

type IdParams = { id: string };

const uploadUrl = async (req: Request, res: Response) => {
  const data = await SellerProductService.createUploadUrl(req.user!.id, req.body.fileName);
  sendResponse(res, { statusCode: 200, message: "Upload URL ready", data });
};

const create = async (req: Request, res: Response) => {
  const data = await SellerProductService.createProduct(req.user!.id, req.body);
  sendResponse(res, { statusCode: 201, message: "Product submitted for review", data });
};

const listMine = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
  const { items, meta } = await SellerProductService.listMyProducts(req.user!.id, status, page, limit);
  sendResponse(res, { statusCode: 200, message: "Products fetched", data: items, meta });
};

const getMine = async (req: Request<IdParams>, res: Response) => {
  const data = await SellerProductService.getMyProduct(req.user!.id, req.params.id);
  sendResponse(res, { statusCode: 200, message: "Product fetched", data });
};

const update = async (req: Request<IdParams>, res: Response) => {
  const data = await SellerProductService.updateProduct(req.user!.id, req.params.id, req.body);
  const message = data.sentForReview ? "Changes saved and sent for review" : "Product updated";
  sendResponse(res, { statusCode: 200, message, data });
};

const archive = async (req: Request<IdParams>, res: Response) => {
  const data = await SellerProductService.toggleArchive(req.user!.id, req.params.id);
  const message = data.status === "archived" ? "Product archived" : "Product restored and sent for review";
  sendResponse(res, { statusCode: 200, message, data });
};

const remove = async (req: Request<IdParams>, res: Response) => {
  const data = await SellerProductService.deleteProduct(req.user!.id, req.params.id);
  const message = data.archived ? "This product has sales, so it was archived instead" : "Product deleted";
  sendResponse(res, { statusCode: 200, message, data });
};

export const SellerProductController = { uploadUrl, create, listMine, getMine, update, archive, remove };