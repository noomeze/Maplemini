// town.js — แยก logic เมืองเฮเนซิสออกจาก index.html
import {
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const TOWN_MAP_ID = "henesys_plaza";
export const TOWN_PRESENCE_COL = "townPresence";
const TOWN_TTL_MS = 90 * 1000;
const TOWN_DELTA_X = 14;
const TOWN_MIN_SYNC_MS = 2200;
const TOWN_HEARTBEAT_MS = 25000;

export function createTownModule(ctx) {
  let townPeers = [];
  let townUnsub = null;
  let townHeartbeatTimer = null;
  let townSyncTimer = 0;
  let lastTownSyncAt = 0;
  let lastSyncedTown = { x: -9999, y: -9999, face: 0, anim: "" };

  const toMillis = (ts) => {
    if (!ts) return 0;
    if (typeof ts === "number") return ts;
    if (typeof ts?.toMillis === "function") return ts.toMillis();
    if (ts?.seconds) return ts.seconds * 1000;
    return 0;
  };

  function isInTown() {
    return Boolean(ctx.getCurrentMap()?.isTown);
  }

  async function syncPresence(force = false) {
    const user = ctx.getUser();
    if (!user || !isInTown() || document.hidden) return;

    const state = ctx.getState();
    const keys = ctx.getKeys();
    const now = Date.now();
    const x = Math.round(state.x);
    const y = Math.round(state.y);
    const face = state.face === -1 ? -1 : 1;
    const anim = state.atkAnim > 0 ? "atk" : (keys.left || keys.right ? "run" : "idle");

    const movedEnough = Math.abs(x - lastSyncedTown.x) >= TOWN_DELTA_X;
    const stateChanged = face !== lastSyncedTown.face || anim !== lastSyncedTown.anim;
    const heartbeatDue = (now - lastTownSyncAt) >= TOWN_HEARTBEAT_MS;

    if (!force && !movedEnough && !stateChanged && !heartbeatDue) return;
    if (!force && (now - lastTownSyncAt) < TOWN_MIN_SYNC_MS) return;

    lastTownSyncAt = now;
    lastSyncedTown = { x, y, face, anim };

    try {
      await setDoc(doc(ctx.db, TOWN_PRESENCE_COL, user.uid), {
        uid: user.uid,
        name: ctx.getDisplayName(),
        level: Math.min(ctx.maxLevel || 500, Number(state.level) || 1),
        classId: ctx.getClassId(),
        element: ctx.getElementId(),
        titleId: state.titleId || "starter",
        x,
        y,
        face,
        anim,
        online: true,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (_) {}
  }

  async function clearPresence() {
    const user = ctx.getUser();
    if (!user) return;
    try {
      await deleteDoc(doc(ctx.db, TOWN_PRESENCE_COL, user.uid));
    } catch (_) {}
  }

  function attachListener() {
    if (townUnsub) { townUnsub(); townUnsub = null; }
    const user = ctx.getUser();
    if (!user || !isInTown() || document.hidden) {
      townPeers = [];
      ctx.onPeersChange?.(0);
      return;
    }

    const q = query(collection(ctx.db, TOWN_PRESENCE_COL), limit(25));
    townUnsub = onSnapshot(q, (snap) => {
      const now = Date.now();
      const prevMap = new Map(townPeers.map((p) => [p.uid, p]));
      const nextList = [];
      const fallbackY = ctx.groundY() - 66;

      snap.forEach((d) => {
        if (d.id === user.uid) return;
        const x = d.data() || {};
        const seen = toMillis(x.updatedAt);
        if (x.online === false || (seen > 0 && (now - seen) > TOWN_TTL_MS)) return;

        const targetX = Number.isFinite(Number(x.x)) ? Number(x.x) : 320;
        const targetY = Number.isFinite(Number(x.y)) ? Number(x.y) : fallbackY;
        const prev = prevMap.get(d.id);

        nextList.push({
          uid: d.id,
          name: x.name || `Guest-${d.id.slice(0, 5)}`,
          level: Number(x.level) || 1,
          classId: x.classId || "warrior",
          element: x.element || "fire",
          titleId: x.titleId || "starter",
          face: Number(x.face) === -1 ? -1 : 1,
          anim: x.anim || "idle",
          targetX,
          targetY,
          renderX: prev ? prev.renderX : targetX,
          renderY: prev ? prev.renderY : targetY
        });
      });

      townPeers = nextList;
      ctx.onPeersChange?.(townPeers.length + 1);
    }, () => {});
  }

  function start() {
    stop(false);
    if (!isInTown()) return;
    lastSyncedTown = { x: -9999, y: -9999, face: 0, anim: "" };
    syncPresence(true);
    attachListener();
    townHeartbeatTimer = setInterval(() => {
      if (!document.hidden && isInTown()) syncPresence(true);
    }, TOWN_HEARTBEAT_MS);
  }

  function stop(removeDoc = true) {
    if (townUnsub) { townUnsub(); townUnsub = null; }
    if (townHeartbeatTimer) { clearInterval(townHeartbeatTimer); townHeartbeatTimer = null; }
    townPeers = [];
    ctx.onPeersChange?.(0);
    if (removeDoc) clearPresence();
  }

  function update(dt) {
    if (!isInTown()) return;
    const lerp = Math.min(1, dt * 11);
    for (const p of townPeers) {
      p.renderX += (p.targetX - p.renderX) * lerp;
      p.renderY += (p.targetY - p.renderY) * lerp;
    }
    const keys = ctx.getKeys();
    const state = ctx.getState();
    townSyncTimer += dt;
    if ((keys.left || keys.right || state.atkAnim > 0) && townSyncTimer >= 0.35) {
      townSyncTimer = 0;
      syncPresence(false);
    }
  }

  function drawDecor(gY, cam) {
    if (!isInTown()) return;
    const c = ctx.ctx;
    for (let i = 0; i < 6; i++) {
      const lx = i * 260 + 90 - cam * 0.92;
      c.fillStyle = "rgba(30,41,59,0.75)";
      c.fillRect(lx - 3, gY - 88, 6, 88);
      c.fillStyle = "#fde047";
      c.beginPath();
      c.arc(lx, gY - 92, 7, 0, Math.PI * 2);
      c.fill();
    }
  }

  function drawPeers(cam) {
    if (!isInTown() || !townPeers.length) return;
    const c = ctx.ctx;
    const gY = ctx.groundY();
    for (const p of townPeers) {
      const px = p.renderX - cam;
      const py = gY - 66;
      const cls = ctx.classes[p.classId] || ctx.classes.warrior;
      const el = ctx.elements[p.element] || ctx.elements.fire;

      c.save();
      c.fillStyle = "#0005";
      c.beginPath();
      c.ellipse(px + 20, py + 65, 18, 5, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = el.cape || "#38bdf8";
      c.fillRect(px + 9, py + 27, 22, 22);

      c.fillStyle = "#fde68a";
      c.beginPath();
      c.arc(px + 20, py + 15, 12, 0, Math.PI * 2);
      c.fill();

      c.font = "700 12px Kanit";
      c.textAlign = "center";
      c.fillStyle = "#fef08a";
      c.fillText(`${cls.icon} ${p.name} (LV.${p.level})`, px + 20, py - 10);
      c.restore();
    }
  }

  function onVisibilityChange() {
    if (document.hidden) stop(false);
    else if (ctx.getUser() && isInTown()) {
      attachListener();
      syncPresence(true);
    }
  }

  function warpToTown(silent = false) {
    if (!ctx.getUser()) {
      ctx.toast?.("กรุณาเข้าสู่ระบบก่อนวาปไปเมือง");
      return;
    }
    ctx.onBeforeWarp?.();
    ctx.applyMap(TOWN_MAP_ID, true);
    ctx.save?.();
    if (!silent) ctx.toast?.("วาปเข้าเมืองเฮเนซิสแล้ว (Safe Zone)");
  }

  return {
    start,
    stop,
    update,
    drawDecor,
    drawPeers,
    syncPresence,
    clearPresence,
    attachListener,
    onVisibilityChange,
    warpToTown
  };
}
