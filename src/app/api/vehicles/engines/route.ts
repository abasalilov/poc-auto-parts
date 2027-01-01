import { getEnginesByModel } from "@/lib/vehicleQueries";
import { respondWith } from "../respond";

export const runtime = "nodejs";
// Static vehicle data keyed by the query string; computed per request, then cached at the CDN for 1 day by its Cache-Control header.
export const dynamic = "force-dynamic";

/** GET /api/vehicles/engines?modelId=5776 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  return respondWith("engines", () => getEnginesByModel(Number(searchParams.get("modelId"))));
}
