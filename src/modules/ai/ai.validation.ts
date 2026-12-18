import { z } from "zod";

export const recommendSchema = z.object({
  query: z
    .string()
    .trim()
    .min(3, "Tell us a little more about what you need")
    .max(300, "Keep it under 300 characters"),
});