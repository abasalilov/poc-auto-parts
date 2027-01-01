import { getModelsByYearMake } from "@/lib/vehicleQueries";
import { respondWith } from "../respond";

export const runtime = "nodejs";
// Static vehicle data keyed by the query string; computed per request, then cached at the CDN for 1 day by its Cache-Control header.
export const dynamic = "force-dynamic";

/** GET /api/vehicles/models?year=2011&make=CHRYSLER */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  return respondWith("models", () =>
    getModelsByYearMake(searchParams.get("year") ?? "", searchParams.get("make") ?? ""),
  );
}
