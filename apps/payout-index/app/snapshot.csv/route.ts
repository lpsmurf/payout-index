import { snapshotCsv } from "../../lib/csv";
import { snapshot } from "../../lib/snapshot";

export const dynamic = "force-static";

export function GET() {
  return new Response(snapshotCsv(snapshot), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="payout-index.csv"',
    },
  });
}
