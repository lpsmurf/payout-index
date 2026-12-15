/**
 * Writes data/snapshot.json from the synthetic test APIs, so the site builds before the first live
 * pull. The page shows a "sample data" banner while `source` is "fixture". Replace it with
 * `pnpm snapshot`.
 */
import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFixtureSnapshot } from "../test/fixtures/fake-apis";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "snapshot.json");
await writeFile(out, `${JSON.stringify(await buildFixtureSnapshot(), null, 1)}\n`);
console.log(`Wrote sample ${out}`);
