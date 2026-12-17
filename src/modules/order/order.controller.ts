import { Request, Response } from "express";
import { OrderService } from "./order.service";
import { sendResponse } from "../../utils/sendResponse";

const preview = async (req: Request, res: Response) => {
  const data = await OrderService.previewOrder(req.user!.id, req.body.productIds);
  sendResponse(res, { statusCode: 200, message: "Order summary ready", data });
};

const checkout = async (req: Request, res: Response) => {
  const data = await OrderService.createCheckoutSession(
    { id: req.user!.id, email: req.user!.email },
    req.body.productIds
  );
  sendResponse(res, { statusCode: 201, message: "Checkout session created", data });
};

const cancel = async (req: Request<{ id: string }>, res: Response) => {
  const data = await OrderService.cancelOrder(req.user!.id, req.params.id);
  sendResponse(res, { statusCode: 200, message: "Order cancelled", data });
};

export const OrderController = { preview, checkout, cancel };