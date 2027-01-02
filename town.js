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

  { id: "f2_west", tier: 2, x: 460, w: 460, offsetY: -125, color: "#123b65", rail: "#35e7ff" },

  { id: "f2_mid", tier: 2, x: 1220, w: 480, offsetY: -125, color: "#173b59", rail: "#ff4fd8" },

  { id: "f2_east", tier: 2, x: 1960, w: 520, offsetY: -125, color: "#26336a", rail: "#a78bfa" },

  // ชั้น 3

  { id: "f3_west", tier: 3, x: 760, w: 440, offsetY: -245, color: "#49305f", rail: "#ffb84d" },

  { id: "f3_east", tier: 3, x: 1620, w: 460, offsetY: -245, color: "#173b59", rail: "#35e7ff" },

  // ชั้น 4 (ดาดฟ้าสูงสุด)

  { id: "f4_sky", tier: 4, x: 1180, w: 460, offsetY: -365, color: "#512653", rail: "#ff4fd8" }

];



const LANDMARKS = [

  { id: "gate", x: 190, offsetY: 0, label: "ทางออกสู่ทุ่งหญ้า", kind: "gate" },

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
  let cyberBackgroundImage = null;
  let cyberBackgroundRequested = false;
  let cyberBackgroundRetryAt = 0;

  function drawCyberBackground(baseY, cam) {
    // Load the optional artwork lazily. If the asset is temporarily unavailable,
    // retry after a short delay; the procedural skyline remains as a fallback.
    if (
      !cyberBackgroundRequested &&
      typeof Image !== "undefined" &&
      Date.now() >= cyberBackgroundRetryAt
    ) {
      cyberBackgroundRequested = true;
      const image = new Image();
      cyberBackgroundImage = image;
      image.onload = () => {
        if (cyberBackgroundImage === image) cyberBackgroundImage = image;
      };
      image.onerror = () => {
        if (cyberBackgroundImage === image) {
          cyberBackgroundImage = null;
          cyberBackgroundRequested = false;
          cyberBackgroundRetryAt = Date.now() + 5000;
        }
      };
      image.src = "./assets/henesys-cyberpunk-bg.svg";
    }
    if (!cyberBackgroundImage?.complete || !cyberBackgroundImage.naturalWidth) return;
    const parallaxX = -cam * 0.22;
    const top = baseY - 620;
    ctx.drawImage(cyberBackgroundImage, parallaxX, top, TOWN_WIDTH, 620);
  }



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

          gender: data.gender === "female" ? "female" : "male",

          isGM: Boolean(data.isGM),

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



    if (nearbyLandmark.kind === "portal" || nearbyLandmark.kind === "gate") {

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



  function drawBuilding(x, y, w, h, roofColor, wallColor, title, worldX = x) {
    // Skip off-screen buildings before drawing their animated windows and glow.
    const viewportWidth = typeof innerWidth === "number" ? innerWidth : 1200;
    if (x + w < -40 || x > viewportWidth + 40) return;

    ctx.save();
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.4 + worldX * 0.01);
    const neon = roofColor || "#35e7ff"; // stable per-building color; never changes with camera scrolling
    ctx.shadowColor = neon;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(3,8,28,.94)";
    ctx.beginPath();
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(91,225,255,.72)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // stepped neon roofline and illuminated edge
    ctx.fillStyle = "#101d3d";
    ctx.fillRect(x - 8, y - 10, w + 16, 14);
    ctx.fillStyle = neon;
    ctx.fillRect(x - 8, y - 10, w + 16, 3);
    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.fillRect(x + 8, y + 8, w - 16, 4);

    // dark glass panels with animated neon windows
    const columns = Math.max(2, Math.floor((w - 28) / 34));
    const rows = Math.max(2, Math.floor((h - 36) / 30));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const wx = x + 14 + col * ((w - 34) / columns);
        const wy = y + 20 + row * ((h - 34) / rows);
        const on = Math.sin(time * 1.8 + col * 2.1 + row * 1.4 + worldX) > -0.48;
        ctx.fillStyle = on ? (row % 2 ? "rgba(53,231,255,.82)" : "rgba(255,79,216,.72)") : "rgba(35,55,92,.65)";
        ctx.fillRect(wx, wy, 13, 17);
        if (on) {
          ctx.fillStyle = "rgba(255,255,255,.24)";
          ctx.fillRect(wx + 2, wy + 2, 2, 12);
        }
      }
    }

    // holographic sign
    ctx.shadowColor = neon;
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(5,12,34,.96)";
    ctx.strokeStyle = neon;
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, x + w / 2 - 76, y - 27, 152, 23, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e8fbff";
    ctx.font = "700 11px Kanit";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + w / 2, y - 15);
    ctx.fillStyle = neon;
    ctx.globalAlpha = pulse;
    ctx.fillRect(x + 12, y + h - 7, w - 24, 3);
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



  function drawCyberSkyline(baseY, cam) {
    // Distant neon megacity: deterministic silhouettes so the skyline never flickers.
    const towers = [
      [35, 210, 190], [265, 145, 250], [455, 235, 170], [700, 175, 225],
      [925, 250, 155], [1160, 190, 245], [1390, 245, 175], [1640, 170, 250],
      [1855, 230, 185], [2100, 185, 235], [2335, 250, 165], [2580, 195, 225]
    ];
    ctx.save();
    const horizon = baseY - 34;
    for (let i = 0; i < towers.length; i++) {
      const [worldX, width, height] = towers[i];
      const x = worldX - cam * 0.34;
      if (x + width < -40 || x > (typeof innerWidth === "number" ? innerWidth : 1200) + 40) continue;
      const top = horizon - height;
      ctx.fillStyle = i % 2 ? "rgba(12,22,54,.92)" : "rgba(8,15,39,.96)";
      ctx.fillRect(x, top, width, height);
      ctx.fillStyle = i % 2 ? "rgba(53,231,255,.8)" : "rgba(255,79,216,.78)";
      ctx.fillRect(x, top, width, 3);
      ctx.fillRect(x + 8, top + 12, 3, height - 18);
      ctx.fillStyle = "rgba(125,211,252,.62)";
      for (let wy = top + 18; wy < horizon - 12; wy += 24) {
        for (let wx2 = x + 18; wx2 < x + width - 10; wx2 += 25) {
          const seed = Math.floor((worldX + (wx2 - x) + wy) * 0.13);
          if (Math.sin(seed * 12.9898) > -0.12) ctx.fillRect(wx2, wy, 9, 3);
        }
      }
      if (i % 3 === 1) {
        ctx.strokeStyle = "rgba(255,79,216,.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + width / 2, top);
        ctx.lineTo(x + width / 2, top - 34);
        ctx.stroke();
        ctx.fillStyle = "rgba(53,231,255,.9)";
        ctx.beginPath();
        ctx.arc(x + width / 2, top - 36, 4 + Math.sin(time * 3 + i) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // distant elevated transit line
    ctx.strokeStyle = "rgba(53,231,255,.56)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#35e7ff";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-cam * 0.22, horizon - 178);
    ctx.lineTo(TOWN_WIDTH - cam * 0.22, horizon - 178);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }


  function drawDecor(gY, cam) {

    if (!getCurrentMap?.()?.isTown || !ctx) return;

    const baseY = Number.isFinite(gY) ? gY : safeGroundY();

    ctx.save();



    drawCyberBackground(baseY, cam);
    drawCyberSkyline(baseY, cam);

    // Polished obsidian boulevard with animated neon lane markings.
    ctx.fillStyle = "#101a35";
    ctx.fillRect(-cam, baseY - 2, TOWN_WIDTH, 20);
    ctx.fillStyle = "rgba(53,231,255,.72)";
    ctx.fillRect(-cam, baseY - 2, TOWN_WIDTH, 2);
    ctx.fillStyle = "rgba(255,79,216,.48)";
    for (let sx = 0; sx < TOWN_WIDTH; sx += 88) {
      ctx.fillRect(sx - cam + 8, baseY + 5, 48, 3);
    }
    const roadGlow = ctx.createLinearGradient(0, baseY - 8, 0, baseY + 20);
    roadGlow.addColorStop(0, "rgba(53,231,255,.16)");
    roadGlow.addColorStop(1, "rgba(255,79,216,0)");
    ctx.fillStyle = roadGlow;
    ctx.fillRect(-cam, baseY - 8, TOWN_WIDTH, 28);



    drawBuilding(110 - cam, baseY - 148, 190, 148, "#ff4fd8", "#08152f", "✦ ประตูไซเบอร์", 110);

    drawBuilding(560 - cam, baseY - 136, 175, 136, "#35e7ff", "#08152f", "◈ NEO MARKET", 560);

    drawBuilding(810 - cam, baseY - 122, 165, 122, "#a78bfa", "#08152f", "⚡ CYBER FORGE", 810);

    drawBuilding(1840 - cam, baseY - 162, 220, 162, "#35e7ff", "#08152f", "⌬ NEON GUILD", 1840);

    drawBuilding(2320 - cam, baseY - 154, 190, 154, "#ffb84d", "#08152f", "◎ WARP GATE", 2320);



    // Fantasy-tech garden islands: glowing crystals and compact neon foliage.
    for (const gardenX of [390, 1120, 1710, 2180]) {
      const gx = gardenX - cam;
      if (gx < -90 || gx > (typeof innerWidth === "number" ? innerWidth : 1200) + 90) continue;
      const gy = baseY - 5;
      ctx.save();
      ctx.fillStyle = "rgba(5,12,34,.96)";
      ctx.strokeStyle = "rgba(53,231,255,.72)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#35e7ff";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      roundRectPath(ctx, gx - 34, gy - 10, 68, 15, 6);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Crystal shards.
      for (let ci = 0; ci < 3; ci++) {
        const cx = gx + (ci - 1) * 16;
        const ch = 22 + ci * 7 + (gardenX % 2 ? 5 : 0);
        ctx.fillStyle = ci % 2 ? "#ff4fd8" : "#35e7ff";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(cx, gy - 10 - ch);
        ctx.lineTo(cx + 7, gy - 10 - ch * 0.48);
        ctx.lineTo(cx + 4, gy - 10);
        ctx.lineTo(cx - 5, gy - 10);
        ctx.lineTo(cx - 7, gy - 10 - ch * 0.48);
        ctx.closePath();
        ctx.fill();
      }
      // Small luminous leaves around the crystal bed.
      ctx.shadowBlur = 5;
      for (let li = 0; li < 4; li++) {
        const lx = gx - 27 + li * 18;
        ctx.strokeStyle = li % 2 ? "#a78bfa" : "#86efac";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lx, gy - 10);
        ctx.quadraticCurveTo(lx - 8, gy - 27, lx - 2, gy - 32);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawPlatforms(baseY, cam);



    for (let lx = 360; lx < TOWN_WIDTH - 140; lx += 280) {

      const x = lx - cam;

      ctx.fillStyle = "#101a35";
      ctx.fillRect(x - 3, baseY - 82, 6, 82);
      const pulse = 0.35 + 0.2 * Math.sin(time * 3 + lx);
      const rgb = Math.floor(lx / 280) % 2 ? "53,231,255" : "255,79,216";
      const grad = ctx.createRadialGradient(x, baseY - 86, 2, x, baseY - 86, 48);
      grad.addColorStop(0, `rgba(${rgb},${pulse + 0.4})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);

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

        nearbyLandmark.kind === "portal" || nearbyLandmark.kind === "gate"

          ? "กด E / แตะปุ่มออกเมือง"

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

  // Kept as a separate hook because main.js renders the player between
  // background and foreground passes. This town scene currently has no
  // foreground-only layer; all town decorations are drawn above.
  function drawForegroundProps() {}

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

      const rank = p.isGM ? "👑 GM" : (p.level >= 900 ? (p.gender === "female" ? "Empress" : "Emperor") : p.level >= 700 ? (p.gender === "female" ? "Queen" : "King") : p.level >= 600 ? (p.gender === "female" ? "Princess" : "Prince") : p.level >= 500 ? (p.gender === "female" ? "Duchess" : "Duke") : p.level >= 400 ? (p.gender === "female" ? "Marchioness" : "Marquess") : p.level >= 300 ? (p.gender === "female" ? "Countess" : "Earl") : p.level >= 200 ? (p.gender === "female" ? "Viscountess" : "Viscount") : p.level >= 100 ? (p.gender === "female" ? "Baroness" : "Baron") : p.level >= 50 ? (p.gender === "female" ? "Lady" : "Lord") : (p.gender === "female" ? "Dame" : "Sir"));
      const rankColor = p.isGM ? "#FBBF24" : (p.level >= 900 ? "#F87171" : p.level >= 700 ? "#FACC15" : p.level >= 600 ? "#22D3EE" : p.level >= 500 ? "#FB923C" : p.level >= 400 ? "#F472B6" : p.level >= 300 ? "#A78BFA" : p.level >= 200 ? "#60A5FA" : p.level >= 100 ? "#2DD4BF" : p.level >= 50 ? "#86EFAC" : "#CBD5E1");
      const suffix = `  ${p.name} • LV.${p.level}`;
      const rankWidth = ctx.measureText(rank).width;
      const suffixWidth = ctx.measureText(suffix).width;
      const gap = 0;
      const w = rankWidth + suffixWidth + 14;

      ctx.fillStyle = "rgba(15,23,42,.88)";

      ctx.beginPath();

      roundRectPath(ctx, x + 20 - w / 2, y - 24, w, 18, 6);

      ctx.fill();
      if (p.isGM) {
        const hue = (Date.now() / 18) % 360;
        const rgbBorder = ctx.createLinearGradient(x + 20 - w / 2, y - 24, x + 20 + w / 2, y - 6);
        for (let i = 0; i <= 6; i++) rgbBorder.addColorStop(i / 6, `hsl(${(hue + i * 60) % 360}, 100%, 65%)`);
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgbBorder;
        ctx.shadowColor = `hsl(${hue}, 100%, 65%)`;
        ctx.shadowBlur = 9;
        roundRectPath(ctx, x + 20 - w / 2, y - 24, w, 18, 6);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      const textLeft = x + 20 - (rankWidth + suffixWidth + gap) / 2;
      ctx.textAlign = "left";
      ctx.fillStyle = rankColor;
      ctx.fillText(rank, textLeft, y - 15);
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(suffix, textLeft + rankWidth + gap, y - 15);
      ctx.textAlign = "center";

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