import { Response } from "express";

type Meta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type Payload<T> = {
  statusCode: number;
  message: string;
  data?: T;
  meta?: Meta;
};

export const sendResponse = <T>(res: Response, payload: Payload<T>) => {
  res.status(payload.statusCode).json({
    success: true,
    message: payload.message,
    meta: payload.meta,
    data: payload.data,
  });
};