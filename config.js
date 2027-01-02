export const TOWN_MAP_ID = "henesys_plaza";

// 1) ตาราง VIP ขั้นบันได 0-7 (49.- / ต่ออายุ 30 วัน)
export const VIP_PERKS = {
  0: { expMult: 1.0,   dropMult: 1.00, mesoMult: 1.00, atkMult: 1.00, critAdd: 0,    reflectAdd: 0,    pickupRadiusAdd: 0,  critUltFx: false, enhanceGuard: false },
  1: { expMult: 2.0,   dropMult: 1.04, mesoMult: 1.00, atkMult: 1.03, critAdd: 0,    reflectAdd: 0,    pickupRadiusAdd: 10, critUltFx: false, enhanceGuard: false },
  2: { expMult: 5.0,   dropMult: 1.08, mesoMult: 1.06, atkMult: 1.06, critAdd: 0.02, reflectAdd: 0,    pickupRadiusAdd: 20, critUltFx: false, enhanceGuard: false },
  3: { expMult: 10.0,  dropMult: 1.12, mesoMult: 1.10, atkMult: 1.10, critAdd: 0.04, reflectAdd: 0,    pickupRadiusAdd: 30, critUltFx: false, enhanceGuard: false },
  4: { expMult: 20.0,  dropMult: 1.18, mesoMult: 1.15, atkMult: 1.15, critAdd: 0.06, reflectAdd: 0.04, pickupRadiusAdd: 45, critUltFx: false, enhanceGuard: false },
  5: { expMult: 35.0,  dropMult: 1.24, mesoMult: 1.22, atkMult: 1.21, critAdd: 0.08, reflectAdd: 0.08, pickupRadiusAdd: 60, critUltFx: false, enhanceGuard: false },
  6: { expMult: 60.0,  dropMult: 1.32, mesoMult: 1.30, atkMult: 1.28, critAdd: 0.11, reflectAdd: 0.12, pickupRadiusAdd: 75, critUltFx: true,  enhanceGuard: false },
  7: { expMult: 100.0, dropMult: 1.40, mesoMult: 1.38, atkMult: 1.35, critAdd: 0.14, reflectAdd: 0.16, pickupRadiusAdd: 95, critUltFx: true,  enhanceGuard: true  }
};

export function getActiveVipTier(userData, now = Date.now()) {
  const tier = Math.max(0, Math.min(7, Number(userData?.vipTier || 0)));
  const until = Number(userData?.vipUntil || 0);
  return until > now ? tier : 0;
}

export function getVipPerk(userData, now = Date.now()) {
  return VIP_PERKS[getActiveVipTier(userData, now)] || VIP_PERKS[0];
}

export const firebaseConfig ={apiKey:"AIzaSyBiEL1LAsiBAIdoycTOMSICliIFK3co3vs",authDomain:"maplemini-96328.firebaseapp.com",projectId:"maplemini-96328",storageBucket:"maplemini-96328.firebasestorage.app",messagingSenderId:"925447945299",appId:"1:925447945299:web:49d2012720ab2e9b761aa6"};
export const ADMIN_EMAIL ="noom.eze@gmail.com";
export const LIFETIME_TS =9999999999999;
export const TRIAL_VIP_MS =24*60*60*1000;
export const EXP100_GIFT_MS =24*60*60*1000;
export const MAX_LEVEL =999;
export const ONLINE_WINDOW_MS =105*1000;
export const NEW_PLAYER_WINDOW_MS =24*60*60*1000;

export const CRIT_CHANCE =0.24;
export const CRIT_MULT =1.85;

export const MINI_RESPAWN_SEC =75;
export const BOSS_RESPAWN_SEC =180;
export const AUTO_LOOT_RADIUS =260;
export const MAX_DROPS =80;
export const MAX_PARTICLES =140;
export const MAX_TEXTS =52;

export const ELEM_TICKET_BASE =2500000;
export const CLASS_TICKET_BASE =10000000;
export const ENHANCE_MAX =15,SHIELD_PRICE=45000;
export const HEAL_CD_MAX =1.6;

export const GEAR_ITEMS ={
  flame_blade:{id:"flame_blade",slot:"weapon",name:"ดาบเพลิงมังกร",icon:"🗡️",price:180000,atkBonus:35,hpBonus:0,mpBonus:0,atkPct:0,rangeBonus:0,color:"#fb923c",glow:"#ef4444",desc:"+35 ATK • ใบมีดเปลวเพลิง"},
  storm_bow:{id:"storm_bow",slot:"weapon",name:"คันธนูอัสนี",icon:"🏹",price:420000,atkBonus:65,hpBonus:0,mpBonus:0,atkPct:0,rangeBonus:35,color:"#c084fc",glow:"#38bdf8",desc:"+65 ATK • ระยะโจมตี +35"},
  rgb_blade:{id:"rgb_blade",slot:"weapon",name:"ดาบเพลิง RGB",icon:"🌈",price:1450000,atkBonus:95,hpBonus:0,mpBonus:0,atkPct:0.05,rangeBonus:25,rgb:true,color:"#f43f5e",glow:"#38bdf8",desc:"+95 ATK • +5% ATK • ระยะ +25 • ใบมีด RGB"},
  arcane_wings:{id:"arcane_wings",slot:"back",name:"ปีกอาร์เคนเรืองแสง",icon:"🪽",price:350000,atkBonus:0,hpBonus:260,mpBonus:90,atkPct:0,rangeBonus:0,color:"#38bdf8",glow:"#818cf8",desc:"+260 HP / +90 MP • วาดปีกด้านหลัง"},
  royal_cape:{id:"royal_cape",slot:"back",name:"ผ้าคลุมราชันย์ทอง",icon:"🧥",price:780000,atkBonus:18,hpBonus:520,mpBonus:180,atkPct:0,rangeBonus:0,color:"#fbbf24",glow:"#dc2626",desc:"+18 ATK • +520 HP / +180 MP"},
  rgb_wings:{id:"rgb_wings",slot:"back",name:"ปีกอาร์เคน RGB",icon:"🦄",price:1650000,atkBonus:30,hpBonus:750,mpBonus:260,atkPct:0,rangeBonus:0,rgb:true,color:"#22d3ee",glow:"#f472b6",desc:"+30 ATK • +750 HP / +260 MP • ปีก RGB"},
  star_ring:{id:"star_ring",slot:"aura",name:"วงแหวนดารา",icon:"💫",price:650000,atkBonus:0,hpBonus:0,mpBonus:0,atkPct:0.06,rangeBonus:0,color:"#fde047",glow:"#f59e0b",desc:"+6% ATK • วงแหวนทองใต้เท้า"},
  eternity_halo:{id:"eternity_halo",slot:"aura",name:"รัศมีอนันตกาล",icon:"☀️",price:1850000,atkBonus:0,hpBonus:400,mpBonus:150,atkPct:0.12,rangeBonus:0,color:"#34d399",glow:"#22c55e",desc:"+12% ATK • +400 HP / +150 MP"},
  rgb_halo:{id:"rgb_halo",slot:"aura",name:"วงแหวน RGB อนันตกาล",icon:"🪩",price:2950000,atkBonus:40,hpBonus:600,mpBonus:200,atkPct:0.18,rangeBonus:0,rgb:true,color:"#a855f7",glow:"#4ade80",desc:"+18% ATK • +40 ATK • +600 HP • ออร่า RGB"}
};

export const ENHANCE_TABLE ={
  0:{rate:1.00,cost:12000,drop:0},1:{rate:1.00,cost:22000,drop:0},2:{rate:1.00,cost:38000,drop:0},
  3:{rate:1.00,cost:65000,drop:0},4:{rate:1.00,cost:105000,drop:0},5:{rate:1.00,cost:165000,drop:0},
  6:{rate:1.00,cost:250000,drop:0},7:{rate:0.65,cost:380000,drop:0},8:{rate:0.52,cost:560000,drop:1},
  9:{rate:0.42,cost:820000,drop:1},10:{rate:0.32,cost:1200000,drop:1},11:{rate:0.25,cost:1750000,drop:1},
  12:{rate:0.19,cost:2500000,drop:1},13:{rate:0.14,cost:3600000,drop:1},14:{rate:0.10,cost:5200000,drop:1}
};

export const TITLES =[
  {id:"starter",tier:0,name:"ผู้พิทักษ์เฮเนซิส",short:"ผู้พิทักษ์",costExp:0,atkPct:0,bg:"rgba(15,23,42,.92)",border:"#cbd5e1",text:"#f8fafc",rgb:false},
  {id:"arcane",tier:1,name:"นักล่าอาร์เคน",short:"อาร์เคน",costExp:50000,atkPct:0.02,bg:"rgba(23,37,84,.95)",border:"#60a5fa",text:"#e0f2fe",rgb:false},
  {id:"storm",tier:2,name:"ผู้ท้าทายอัสนี",short:"อัสนี",costExp:250000,atkPct:0.04,bg:"rgba(59,7,100,.95)",border:"#c084fc",text:"#fef08a",rgb:false},
  {id:"star",tier:3,name:"ผู้พิพากษาดารา",short:"ดารา",costExp:1000000,atkPct:0.07,bg:"rgba(69,26,3,.96)",border:"#fbbf24",text:"#fef08a",rgb:false},
  {id:"eternity",tier:4,name:"ตำนานอนันตกาล",short:"อนันตกาล",costExp:3500000,atkPct:0.12,bg:"rgba(9,13,30,.97)",border:"#f472b6",text:"#ffffff",rgb:true},
  {id:"blood_sovereign",tier:5,name:"ราชันย์โลหิตทมิฬ",short:"ราชันย์โลหิต",costExp:8000000,atkPct:0.16,bg:"rgba(45,6,16,.97)",border:"#ef4444",text:"#ffffff",rgb:true},
  {id:"rift_marshal",tier:6,name:"จอมทัพผ่ามิติ",short:"จอมทัพมิติ",costExp:18000000,atkPct:0.20,bg:"rgba(8,22,56,.98)",border:"#38bdf8",text:"#ffffff",rgb:true},
  {id:"hellfire_emperor",tier:7,name:"จักรพรรดิเพลิงนรก",short:"เพลิงนรก",costExp:40000000,atkPct:0.25,bg:"rgba(48,12,4,.98)",border:"#fb923c",text:"#ffffff",rgb:true},
  {id:"undefeated_god",tier:8,name:"เทพสงครามไร้พ่าย",short:"เทพสงคราม",costExp:85000000,atkPct:0.30,bg:"rgba(38,6,72,.98)",border:"#e879f9",text:"#ffffff",rgb:true},
  {id:"star_devourer",tier:9,name:"ผู้กลืนกินดวงดาว",short:"กลืนดาว",costExp:180000000,atkPct:0.36,bg:"rgba(2,18,38,.98)",border:"#2dd4bf",text:"#ffffff",rgb:true},
  {id:"cosmos_creator",tier:10,name:"พระเจ้าผู้สร้างจักรวาล",short:"พระเจ้าจักรวาล",costExp:380000000,atkPct:0.45,bg:"rgba(9,13,30,.99)",border:"#fde047",text:"#ffffff",rgb:true}
];

export const CLASSES ={
  warrior:{id:"warrior",name:"นักดาบ",short:"ดาบ",icon:"⚔️",ultiName:"คลื่นดาบมังกร",ultiMult:3.8,rangeMult:1.25,mpCost:25,cd:4.8,hpBonus:35,mpBonus:0,atkBonus:4},
  archer:{id:"archer",name:"นักธนู",short:"ธนู",icon:"🏹",ultiName:"ฝนธนูพายุ",ultiMult:3.5,rangeMult:2.4,mpCost:25,cd:4.5,hpBonus:0,mpBonus:10,atkBonus:7},
  mage:{id:"mage",name:"นักเวท",short:"เวท",icon:"🔮",ultiName:"พายุวงแหวนเวท",ultiMult:4.1,rangeMult:2.1,mpCost:25,cd:4.4,hpBonus:-10,mpBonus:45,atkBonus:9}
};

export const ELEMENTS ={
  fire:{id:"fire",name:"ไฟ",icon:"🔥",beats:"nature",weak:"water",core:"253,186,116",mid:"239,68,68",ring1:"251,146,60",ring2:"248,113,113",cape:"#dc2626",label:"MAX 999 · FLAME"},
  water:{id:"water",name:"น้ำ",icon:"💧",beats:"fire",weak:"lightning",core:"224,242,254",mid:"56,189,248",ring1:"125,211,252",ring2:"14,165,233",cape:"#0284c7",label:"MAX 999 · FROST"},
  nature:{id:"nature",name:"พืช",icon:"🌿",beats:"lightning",weak:"fire",core:"254,240,138",mid:"74,222,128",ring1:"52,211,153",ring2:"163,230,53",cape:"#16a34a",label:"MAX 999 · NATURE"},
  lightning:{id:"lightning",name:"สายฟ้า",icon:"⚡",beats:"water",weak:"nature",core:"254,249,195",mid:"196,181,253",ring1:"250,204,21",ring2:"167,139,250",cape:"#7c3aed",label:"MAX 999 · STORM"}
};

export const POTION_TIERS ={
  s:{id:"s",label:"S",name:"ยาเล็ก",hpFlat:65,mpFlat:35,hpPct:0.25,mpPct:0.20,color:"#fb7185",mpColor:"#38bdf8",priceHp:180,priceMp:150},
  m:{id:"m",label:"M",name:"ยากลาง",hpFlat:190,mpFlat:95,hpPct:0.35,mpPct:0.30,color:"#f43f5e",mpColor:"#0ea5e9",priceHp:650,priceMp:550},
  l:{id:"l",label:"L",name:"ยาใหญ่",hpFlat:520,mpFlat:240,hpPct:0.48,mpPct:0.42,color:"#e11d48",mpColor:"#2563eb",priceHp:2200,priceMp:1800},
  xl:{id:"xl",label:"XL",name:"ยาจัมโบ้",hpFlat:1450,mpFlat:620,hpPct:0.62,mpPct:0.55,color:"#be123c",mpColor:"#6366f1",priceHp:6800,priceMp:5600}
};

export const MAPS =[
  {id:TOWN_MAP_ID,name:"เมืองเฮเนซิส (4 ชั้น)",tier:"s",minLv:1,maxLv:999,hpBase:0,hpStep:0,mobAtk:0,exp:0,meso:0,elems:["fire","water","nature","lightning"],sky1:"#0ea5e9",sky2:"#fef3c7",hillFar:"#86efac",hillNear:"#34d399",ground:"#15803d",soil:"#78350f",grass:"#fde047",leaf:"#16a34a",prop:"meadow",mobs:[],isTown:true},
  {id:"henesys",name:"ทุ่งหญ้าเฮเนซิส 1",tier:"s",minLv:1,maxLv:20,hpBase:60,hpStep:8.4,mobAtk:1,exp:5,meso:12,elems:["nature","water"],sky1:"#38bdf8",sky2:"#dcfce7",hillFar:"#86efac",hillNear:"#4ade80",ground:"#15803d",soil:"#78350f",grass:"#86efac",leaf:"#16a34a",prop:"meadow",mobs:["slime","mushroom","emerald"]},
  {id:"ellinia",name:"ป่าเอลลิเนีย",tier:"s",minLv:21,maxLv:45,hpBase:420,hpStep:23,mobAtk:3,exp:22,meso:28,elems:["nature","lightning"],sky1:"#1e1b4b",sky2:"#2dd4bf",hillFar:"#0f766e",hillNear:"#115e59",ground:"#047857",soil:"#3f2e21",grass:"#5eead4",leaf:"#0d9488",prop:"forest",mobs:["bat","ghost","slime"]},
  {id:"perion",name:"ที่ราบสูงเพเรียน",tier:"m",minLv:46,maxLv:70,hpBase:1500,hpStep:66,mobAtk:7,exp:85,meso:55,elems:["fire","nature"],sky1:"#7c2d12",sky2:"#fde68a",hillFar:"#c2410c",hillNear:"#9a3412",ground:"#78350f",soil:"#451a03",grass:"#fbbf24",leaf:"#b45309",prop:"canyon",mobs:["scorpion","knight","mushroom"]},
  {id:"elnath",name:"ภูเขาหิมะเอลนาธ",tier:"l",minLv:71,maxLv:95,hpBase:4600,hpStep:150,mobAtk:12,exp:320,meso:100,elems:["water","lightning"],sky1:"#020617",sky2:"#7dd3fc",hillFar:"#475569",hillNear:"#64748b",ground:"#cbd5e1",soil:"#334155",grass:"#f8fafc",leaf:"#94a3b8",prop:"snow",mobs:["yeti","ghost","knight"]},
  {id:"leafre",name:"รังมังกรลีฟรี",tier:"xl",minLv:96,maxLv:120,hpBase:11000,hpStep:290,mobAtk:18,exp:1250,meso:180,elems:["fire","lightning"],sky1:"#1c0609",sky2:"#fb7185",hillFar:"#4c0519",hillNear:"#7f1d1d",ground:"#450a0a",soil:"#27090d",grass:"#f97316",leaf:"#b91c1c",prop:"dragon",mobs:["dragon","knight","scorpion"]},
  {id:"arcane",name:"ป้อมวิญญาณอาร์เคน",tier:"xl",minLv:120,reqLv:120,maxLv:190,hpBase:28000,hpStep:520,mobAtk:28,exp:2400,meso:320,elems:["lightning","water"],sky1:"#0f0524",sky2:"#6d28d9",hillFar:"#3b0764",hillNear:"#581c87",ground:"#2e1065",soil:"#1e1b4b",grass:"#c4b5fd",leaf:"#7c3aed",prop:"forest",mobs:["ghost","knight","dragon"]},
  {id:"stormspire",name:"หุบเขาอัสนีคราม",tier:"xl",minLv:191,reqLv:191,maxLv:260,hpBase:68000,hpStep:980,mobAtk:40,exp:4200,meso:520,elems:["lightning","fire"],sky1:"#020617",sky2:"#0284c7",hillFar:"#1e3a8a",hillNear:"#0369a1",ground:"#0f172a",soil:"#020617",grass:"#38bdf8",leaf:"#0ea5e9",prop:"canyon",mobs:["knight","bat","dragon"]},
  {id:"stargrave",name:"สุสานดาราต้องสาป",tier:"xl",minLv:261,reqLv:261,maxLv:330,hpBase:145000,hpStep:1850,mobAtk:55,exp:7200,meso:850,elems:["fire","water"],sky1:"#09040f",sky2:"#be123c",hillFar:"#4c0519",hillNear:"#312e81",ground:"#1f0b2e",soil:"#09040f",grass:"#fb7185",leaf:"#9f1239",prop:"snow",mobs:["yeti","ghost","dragon"]},
  {id:"eternity",name:"บัลลังก์อนันตกาล",tier:"xl",minLv:331,reqLv:331,maxLv:999,hpBase:320000,hpStep:3600,mobAtk:75,exp:12500,meso:1500,elems:["fire","lightning"],sky1:"#0a0305",sky2:"#f59e0b",hillFar:"#451a03",hillNear:"#78350f",ground:"#27090d",soil:"#0a0305",grass:"#fde047",leaf:"#d97706",prop:"dragon",mobs:["dragon","knight","scorpion"]}
];

export const BOSS_CONFIG ={
  henesys:{bossType:"slime",bossName:"เจ้าสไลม์ราชา",miniName:"สไลม์จ่าฝูง",bossElem:"water",miniElem:"nature",tier:"m"},
  ellinia:{bossType:"bat",bossName:"ค้างคาวอสูร",miniName:"ภูตเงาผู้คุม",bossElem:"lightning",miniElem:"nature",tier:"m"},
  perion:{bossType:"scorpion",bossName:"แมงป่องจักรพรรดิ",miniName:"อัศวินพายุ",bossElem:"fire",miniElem:"nature",tier:"l"},
  elnath:{bossType:"yeti",bossName:"เยติยักษ์น้ำแข็ง",miniName:"อัศวินเหมันต์",bossElem:"water",miniElem:"lightning",tier:"xl"},
  leafre:{bossType:"dragon",bossName:"มังกรเพลิงบรรพกาล",miniName:"มังกรผู้พิทักษ์",bossElem:"fire",miniElem:"lightning",tier:"xl"},
  arcane:{bossType:"ghost",bossName:"ราชินีวิญญาณอาร์เคน",miniName:"ภูตอาร์เคน",bossElem:"lightning",miniElem:"water",tier:"xl"},
  stormspire:{bossType:"knight",bossName:"ไททันอัสนี",miniName:"อัศวินสายฟ้า",bossElem:"lightning",miniElem:"fire",tier:"xl"},
  stargrave:{bossType:"yeti",bossName:"จอมเทพดารามืด",miniName:"ผู้คุมสุสานดาว",bossElem:"water",miniElem:"fire",tier:"xl"},
  eternity:{bossType:"dragon",bossName:"จักรพรรดิอนันตกาล",miniName:"มังกรราชันย์",bossElem:"fire",miniElem:"lightning",tier:"xl"}
};

export const MOB_TIER_MAP ={slime:"s",emerald:"s",mushroom:"s",bat:"m",ghost:"m",scorpion:"m",yeti:"l",knight:"l",dragon:"xl"};
export const MOB_EXP_MULT ={slime:0.9,emerald:0.95,mushroom:1.0,bat:1.0,ghost:1.05,scorpion:1.1,yeti:1.1,knight:1.15,dragon:1.25};

export const SHARE_CAPTIONS =[
  (m,lv)=>`ตอนนี้อยู่ ${m.name} (LV.${lv}) มาเข้าตี้ตีมอนด้วยกันดิ! เล่นบนเว็บได้เลยไม่ต้องโหลด`,
  (m,lv)=>`ใครว่างมาลุย ${m.name} หน่อย LV.${lv} กำลังฟาร์มเพลิน ลิงก์เข้าเล่นด้านล่าง`,
  (m,lv)=>`MapleStory Mini เวอร์ชันเว็บเปิดแล้วนะ ตอนนี้ LV.${lv} ที่ ${m.name} ลองเข้ามาเทสกัน`
];

export const AUTH_ERRORS ={
  "auth/invalid-email":"รูปแบบอีเมลไม่ถูกต้อง",
  "auth/email-already-in-use":"อีเมลนี้ถูกสมัครไปแล้ว ลองกดเข้าสู่ระบบ",
  "auth/weak-password":"รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
  "auth/user-not-found":"ไม่พบบัญชีอีเมลนี้",
  "auth/wrong-password":"รหัสผ่านไม่ถูกต้อง",
  "auth/invalid-credential":"อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  "auth/operation-not-allowed":"ยังไม่ได้เปิดวิธีล็อกอินนี้ใน Firebase Console",
  "auth/unauthorized-domain":"โดเมนนี้ยังไม่ได้เพิ่มใน Authorized domains ของ Firebase",
  "auth/popup-blocked":"เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป",
  "auth/popup-closed-by-user":"ปิดหน้าต่างล็อกอินก่อนเสร็จสิ้น",
  "auth/network-request-failed":"เชื่อมต่อเครือข่ายไม่ได้ ตรวจสอบอินเทอร์เน็ตหรือ AdBlock",
  "auth/too-many-requests":"พยายามหลายครั้งเกินไป กรุณารอสักครู่",
  "auth/account-exists-with-different-credential":"อีเมลนี้ผูกกับวิธีล็อกอินอื่นอยู่แล้ว"
};

