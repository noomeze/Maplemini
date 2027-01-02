import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const main = read("main.js");
const config = read("config.js");

for (const file of ["main.js", "config.js", "effects.js", "town.js", "style.css"]) {
  assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `Missing project file: ${file}`);
}

assert.match(html, /src=["']\.\/main\.js["']/i, "index.html must load main.js");
assert.match(main, /await runTransaction\(db,async\(tx\)=>\{/, "Gift issue/claim flows should use Firestore transactions");
assert.match(main, /async function claimPendingGifts\(\)/, "Gift claim handler is missing");
assert.match(main, /collection\(db,"gifts",giftTarget\.uid,"items"\)/, "GM gifts must be addressed to the selected recipient UID");
assert.match(main, /claimed:false/, "New GM gifts must start unclaimed");
assert.match(main, /Number\.isSafeInteger\(amount\)/, "Gift amount validation is missing");
assert.match(main, /inventoryBefore/, "GM gift rollback snapshot is missing");
assert.match(config, /export const MAX_LEVEL =999/, "Expected MAX_LEVEL configuration is missing");

const gemIds = ["emerald", "sapphire", "ruby", "amethyst", "sun", "amber", "azure", "shadow", "rose"];
for (const id of gemIds) assert.ok(main.includes(`${id}:`), `Missing gem definition: ${id}`);

console.log("Maplemini project checks passed.");
