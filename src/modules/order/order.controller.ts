import { Request, Response } from "express";
import { OrderService } from "./order.service";
import { sendResponse } from "../../utils/sendResponse";
import { getPagination } from "../../utils/pagination";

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

const getMyOrders = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query);
  const { items, meta } = await OrderService.getMyOrders(req.user!.id, page, limit);
  sendResponse(res, { statusCode: 200, message: "Orders fetched", data: items, meta });
};

const getMyOrder = async (req: Request<{ id: string }>, res: Response) => {
  const data = await OrderService.getMyOrderById(req.user!.id, req.params.id);
  sendResponse(res, { statusCode: 200, message: "Order fetched", data });
};

const getLibrary = async (req: Request, res: Response) => {
  const data = await OrderService.getMyLibrary(req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Library fetched", data });
};

const getDownload = async (req: Request<{ productId: string }>, res: Response) => {
  const data = await OrderService.getDownloadLink(req.user!.id, req.params.productId);
  sendResponse(res, { statusCode: 200, message: "Download ready", data });
};

export const OrderController = {
  preview,
  checkout,
  cancel,
  getMyOrders,
  getMyOrder,
  getLibrary,
  getDownload,
};