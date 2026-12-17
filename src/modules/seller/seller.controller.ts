import { Request, Response } from "express";
import { SellerService } from "./seller.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

const apply = async (req: Request, res: Response) => {
  const data = await SellerService.apply(req.user!.id, req.body);
  sendResponse(res, { statusCode: 201, message: "Application submitted", data });
};

const myApplication = async (req: Request, res: Response) => {
  const data = await SellerService.getMyApplication(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Application fetched", data });
};

const listApplications = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
  const { items, meta } = await SellerService.listApplications(status, page, limit);
  sendResponse(res, { statusCode: 200, message: "Applications fetched", data: items, meta });
};

const review = async (req: Request<{ userId: string }>, res: Response) => {
  const data = await SellerService.reviewApplication(req.params.userId, req.body.action, req.body.reason);
  const message = req.body.action === "approve" ? "Seller approved" : "Application rejected";
  sendResponse(res, { statusCode: 200, message, data });
};

const publicProfile = async (req: Request<{ id: string }>, res: Response) => {
  const data = await SellerService.getPublicProfile(req.params.id);
  sendResponse(res, { statusCode: 200, message: "Seller profile fetched", data });
};

export const SellerController = { apply, myApplication, listApplications, review, publicProfile };