import { Request, Response } from "express";
import { ReviewService } from "./review.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

type IdParams = { id: string };

const productReviews = async (req: Request<{ productId: string }>, res: Response) => {
  const { page, limit } = getPagination(req.query, 5);
  const { items, breakdown, meta } = await ReviewService.getProductReviews(req.params.productId, page, limit);
  sendResponse(res, { statusCode: 200, message: "Reviews fetched", data: { items, breakdown }, meta });
};

const latest = async (_req: Request, res: Response) => {
  const data = await ReviewService.getLatestReviews();
  sendResponse(res, { statusCode: 200, message: "Latest reviews fetched", data });
};

const eligibility = async (req: Request<{ productId: string }>, res: Response) => {
  const data = await ReviewService.getEligibility(req.user!.id, req.user!.role, req.params.productId);
  sendResponse(res, { statusCode: 200, message: "Eligibility checked", data });
};

const create = async (req: Request, res: Response) => {
  const data = await ReviewService.createReview(req.user!.id, req.body);
  sendResponse(res, { statusCode: 201, message: "Thanks for your review!", data });
};

const update = async (req: Request<IdParams>, res: Response) => {
  const data = await ReviewService.updateReview(req.user!.id, req.params.id, req.body);
  sendResponse(res, { statusCode: 200, message: "Review updated", data });
};

const remove = async (req: Request<IdParams>, res: Response) => {
  await ReviewService.deleteReview(req.user!.id, req.params.id);
  sendResponse(res, { statusCode: 200, message: "Review deleted" });
};

const mine = async (req: Request, res: Response) => {
  const data = await ReviewService.getMyReviews(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Your reviews fetched", data });
};

const sellerReviews = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const product = typeof req.query.product === "string" ? req.query.product : undefined;
  const rating = Number(req.query.rating) || undefined;
  const { items, meta } = await ReviewService.getSellerReviews(req.user!.id, { product, rating }, page, limit);
  sendResponse(res, { statusCode: 200, message: "Reviews fetched", data: items, meta });
};

const allReviews = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
  const { items, meta } = await ReviewService.getAllReviews(status, page, limit);
  sendResponse(res, { statusCode: 200, message: "Reviews fetched", data: items, meta });
};

const moderate = async (req: Request<IdParams>, res: Response) => {
  const data = await ReviewService.removeReview(req.params.id, req.body.reason);
  sendResponse(res, { statusCode: 200, message: "Review removed", data });
};

export const ReviewController = {
  productReviews,
  latest,
  eligibility,
  create,
  update,
  remove,
  mine,
  sellerReviews,
  allReviews,
  moderate,
};