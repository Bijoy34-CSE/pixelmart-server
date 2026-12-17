import { RequestHandler } from "express";
import { ZodType } from "zod";
import AppError from "../utils/AppError";

export const validateRequest =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const message = result.error.issues.map((issue) => issue.message).join(", ");
      throw new AppError(400, message);
    }

    // continue with the cleaned data (trimmed strings, coerced numbers, unknown keys removed)
    req.body = result.data;
    next();
  };