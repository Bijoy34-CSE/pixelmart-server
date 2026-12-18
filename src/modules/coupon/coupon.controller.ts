import { Request, Response } from "express";
import { CouponService } from "./coupon.service";
import { sendResponse } from "../../utils/sendResponse";

type CodeParams = { code: string };

const listMine = async (req: Request, res: Response) => {
  const data = await CouponService.listMine(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Coupons fetched", data });
};

const create = async (req: Request, res: Response) => {
  const data = await CouponService.create(req.user!.id, req.body);
  sendResponse(res, { statusCode: 201, message: "Coupon created", data });
};

const setActive = async (req: Request<CodeParams>, res: Response) => {
  const data = await CouponService.setActive(req.user!.id, req.params.code, req.body.active);
  sendResponse(res, { statusCode: 200, message: data.active ? "Coupon turned on" : "Coupon turned off", data });
};

const remove = async (req: Request<CodeParams>, res: Response) => {
  const data = await CouponService.remove(req.user!.id, req.params.code);
  sendResponse(res, {
    statusCode: 200,
    message: "deactivated" in data ? "This code has been used, so it was turned off instead" : "Coupon deleted",
    data,
  });
};

export const CouponController = { listMine, create, setActive, remove };