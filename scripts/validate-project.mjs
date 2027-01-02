import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const main = read("main.js");
const configText = read("config.js");
const rules = read("firestore.rules");

for (const file of ["main.js", "config.js", "effects.js", "town.js", "style.css", "firestore.rules"]) {
  assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `Missing project file: ${file}`);
}

assert.match(html, /src=["']\.\/main\.js["']/i, "index.html must load main.js");
assert.match(main, /await runTransaction\(db,async\(tx\)=>\{/, "Gift issue/claim flows should use Firestore transactions");
assert.match(main, /async function claimPendingGifts\(\)/, "Gift claim handler is missing");
assert.match(main, /vipTier=result\.vipTier/, "Claiming a gift must refresh live VIP state");
assert.match(main, /exp100Until=result\.exp100Until/, "Claiming a gift must refresh live EXP gift state");
assert.match(main, /collection\(db,"gifts",giftTarget\.uid,"items"\)/, "GM gifts must be addressed to the selected recipient UID");
assert.match(main, /claimed:false/, "New GM gifts must start unclaimed");
const saveStart = main.indexOf("async function save(force=false)");
const saveEnd = main.indexOf("\\nasync function loadUser()", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart, "Player save function is missing");
const saveCode = main.slice(saveStart, saveEnd);
assert.doesNotMatch(saveCode, /\\b(?:email|vipTier|vipUntil|trialVipGranted)\\s*[,}:]/, "Player autosaves must not overwrite server-managed identity or entitlement fields");
assert.match(main, /Number\.isSafeInteger\(amount\)/, "Gift amount validation is missing");
assert.match(main, /inventoryBefore/, "GM gift rollback snapshot is missing");
assert.doesNotMatch(main, /sendPlayerGift/, "Player-to-player gift sending must remain disabled");
const rosterCode = main.slice(main.indexOf("async function refreshPlayersRoster"), main.indexOf('$("playersBtn")'));
assert.ok(rosterCode.length > 0, "Player roster renderer is missing");
assert.doesNotMatch(rosterCode, /innerHTML/, "Player roster must render user-controlled names with text nodes");
assert.match(read("town.js"), /collection\(db, "public_players"\)/, "Town peers must use the public roster collection");
assert.match(rules, /townOffsetY/, "Public roster rules must include bounded town position fields");
assert.match(main, /async function syncPublicPlayerProfile\(online=true\)/, "Public roster sync helper is missing");
assert.match(main, /collection\(db,"public_players"\)/, "Roster must read from public profile documents");
assert.doesNotMatch(main, /collection\(db,"users"\),orderBy\("lastSeen"/, "Roster must not read private user documents");

assert.match(rules, /request\.auth\.token\.email == 'noom\.eze@gmail\.com'/, "Rules must identify the verified GM account");
assert.ok(rules.includes("match /gifts/{userId}/items/{giftId}"), "Gift rules path is missing");
assert.ok(rules.includes("match /public_players/{userId}"), "Public roster rules are missing");
assert.match(rules, /allow read: if isAdmin\(\) \|\| isOwner\(userId\)/, "Private player records must not be readable by every signed-in user");
assert.match(rules, /allow create: if isAdmin\(\)/, "Only GM should be allowed to create gift records");
assert.match(rules, /hasOnly\(\['claimed', 'claimedAt'\]\)/, "Recipient claim updates must be limited to claim fields");

const config = await import(`data:text/javascript;base64,${Buffer.from(configText).toString("base64")}`);
const titleCostMatch = main.match(/const TITLE_GEM_COSTS=(\{[\s\S]*?\});/);
assert.ok(titleCostMatch, "Title gem price table is missing");
const titleCosts = JSON.parse(titleCostMatch[1].replace(/([,{]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3'));
const nonStarterTitles = config.TITLES.filter((title) => title.id !== "starter").map((title) => title.id).sort();
assert.deepEqual(Object.keys(titleCosts).sort(), nonStarterTitles, "Every non-starter title must have exactly one gem price");
const gemIds = ["emerald", "sapphire", "ruby", "amethyst", "sun", "amber", "azure", "shadow", "rose"];
for (const [titleId, price] of Object.entries(titleCosts)) {
  assert.ok(price && Object.keys(price).length > 0, `Title ${titleId} must cost at least one gem type`);
  for (const [gemId, amount] of Object.entries(price)) {
    assert.ok(gemIds.includes(gemId), `Unknown gem ${gemId} in title ${titleId}`);
    assert.ok(Number.isSafeInteger(amount) && amount > 0, `Invalid ${gemId} price for title ${titleId}`);
  }
}

console.log("Maplemini project checks passed.");
