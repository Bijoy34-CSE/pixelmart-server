import { Request, Response } from "express";
import { VerificationService } from "./verification.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

const getMine = async (req: Request, res: Response) => {
  const data = await VerificationService.getMine(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Verification status fetched", data });
};

const request = async (req: Request, res: Response) => {
  const data = await VerificationService.request(req.user!.id, req.body);
  sendResponse(res, { statusCode: 201, message: "Verification request sent", data });
};

const list = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
  const { items, meta } = await VerificationService.list(status, page, limit);
  sendResponse(res, { statusCode: 200, message: "Verification requests fetched", data: items, meta });
};

const review = async (req: Request<{ userId: string }>, res: Response) => {
  const data = await VerificationService.review(req.params.userId, req.body.action, req.body.reason);
  const messages = { approve: "Seller verified", reject: "Request rejected", revoke: "Verified badge removed" } as const;
  sendResponse(res, { statusCode: 200, message: messages[req.body.action as keyof typeof messages], data });
};

export const VerificationController = { getMine, request, list, review };