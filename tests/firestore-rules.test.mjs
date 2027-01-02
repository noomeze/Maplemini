import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, Timestamp } from "firebase/firestore";

const projectId = "demo-maplemini";
let env;

const now = () => Timestamp.now();
const publicProfile = (overrides = {}) => ({
  nickname: "Player",
  gender: "male",
  classId: "warrior",
  element: "fire",
  level: 1,
  mapId: "henesys",
  online: true,
  isGM: false,
  townX: 1450,
  townFace: 1,
  townOffsetY: 0,
  lastSeen: now(),
  updatedAt: now(),
  createdAt: now(),
  ...overrides
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
    }
  });
});

after(async () => {
  await env?.cleanup();
});

test("player can create and update only their public display profile", async () => {
  const db = env.authenticatedContext("player-a", {
    email: "player@example.com",
    email_verified: true
  }).firestore();
  const ref = doc(db, "public_players", "player-a");

  await assertSucceeds(setDoc(ref, publicProfile()));
  await assertSucceeds(updateDoc(ref, {
    nickname: "NewName",
    lastSeen: now(),
    updatedAt: now()
  }));
  await assertFails(updateDoc(ref, { isGM: true }));
  await assertFails(updateDoc(ref, { email: "private@example.com" }));
});

test("signed-in players can read the public roster but not another player's private record", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "player-b"), {
      email: "private@example.com",
      level: 10,
      mesos: 1000
    });
    await setDoc(doc(db, "users", "player-a"), {
      email: "player@example.com",
      nickname: "OwnProfile"
    });
    await setDoc(doc(db, "public_players", "player-b"), publicProfile({
      nickname: "VisiblePlayer"
    }));
  });

  const db = env.authenticatedContext("player-a", {
    email: "player@example.com",
    email_verified: true
  }).firestore();

  await assertSucceeds(getDoc(doc(db, "public_players", "player-b")));
  await assertFails(getDoc(doc(db, "users", "player-b")));
  await assertSucceeds(getDoc(doc(db, "users", "player-a")));
  for (const [field, value] of [
    ["vipTier", 7], ["vipUntil", Date.now() + 86400000],
    ["trialVipGranted", false], ["exp100Until", Date.now() + 86400000],
    ["isGM", true], ["email", "attacker@example.com"], ["banned", true]
  ]) {
    await assertFails(updateDoc(doc(db, "users", "player-a"), { [field]: value }));
  }
  await assertSucceeds(getDoc(doc(db, "users", "player-a")));
  await assertFails(updateDoc(doc(db, "users", "player-a"), { vipTier: 7 }));
});

test("only the verified GM can issue gifts", async () => {
  const playerDb = env.authenticatedContext("player-a", {
    email: "player@example.com",
    email_verified: true
  }).firestore();
  const gmDb = env.authenticatedContext("gm", {
    email: "noom.eze@gmail.com",
    email_verified: true
  }).firestore();

  const gift = {
    fromUid: "gm",
    fromName: "GM",
    kind: "map_gem",
    gemId: "emerald",
    amount: 3,
    claimed: false,
    createdAt: now()
  };

  await assertFails(setDoc(doc(playerDb, "gifts", "player-a", "items", "fake"), {
    ...gift,
    fromUid: "player-a"
  }));
  await assertSucceeds(setDoc(doc(gmDb, "gifts", "player-a", "items", "real"), gift));
  await assertFails(setDoc(doc(gmDb, "gifts", "player-a", "items", "extra-field"), {
    ...gift, email: "leak@example.com"
  }));
  await assertFails(setDoc(doc(gmDb, "gifts", "player-a", "items", "fractional"), {
    ...gift, amount: 1.5
  }));
  await assertFails(setDoc(doc(gmDb, "gifts", "player-a", "items", "missing-time"), {
    ...gift, createdAt: "not-a-timestamp"
  }));

  const unverifiedGmDb = env.authenticatedContext("unverified-gm", {
    email: "noom.eze@gmail.com",
    email_verified: false
  }).firestore();
  await assertFails(setDoc(doc(unverifiedGmDb, "gifts", "player-a", "items", "unverified"), {
    ...gift,
    fromUid: "unverified-gm"
  }));
});

test("recipient can claim only their own gift and cannot edit its contents", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "gifts", "player-a", "items", "claim-me"), {
      fromUid: "gm",
      fromName: "GM",
      kind: "meso",
      amount: 5000,
      claimed: false,
      createdAt: now()
    });
    await setDoc(doc(context.firestore(), "gifts", "player-b", "items", "not-yours"), {
      fromUid: "gm",
      fromName: "GM",
      kind: "meso",
      amount: 100,
      claimed: false,
      createdAt: now()
    });
  });

  const playerDb = env.authenticatedContext("player-a", {
    email: "player@example.com",
    email_verified: true
  }).firestore();
  const giftRef = doc(playerDb, "gifts", "player-a", "items", "claim-me");

  await assertSucceeds(updateDoc(giftRef, {
    claimed: true,
    claimedAt: now()
  }));
  await assertFails(updateDoc(giftRef, {
    amount: 999999,
    claimed: true,
    claimedAt: now()
  }));
  await assertFails(updateDoc(doc(playerDb, "gifts", "player-b", "items", "not-yours"), {
    claimed: true,
    claimedAt: now()
  }));
});
