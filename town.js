// town.js — เมืองเฮเนซิสขนาดใหญ่ 4 ชั้น (Safe Zone + ผู้เล่นเรียลไทม์ + จุดโต้ตอบ)

import { TOWN_MAP_ID } from "./config.js";

import {

  collection,

  getDocs,

  limit,

  query,

  where

} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";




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



function roundRectPath(ctx, x, y, w, h, r) {

  if (typeof ctx.roundRect === "function") {

    ctx.roundRect(x, y, w, h, r);

    return;

  }

  const rad = Array.isArray(r) ? r[0] || 0 : r || 0;

  const radius = Math.min(rad, w / 2, h / 2);

  ctx.moveTo(x + radius, y);

  ctx.arcTo(x + w, y, x + w, y + h, radius);

  ctx.arcTo(x + w, y + h, x, y + h, radius);

  ctx.arcTo(x, y + h, x, y, radius);

  ctx.arcTo(x, y, x + w, y, radius);

  ctx.closePath();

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

  let fetchingPeers = false;

  let time = 0;

  let fountainCooldown = 0;

  let skyCooldown = 0;

  let nearbyLandmark = null;

  let currentTier = 1;

  let dropThroughTimer = 0;

  let splashParticles = [];



  function safeGroundY() {

    const val = Number(groundY?.());

    return Number.isFinite(val) && val > 80

      ? val

      : Math.max(260, (typeof innerHeight === "number" ? innerHeight : 600) - 110);

  }



  function initSplashes() {

    const gY = safeGroundY();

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

    if (!user || !active || !db || fetchingPeers) return;

    fetchingPeers = true;

    try {

      const snap = await getDocs(

        query(

          collection(db, "users"),

          where("mapId", "==", TOWN_MAP_ID),

          limit(30)

        )

      );

      if (!active) return;

      const now = Date.now();

      const gY = safeGroundY();

      const list = [];

      for (const d of snap.docs) {

        if (d.id === user.uid) continue;

        const data = d.data() || {};

        const seenMs = toMillis(data.lastSeen) || toMillis(data.updatedAt);

        if (!data.online || (seenMs > 0 && now - seenMs > ONLINE_WINDOW_MS)) continue;

        const offsetY = Number.isFinite(Number(data.townOffsetY)) ? Number(data.townOffsetY) : 0;

        list.push({

          uid: d.id,

          name: data.nickname || (data.email ? data.email.split("@")[0] : `Guest-${d.id.slice(0, 5)}`),

          level: Number(data.level) || 1,

          classId: data.classId || "warrior",

          element: data.element || "fire",

          x: Number.isFinite(Number(data.townX)) ? Number(data.townX) : 1450 + (list.length - 2) * 90,

          y: gY - CHAR_HEIGHT + Math.min(0, Math.max(-420, offsetY)),

          face: Number(data.townFace) === -1 ? -1 : 1,

          seenMs

        });

      }

      list.sort((a, b) => b.seenMs - a.seenMs);

      peers = list.slice(0, 20);

      onPeersChange?.(peers.length + 1);

    } catch (_) {

      // เงียบไว้หากกฎ Firestore ปฏิเสธการอ่านรายชื่อเพื่อน

    } finally {

      fetchingPeers = false;

    }

  }



  function start() {

    if (active) return;

    active = true;

    initSplashes();

    fetchPeers();

    clearInterval(pollTimer);

    pollTimer = setInterval(fetchPeers, 7000);

  }



  function stop(clearPeers = true) {

    active = false;

    fetchingPeers = false;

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

      pollTimer = setInterval(fetchPeers, 7000);

    }

  }



  function warpToTown(silent = false) {

    try {

      onBeforeWarp?.();

      const gY = safeGroundY();

      const st = getState?.();

      if (st) {

        st.x = 1450;

        st.y = gY - CHAR_HEIGHT;

        st.vy = 0;

        st.grounded = true;

      }

      currentTier = 1;

      dropThroughTimer = 0;

      initSplashes();

      applyMap?.(TOWN_MAP_ID, silent, true);

      start();

    } catch (err) {

      console.warn("warpToTown error:", err);

    }

  }



  function interact() {

    if (!getCurrentMap?.()?.isTown || !nearbyLandmark) return false;

    const st = getState?.();

    if (!st) return false;



    if (nearbyLandmark.kind === "portal") {

      toast?.("กำลังเดินทางสู่ทุ่งหญ้าเฮเนซิส 1...");

      stop(true);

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

    if (!getCurrentMap?.()?.isTown || !Number.isFinite(dt) || dt <= 0) return;

    const safeDt = Math.min(dt, 0.05);

    time += safeDt;

    fountainCooldown = Math.max(0, fountainCooldown - safeDt);

    skyCooldown = Math.max(0, skyCooldown - safeDt);

    dropThroughTimer = Math.max(0, dropThroughTimer - safeDt);



    const gY = safeGroundY();

    const st = getState?.();

    const keys = getKeys?.();

    if (st) {

      if (!Number.isFinite(st.x)) st.x = 1450;

      if (!Number.isFinite(st.y)) st.y = gY - CHAR_HEIGHT;

      if (!Number.isFinite(st.vy)) st.vy = 0;



      if (keys?.down && st.grounded && currentTier > 1) {

        dropThroughTimer = 0.24;

        st.grounded = false;

        st.vy = Math.max(st.vy, 160);

        st.y += 6;

      }



      const footY = st.y + CHAR_HEIGHT;

      const prevFootY = footY - st.vy * safeDt;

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

      st.hp = Math.min(st.maxHp, st.hp + safeDt * (st.maxHp * 0.08));

      st.mp = Math.min(st.maxMp, st.mp + safeDt * (st.maxMp * 0.14));



      const playerFloorOffset = Math.round(st.y + CHAR_HEIGHT - gY);

      nearbyLandmark =

        LANDMARKS.find(

          (lm) => Math.abs(st.x - lm.x) < 96 && Math.abs(playerFloorOffset - lm.offsetY) < 56

        ) || null;

    }



    for (const sp of splashParticles) {

      sp.x += sp.vx * safeDt;

      sp.y += sp.vy * safeDt;

      sp.vy += 340 * safeDt;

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
    const glow = 0.72 + 0.22 * Math.sin(time * 2.2 + x);
    ctx.fillStyle = "rgba(2,6,23,.42)";
    ctx.fillRect(x + 10, y + 12, w, h);
    ctx.fillStyle = "#334155";
    ctx.fillRect(x - 7, y + h - 13, w + 14, 15);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(x - 4, y + h - 13, w + 8, 3);

    ctx.fillStyle = wallColor;
    ctx.beginPath();
    roundRectPath(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(180,134,55,.9)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 19);
    ctx.fillStyle = "rgba(30,41,59,.12)";
    ctx.fillRect(x + 9, y + 9, w - 18, 9);

    ctx.fillStyle = "#172554";
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 8);
    ctx.lineTo(x + w / 2, y - 54);
    ctx.lineTo(x + w + 18, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 5);
    ctx.lineTo(x + w / 2, y - 45);
    ctx.lineTo(x + w + 12, y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fcd879";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 5);
    ctx.lineTo(x + w / 2, y - 45);
    ctx.lineTo(x + w + 12, y + 5);
    ctx.stroke();
    ctx.fillStyle = "#f8d477";
    ctx.fillRect(x - 9, y + 5, w + 18, 5);

    for (let wx = x + 22; wx < x + w - 34; wx += 56) {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      roundRectPath(ctx, wx - 3, y + 23, 34, 43, 8);
      ctx.fill();
      ctx.fillStyle = `rgba(253,224,71,${glow})`;
      ctx.beginPath();
      roundRectPath(ctx, wx, y + 26, 28, 37, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(125,211,252,.55)";
      ctx.fillRect(wx + 12, y + 28, 3, 33);
      ctx.fillRect(wx + 2, y + 43, 24, 3);
    }

    const doorX = x + w / 2 - 19;
    ctx.fillStyle = "#172554";
    ctx.beginPath();
    roundRectPath(ctx, doorX - 5, y + h - 70, 48, 70, 12);
    ctx.fill();
    ctx.fillStyle = "#7c4a24";
    ctx.beginPath();
    roundRectPath(ctx, doorX, y + h - 65, 38, 65, 10);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(doorX + 29, y + h - 33, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(doorX - 12, y + h - 5, 62, 5);
    for (const cx of [x + 13, x + w - 19]) {
      ctx.fillStyle = "#d6c49a";
      ctx.fillRect(cx, y + 18, 7, h - 36);
      ctx.fillStyle = "#f8d477";
      ctx.fillRect(cx - 3, y + 15, 13, 5);
      ctx.fillRect(cx - 3, y + h - 22, 13, 5);
    }

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y - 45);
    ctx.lineTo(x + w / 2, y - 77);
    ctx.stroke();
    ctx.fillStyle = "#7c3aed";
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y - 76);
    ctx.lineTo(x + w / 2 + 25, y - 68);
    ctx.lineTo(x + w / 2, y - 59);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fcd879";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "rgba(15,23,42,.94)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, x + w / 2 - 74, y - 14, 148, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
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

      roundRectPath(ctx, x, y, p.w, 16, 8);

      ctx.fill();



      ctx.fillStyle = p.rail;

      ctx.fillRect(x + 6, y + 1, p.w - 12, 4);



      ctx.fillStyle = "rgba(2,6,23,.85)";

      ctx.beginPath();

      roundRectPath(ctx, x + 12, y - 22, 62, 18, 6);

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



  function drawFountainBeam(fx, baseY) {

    const isCd = fountainCooldown > 0;

    const beamPulse = 0.86 + 0.14 * Math.sin(time * 4.2);

    const beamTop = Math.max(-220, baseY - 560);

    const beamHeight = Math.max(120, baseY - beamTop);



    const outerRgb = isCd ? "148,163,184" : "56,189,248";

    const midRgb = isCd ? "203,213,225" : "125,211,252";

    const ringRgb = isCd ? "226,232,240" : "224,242,254";



    // แสงเรืองบนพื้นรอบบ่อน้ำ

    const floorGlow = ctx.createRadialGradient(fx, baseY + 2, 14, fx, baseY + 2, 165 * beamPulse);

    floorGlow.addColorStop(0, `rgba(${midRgb},${isCd ? 0.25 : 0.48})`);

    floorGlow.addColorStop(0.55, `rgba(${outerRgb},${isCd ? 0.10 : 0.20})`);

    floorGlow.addColorStop(1, `rgba(${outerRgb},0)`);

    ctx.fillStyle = floorGlow;

    ctx.beginPath();

    ctx.ellipse(fx, baseY + 2, 165 * beamPulse, 36 * beamPulse, 0, 0, Math.PI * 2);

    ctx.fill();



    // เสาแสงหลักพุ่งขึ้นฟ้า

    const outerBeam = ctx.createLinearGradient(fx, baseY, fx, beamTop);

    outerBeam.addColorStop(0, `rgba(${outerRgb},${(isCd ? 0.34 : 0.58) * beamPulse})`);

    outerBeam.addColorStop(0.35, `rgba(${midRgb},${(isCd ? 0.18 : 0.32) * beamPulse})`);

    outerBeam.addColorStop(0.78, `rgba(${ringRgb},${(isCd ? 0.06 : 0.11) * beamPulse})`);

    outerBeam.addColorStop(1, `rgba(${ringRgb},0)`);

    ctx.fillStyle = outerBeam;

    ctx.beginPath();

    ctx.moveTo(fx - 74, baseY + 2);

    ctx.lineTo(fx - 124 * beamPulse, beamTop);

    ctx.lineTo(fx + 124 * beamPulse, beamTop);

    ctx.lineTo(fx + 74, baseY + 2);

    ctx.closePath();

    ctx.fill();



    // แกนลำแสงตรงกลาง

    const coreBeam = ctx.createLinearGradient(fx, baseY, fx, beamTop + 60);

    coreBeam.addColorStop(0, isCd ? "rgba(241,245,249,0.75)" : "rgba(255,255,255,0.96)");

    coreBeam.addColorStop(0.28, `rgba(${midRgb},${(isCd ? 0.42 : 0.74) * beamPulse})`);

    coreBeam.addColorStop(1, `rgba(${outerRgb},0)`);

    ctx.fillStyle = coreBeam;

    ctx.beginPath();

    ctx.moveTo(fx - 26, baseY);

    ctx.lineTo(fx - 44, beamTop + 60);

    ctx.lineTo(fx + 44, beamTop + 60);

    ctx.lineTo(fx + 26, baseY);

    ctx.closePath();

    ctx.fill();



    // วงแหวนลำแสงพุ่งขึ้นเป็นระยะ

    for (let i = 0; i < 4; i++) {

      const phase = (time * 0.65 + i * 0.25) % 1;

      const ry = baseY - phase * Math.min(340, beamHeight * 0.72);

      const rx = 56 + phase * 58;

      ctx.strokeStyle = `rgba(${ringRgb},${(1 - phase) * (isCd ? 0.3 : 0.58)})`;

      ctx.lineWidth = 2.5;

      ctx.beginPath();

      ctx.ellipse(fx, ry, rx, 9 + phase * 6, 0, 0, Math.PI * 2);

      ctx.stroke();

    }



    // ขอบบ่อน้ำด้านล่าง

    ctx.fillStyle = "#0f172a";

    ctx.beginPath();

    ctx.ellipse(fx, baseY + 4, 96, 17, 0, 0, Math.PI * 2);

    ctx.fill();

    ctx.fillStyle = isCd ? "#64748b" : "#38bdf8";

    ctx.beginPath();

    ctx.ellipse(fx, baseY + 1, 80, 12, 0, 0, Math.PI * 2);

    ctx.fill();



    // ละอองแสงลอยตามลำแสง

    for (const sp of splashParticles) {

      const rise = (time * 130 + sp.seed * 37) % 280;

      const sx = sp.x - (1450 - fx) + Math.sin(time * 4 + sp.seed) * 14;

      const sy = baseY - 12 - rise;

      const alpha = Math.max(0, 1 - rise / 280) * (isCd ? 0.5 : 0.92);

      ctx.fillStyle = `rgba(${ringRgb},${alpha})`;

      ctx.beginPath();

      ctx.arc(sx, sy, sp.r * 1.15, 0, Math.PI * 2);

      ctx.fill();

    }

  }




  // Layered skyline and drifting motes give the town a more regal fantasy atmosphere.
  function drawFantasySkyline(gY, cam) {
    ctx.save();
    ctx.fillStyle = "rgba(30, 41, 89, .34)";
    ctx.beginPath();
    ctx.moveTo(-cam, gY - 12);
    for (let x = 0; x <= TOWN_WIDTH; x += 90) {
      ctx.lineTo(x - cam, gY - 95 - Math.sin(x * 0.006) * 34);
    }
    ctx.lineTo(TOWN_WIDTH - cam, gY);
    ctx.closePath();
    ctx.fill();

    const towers = [
      { x: 300, h: 190, w: 74 }, { x: 1010, h: 235, w: 86 },
      { x: 1740, h: 205, w: 78 }, { x: 2160, h: 250, w: 92 },
      { x: 2630, h: 180, w: 70 }
    ];
    for (const t of towers) {
      const sx = t.x - cam;
      const top = gY - t.h;
      ctx.fillStyle = "rgba(39, 47, 100, .48)";
      ctx.fillRect(sx - t.w / 2, top + 36, t.w, t.h - 36);
      ctx.beginPath();
      ctx.moveTo(sx - t.w / 2 - 10, top + 40);
      ctx.lineTo(sx, top);
      ctx.lineTo(sx + t.w / 2 + 10, top + 40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(250, 204, 21, .55)";
      for (let wy = top + 58; wy < gY - 26; wy += 42) ctx.fillRect(sx - 3, wy, 6, 13);
      ctx.fillStyle = "rgba(125, 211, 252, .5)";
      ctx.beginPath();
      ctx.arc(sx, top - 5, 5 + Math.sin(time * 2 + t.x) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 18; i++) {
      const wx = (i * 173 + time * (9 + (i % 3) * 3)) % TOWN_WIDTH;
      const wy = gY - 105 - ((i * 47) % 250) + Math.sin(time * 1.2 + i) * 8;
      const sx = wx - cam;
      if (sx < -20 || sx > (typeof innerWidth === "number" ? innerWidth : 1000) + 20) continue;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 2 + i);
      ctx.fillStyle = i % 3 === 0 ? "#fef08a" : "#bae6fd";
      ctx.beginPath();
      ctx.arc(sx, wy, i % 4 === 0 ? 2.6 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDecor(gY, cam) {

    if (!getCurrentMap?.()?.isTown || !ctx) return;

    const baseY = Number.isFinite(gY) ? gY : safeGroundY();

    ctx.save();



    drawFantasySkyline(baseY, cam);

    ctx.fillStyle = "#475569";
    ctx.fillRect(-cam, baseY - 2, TOWN_WIDTH, 18);

    // Royal plaza paving: alternating stone panels with fine gold seams.
    for (let tileX = 0; tileX < TOWN_WIDTH; tileX += 88) {
      const sx = tileX - cam;
      ctx.fillStyle = tileX % 176 === 0 ? "#64748b" : "#526176";
      ctx.fillRect(sx + 2, baseY + 18, 84, 13);
      ctx.fillStyle = "rgba(250,204,21,.48)";
      ctx.fillRect(sx + 2, baseY + 18, 84, 1.5);
      ctx.fillRect(sx + 2, baseY + 30, 84, 1);
    }

    // Decorative gold inlay along the plaza edge.
    ctx.fillStyle = "rgba(250,204,21,.72)";
    ctx.fillRect(-cam, baseY + 15, TOWN_WIDTH, 2);

    ctx.fillStyle = "#94a3b8";

    for (let sx = 0; sx < TOWN_WIDTH; sx += 44) {

      ctx.fillRect(sx - cam + 4, baseY + 3, 30, 5);

    }



    drawBuilding(110 - cam, baseY - 148, 190, 148, "#be123c", "#fef3c7", "🏰 ประตูเฮเนซิส");

    drawBuilding(560 - cam, baseY - 136, 175, 136, "#d97706", "#fffbeb", "🛒 ร้านยา & ของ");

    drawBuilding(810 - cam, baseY - 122, 165, 122, "#0284c7", "#f0f9ff", "🔨 โรงตีบวก");

    drawBuilding(1840 - cam, baseY - 162, 220, 162, "#4f46e5", "#eef2ff", "🏛️ กิลด์นักผจญภัย");

    drawBuilding(2320 - cam, baseY - 154, 190, 154, "#059669", "#ecfdf5", "🌀 ประตูมิติฟาร์ม");



    drawPlatforms(baseY, cam);



    for (let lx = 360; lx < TOWN_WIDTH - 140; lx += 280) {

      const x = lx - cam;

      ctx.fillStyle = "#1e293b";

      ctx.fillRect(x - 3, baseY - 82, 6, 82);

      const pulse = 0.25 + 0.12 * Math.sin(time * 3 + lx);

      const grad = ctx.createRadialGradient(x, baseY - 86, 2, x, baseY - 86, 48);

      grad.addColorStop(0, `rgba(253,224,71,${pulse + 0.45})`);

      grad.addColorStop(1, "rgba(253,224,71,0)");

      ctx.fillStyle = grad;

      ctx.beginPath();

      ctx.arc(x, baseY - 86, 48, 0, Math.PI * 2);

      ctx.fill();

    }



    drawFountainBeam(1450 - cam, baseY);



    if (nearbyLandmark) {

      const lx = nearbyLandmark.x - cam;

      const ly = baseY + nearbyLandmark.offsetY - 118 + Math.sin(time * 5) * 4;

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

      roundRectPath(ctx, lx - w / 2, ly - 14, w, 28, 999);

      ctx.fill();

      ctx.stroke();

      ctx.fillStyle = "#e0f2fe";

      ctx.textAlign = "center";

      ctx.textBaseline = "middle";

      ctx.fillText(text, lx, ly);

    }



    ctx.restore();

  }



  // Compatibility helpers used by the original game's main.js.
  // The town renderer in this file draws the complete town scene in one pass.
  function drawBackgroundProps(cam) {
    drawDecor(safeGroundY(), Number.isFinite(cam) ? cam : 0);
  }

  // Low foreground details add depth without obscuring the player.
  function drawForegroundProps(cam = 0) {
    if (!getCurrentMap?.()?.isTown || !ctx) return;
    const gY = safeGroundY();
    const cameraX = Number.isFinite(cam) ? cam : 0;
    ctx.save();

    for (let x = 245; x < TOWN_WIDTH - 80; x += 215) {
      const sx = x - cameraX;
      if (sx < -50 || sx > (typeof innerWidth === "number" ? innerWidth : 1000) + 50) continue;
      ctx.fillStyle = "rgba(15, 23, 42, .34)";
      ctx.beginPath();
      ctx.ellipse(sx, gY - 1, 39, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.fillRect(sx - 36, gY - 5, 72, 5);
      for (let i = 0; i < 5; i++) {
        const fx = sx - 27 + i * 13;
        const sway = Math.sin(time * 1.8 + x + i) * 1.5;
        ctx.strokeStyle = "#166534";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx, gY - 5);
        ctx.lineTo(fx + sway, gY - 15);
        ctx.stroke();
        ctx.fillStyle = i % 2 ? "#f9a8d4" : "#fde68a";
        ctx.beginPath();
        ctx.arc(fx + sway, gY - 17, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff7ed";
        ctx.beginPath();
        ctx.arc(fx + sway, gY - 17, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const x of [1260, 1640]) {
      const sx = x - cameraX;
      if (sx < -40 || sx > (typeof innerWidth === "number" ? innerWidth : 1000) + 40) continue;
      ctx.globalAlpha = 0.72 + Math.sin(time * 2.5 + x) * 0.12;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(sx - 15, gY - 8, 30, 8);
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.moveTo(sx, gY - 58);
      ctx.lineTo(sx + 12, gY - 31);
      ctx.lineTo(sx, gY - 8);
      ctx.lineTo(sx - 12, gY - 31);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function setSpawnOffsetY(offsetY = 0) {
    const st = getState?.();
    if (!st) return;

    const value = Number(offsetY);
    const safeOffset = Number.isFinite(value)
      ? Math.max(-420, Math.min(0, value))
      : 0;

    st.y = safeGroundY() - CHAR_HEIGHT + safeOffset;
    st.vy = 0;
    st.grounded = true;

    if (safeOffset > -62.5) {
      currentTier = 1;
    } else {
      let closest = PLATFORMS[0];
      for (const platform of PLATFORMS) {
        if (Math.abs(platform.offsetY - safeOffset) < Math.abs(closest.offsetY - safeOffset)) {
          closest = platform;
        }
      }
      currentTier = closest.tier;
    }
  }

  function drawPeers(cam) {

    if (!getCurrentMap?.()?.isTown || !peers.length || !ctx) return;

    const gY = safeGroundY();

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

      roundRectPath(ctx, x + 8, y + 27, 24, 22, 7);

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

      roundRectPath(ctx, x + 20 - w / 2, y - 24, w, 18, 6);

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

    drawBackgroundProps,

    drawForegroundProps,

    setSpawnOffsetY,

    drawPeers,

    getPeerCount: () => peers.length,

    getCurrentTier: () => currentTier

  };

}