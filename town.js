// town.js — เมืองเฮเนซิสขนาดใหญ่ 4 ชั้น (Safe Zone + ผู้เล่นเรียลไทม์ + จุดโต้ตอบ)
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const TOWN_MAP_ID = "henesys_plaza";
export const TOWN_WIDTH = 2800;

const ONLINE_WINDOW_MS = 105 * 1000;
const CHAR_HEIGHT = 66;
const CHAR_WIDTH = 40;

const PLATFORMS = [
  // ชั้น 2
  { id: "f2_west", tier: 2, x: 460, w: 460, offsetY: -125, color: "#0284c7", rail: "#7dd3fc" },
  { id: "f2_mid", tier: 2, x: 1220, w: 480, offsetY: -125, color: "#0d9488", rail: "#5eead4" },
  { id: "f2_east", tier: 2, x: 1960, w: 520, offsetY: -125, color: "#4f46e5", rail: "#a5b4fc" },
  // ชั้น 3
  { id: "f3_west", tier: 3, x: 760, w: 440, offsetY: -245, color: "#d97706", rail: "#fde047" },
  { id: "f3_east", tier: 3, x: 1620, w: 460, offsetY: -245, color: "#7c3aed", rail: "#ddd6fe" },
  // ชั้น 4 (ดาดฟ้าสูงสุด)
  { id: "f4_sky", tier: 4, x: 1180, w: 460, offsetY: -365, color: "#be123c", rail: "#fda4af" }
];

const LANDMARKS = [
  { id: "gate", x: 190, offsetY: 0, label: "ประตูเมือง", kind: "gate" },
  { id: "market", x: 760, offsetY: 0, label: "ย่านการค้า", kind: "stall" },
  { id: "fountain", x: 1450, offsetY: 0, label: "น้ำพุอธิษฐาน", kind: "fountain" },
  { id: "guild", x: 1940, offsetY: 0, label: "กิลด์นักผจญภัย", kind: "guild" },
  { id: "portal", x: 2420, offsetY: 0, label: "ประตูสู่ทุ่งหญ้า", kind: "portal" },
  { id: "sky_bell", x: 1410, offsetY: -365, label: "ระฆังดาดฟ้าชั้น 4", kind: "sky" }
];

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === "number") return ts;
  if (typeof ts?.toMillis === "function") return ts.toMillis();
  if (ts?.seconds) return ts.seconds * 1000;
  return 0;
}

export function createTownModule(deps) {
  const {
    db,
    ctx,
    groundY,
    classes,
    elements,
    maxLevel = 500,
    getUser,
    getCurrentMap,
    getState,
    getKeys,
    getDisplayName,
    applyMap,
    save,
    toast,
    onPeersChange,
    onBeforeWarp
  } = deps;

  let peers = [];
  let pollTimer = null;
  let active = false;
  let time = 0;
  let fountainCooldown = 0;
  let skyCooldown = 0;
  let nearbyLandmark = null;
  let currentTier = 1;
  let dropThroughTimer = 0;
  let splashParticles = [];

  function initSplashes() {
    const gY = groundY();
    splashParticles = Array.from({ length: 28 }, (_, i) => ({
      x: 1450 + (Math.random() - 0.5) * 150,
      y: gY - 28 - Math.random() * 70,
      vx: (Math.random() - 0.5) * 55,
      vy: -90 - Math.random() * 110,
      life: Math.random(),
      r: 2 + Math.random() * 2.5,
      seed: i
    }));
  }

  async function fetchPeers() {
    const user = getUser?.();
    if (!user || !active) return;
    try {
      const snap = await getDocs(
        query(
          collection(db, "users"),
          where("mapId", "==", TOWN_MAP_ID),
          orderBy("lastSeen", "desc"),
          limit(30)
        )
      );
      const now = Date.now();
      const gY = groundY();
      const list = [];
      for (const d of snap.docs) {
        if (d.id === user.uid) continue;
        const data = d.data() || {};
        const seenMs = toMillis(data.lastSeen) || toMillis(data.updatedAt);
        if (!data.online || now - seenMs > ONLINE_WINDOW_MS) continue;
        const offsetY = Number.isFinite(Number(data.townOffsetY)) ? Number(data.townOffsetY) : 0;
        list.push({
          uid: d.id,
          name: data.nickname || (data.email ? data.email.split("@")[0] : `Guest-${d.id.slice(0, 5)}`),
          level: Number(data.level) || 1,
          classId: data.classId || "warrior",
          element: data.element || "fire",
          x: Number.isFinite(Number(data.townX)) ? Number(data.townX) : 1450 + (list.length - 2) * 90,
          y: gY - CHAR_HEIGHT + Math.min(0, Math.max(-420, offsetY)),
          face: Number(data.townFace) === -1 ? -1 : 1
        });
      }
      peers = list;
      onPeersChange?.(peers.length + 1);
    } catch (_) {
      // เงียบไว้หากกฎ Firestore ยังไม่เปิด index เฉพาะ
    }
  }

  function start() {
    if (active) return;
    active = true;
    initSplashes();
    fetchPeers();
    clearInterval(pollTimer);
    pollTimer = setInterval(fetchPeers, 6000);
  }

  function stop(clearPeers = true) {
    active = false;
    clearInterval(pollTimer);
    pollTimer = null;
    if (clearPeers) peers = [];
  }

  function onVisibilityChange() {
    if (!active) return;
    if (document.hidden) {
      clearInterval(pollTimer);
      pollTimer = null;
    } else {
      fetchPeers();
      pollTimer = setInterval(fetchPeers, 6000);
    }
  }

  function warpToTown(silent = false) {
    onBeforeWarp?.();
    const st = getState?.();
    if (st) {
      st.x = 1450;
      st.y = groundY() - CHAR_HEIGHT;
      st.vy = 0;
      st.grounded = true;
    }
    currentTier = 1;
    dropThroughTimer = 0;
    applyMap?.(TOWN_MAP_ID, silent, true);
    start();
  }

  function interact() {
    if (!getCurrentMap?.()?.isTown || !nearbyLandmark) return false;
    const st = getState?.();
    if (!st) return false;

    if (nearbyLandmark.kind === "portal") {
      toast?.("กำลังเดินทางสู่ทุ่งหญ้าเฮเนซิส 1...");
      applyMap?.("henesys", false, true);
      return true;
    }

    if (nearbyLandmark.kind === "fountain") {
      if (fountainCooldown > 0) {
        toast?.(`น้ำพุกำลังรวมพลังอีก ${Math.ceil(fountainCooldown)} วิ`);
        return true;
      }
      fountainCooldown = 18;
      st.hp = st.maxHp;
      st.mp = st.maxMp;
      const bonus = Math.max(25, Math.round(st.level * 12));
      st.mesos += bonus;
      toast?.(`💧 ฟื้นฟู HP/MP เต็ม + รับเหรียญน้ำพุ ${bonus.toLocaleString()} Meso`);
      save?.(true);
      return true;
    }

    if (nearbyLandmark.kind === "sky") {
      if (skyCooldown > 0) {
        toast?.(`ระฆังดาดฟ้าจะดังอีกครั้งใน ${Math.ceil(skyCooldown)} วิ`);
        return true;
      }
      skyCooldown = 30;
      const bonus = Math.max(120, Math.round(st.level * 45));
      st.mesos += bonus;
      st.mp = st.maxMp;
      toast?.(`🔔 ระฆังชั้น 4! รับโบนัส ${bonus.toLocaleString()} Meso + MP เต็ม`);
      save?.(true);
      return true;
    }

    if (nearbyLandmark.kind === "guild") {
      toast?.(`🏛️ กิลด์เฮเนซิส: ${getDisplayName?.()} • LV.${Math.min(maxLevel, st.level)} • ชั้น ${currentTier}`);
      return true;
    }

    toast?.(`📌 ${nearbyLandmark.label} — เมืองเฮเนซิสปลอดภัย 100%`);
    return true;
  }

  function update(dt) {
    if (!getCurrentMap?.()?.isTown) return;
    time += dt;
    fountainCooldown = Math.max(0, fountainCooldown - dt);
    skyCooldown = Math.max(0, skyCooldown - dt);
    dropThroughTimer = Math.max(0, dropThroughTimer - dt);

    const gY = groundY();
    const st = getState?.();
    const keys = getKeys?.();
    if (st) {
      if (keys?.down && st.grounded && currentTier > 1) {
        dropThroughTimer = 0.24;
        st.grounded = false;
        st.vy = Math.max(st.vy, 160);
        st.y += 6;
      }

      const footY = st.y + CHAR_HEIGHT;
      const prevFootY = footY - st.vy * dt;
      const centerX = st.x + CHAR_WIDTH / 2;

      let landedY = gY;
      let landedTier = 1;

      if (st.vy >= 0 && dropThroughTimer <= 0) {
        for (const p of PLATFORMS) {
          const surfY = gY + p.offsetY;
          const withinX = centerX >= p.x && centerX <= p.x + p.w;
          if (withinX && prevFootY <= surfY + 14 && footY >= surfY - 2) {
            if (surfY < landedY) {
              landedY = surfY;
              landedTier = p.tier;
            }
          }
        }
      }

      if (footY >= landedY) {
        st.y = landedY - CHAR_HEIGHT;
        st.vy = 0;
        st.grounded = true;
        currentTier = landedTier;
      } else {
        st.grounded = false;
      }

      st.x = Math.max(60, Math.min(TOWN_WIDTH - 60, st.x));
      st.hp = Math.min(st.maxHp, st.hp + dt * (st.maxHp * 0.08));
      st.mp = Math.min(st.maxMp, st.mp + dt * (st.maxMp * 0.14));

      const playerFloorOffset = Math.round(st.y + CHAR_HEIGHT - gY);
      nearbyLandmark =
        LANDMARKS.find(
          (lm) => Math.abs(st.x - lm.x) < 96 && Math.abs(playerFloorOffset - lm.offsetY) < 56
        ) || null;
    }

    for (const sp of splashParticles) {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 340 * dt;
      if (sp.y > gY - 8) {
        sp.x = 1450 + (Math.random() - 0.5) * 46;
        sp.y = gY - 58;
        sp.vx = (Math.random() - 0.5) * 78;
        sp.vy = -125 - Math.random() * 95;
      }
    }
  }

  function drawBuilding(x, y, w, h, roofColor, wallColor, title) {
    ctx.save();
    ctx.fillStyle = "rgba(2,6,23,.28)";
    ctx.fillRect(x + 8, y + 10, w, h);
    ctx.fillStyle = wallColor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 6);
    ctx.lineTo(x + w / 2, y - 46);
    ctx.lineTo(x + w + 14, y + 6);
    ctx.closePath();
    ctx.fill();
    const glow = 0.75 + 0.25 * Math.sin(time * 2.2 + x);
    ctx.fillStyle = `rgba(254,240,138,${glow})`;
    for (let wx = x + 22; wx < x + w - 34; wx += 56) {
      ctx.beginPath();
      ctx.roundRect(wx, y + 28, 28, 34, 5);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(15,23,42,.92)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 74, y - 14, 148, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = "700 12px Kanit";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + w / 2, y - 1);
    ctx.restore();
  }

  function drawPlatforms(gY, cam) {
    for (const p of PLATFORMS) {
      const x = p.x - cam;
      const y = gY + p.offsetY;

      ctx.save();
      ctx.fillStyle = "rgba(15,23,42,.45)";
      ctx.fillRect(x + 28, y + 12, 10, -p.offsetY - 12);
      ctx.fillRect(x + p.w - 38, y + 12, 10, -p.offsetY - 12);

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(x, y, p.w, 16, 8);
      ctx.fill();

      ctx.fillStyle = p.rail;
      ctx.fillRect(x + 6, y + 1, p.w - 12, 4);

      ctx.fillStyle = "rgba(2,6,23,.85)";
      ctx.beginPath();
      ctx.roundRect(x + 12, y - 22, 62, 18, 6);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11px Kanit";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`ชั้น ${p.tier}`, x + 43, y - 13);
      ctx.restore();
    }

    const bx = 1410 - cam;
    const by = gY - 365 - 66;
    const swing = Math.sin(time * (skyCooldown > 0 ? 1.5 : 3.2)) * 0.14;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(swing);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(0, 12, 18, Math.PI, 0);
    ctx.lineTo(24, 34);
    ctx.lineTo(-24, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDecor(gY, cam) {
    if (!getCurrentMap?.()?.isTown) return;
    ctx.save();

    ctx.fillStyle = "#475569";
    ctx.fillRect(-cam, gY - 2, TOWN_WIDTH, 18);
    ctx.fillStyle = "#94a3b8";
    for (let sx = 0; sx < TOWN_WIDTH; sx += 44) {
      ctx.fillRect(sx - cam + 4, gY + 3, 30, 5);
    }

    drawBuilding(110 - cam, gY - 148, 190, 148, "#be123c", "#fef3c7", "🏰 ประตูเฮเนซิส");
    drawBuilding(560 - cam, gY - 136, 175, 136, "#d97706", "#fffbeb", "🛒 ร้านยา & ของ");
    drawBuilding(810 - cam, gY - 122, 165, 122, "#0284c7", "#f0f9ff", "🔨 โรงตีบวก");
    drawBuilding(1840 - cam, gY - 162, 220, 162, "#4f46e5", "#eef2ff", "🏛️ กิลด์นักผจญภัย");
    drawBuilding(2320 - cam, gY - 154, 190, 154, "#059669", "#ecfdf5", "🌀 ประตูมิติฟาร์ม");

    drawPlatforms(gY, cam);

    for (let lx = 360; lx < TOWN_WIDTH - 140; lx += 280) {
      const x = lx - cam;
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - 3, gY - 82, 6, 82);
      const pulse = 0.25 + 0.12 * Math.sin(time * 3 + lx);
      const grad = ctx.createRadialGradient(x, gY - 86, 2, x, gY - 86, 48);
      grad.addColorStop(0, `rgba(253,224,71,${pulse + 0.45})`);
      grad.addColorStop(1, "rgba(253,224,71,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, gY - 86, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    const fx = 1450 - cam;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.ellipse(fx, gY + 4, 92, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(fx, gY + 1, 78, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const sp of splashParticles) {
      ctx.fillStyle = "rgba(186,230,253,0.9)";
      ctx.beginPath();
      ctx.arc(sp.x - cam, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (nearbyLandmark) {
      const lx = nearbyLandmark.x - cam;
      const ly = gY + nearbyLandmark.offsetY - 118 + Math.sin(time * 5) * 4;
      const text =
        nearbyLandmark.kind === "portal"
          ? "กด E / แตะเพื่อไปฟาร์ม"
          : nearbyLandmark.kind === "fountain"
            ? fountainCooldown > 0
              ? `รอ ${Math.ceil(fountainCooldown)}s`
              : "กด E ฟื้น HP/MP + Meso"
            : nearbyLandmark.kind === "sky"
              ? skyCooldown > 0
                ? `ระฆังรอ ${Math.ceil(skyCooldown)}s`
                : "กด E ตีระฆังชั้น 4 (+Meso)"
              : `📌 ${nearbyLandmark.label}`;
      ctx.font = "700 12px Kanit";
      const w = ctx.measureText(text).width + 24;
      ctx.fillStyle = "rgba(2,6,23,.92)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(lx - w / 2, ly - 14, w, 28, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, lx, ly);
    }

    ctx.restore();
  }

  function drawPeers(cam) {
    if (!getCurrentMap?.()?.isTown || !peers.length) return;
    const gY = groundY();
    for (const p of peers) {
      const x = p.x - cam;
      const y = Number.isFinite(p.y) ? p.y : gY - CHAR_HEIGHT;
      const cls = classes?.[p.classId] || { icon: "⚔️" };
      const el = elements?.[p.element] || { cape: "#0284c7" };

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 65, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = el.cape || "#0284c7";
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 27, 24, 22, 7);
      ctx.fill();

      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(x + 20, y + 15, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "700 11px Kanit";
      ctx.textAlign = "center";
      const tag = `${cls.icon} ${p.name} • LV.${p.level}`;
      const w = ctx.measureText(tag).width + 14;
      ctx.fillStyle = "rgba(15,23,42,.88)";
      ctx.beginPath();
      ctx.roundRect(x + 20 - w / 2, y - 24, w, 18, 6);
      ctx.fill();
      ctx.fillStyle = "#67e8f9";
      ctx.fillText(tag, x + 20, y - 15);
      ctx.restore();
    }
  }

  return {
    start,
    stop,
    onVisibilityChange,
    warpToTown,
    interact,
    update,
    drawDecor,
    drawPeers,
    getPeerCount: () => peers.length,
    getCurrentTier: () => currentTier
  };
}
