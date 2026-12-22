import { handle } from "@/lib/server/db";
import { ipHash, limit } from "@/lib/server/limit";
import { readJson } from "@/lib/server/body";
import { createOrder, orderSchema } from "@/lib/server/orders";

export const POST = handle(async (req: Request) => {
  await limit("orders", ipHash(req.headers), 15, 3600);
  return Response.json(await createOrder(await readJson(req, orderSchema)));
});
