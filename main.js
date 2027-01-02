
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {getAuth,GoogleAuthProvider,FacebookAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,signInAnonymously,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {getFunctions,httpsCallable} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,collection,query,where,orderBy,limit,getDocs,addDoc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import {
  TOWN_MAP_ID, firebaseConfig, ADMIN_EMAIL, LIFETIME_TS, TRIAL_VIP_MS, EXP100_GIFT_MS,
  MAX_LEVEL, ONLINE_WINDOW_MS, NEW_PLAYER_WINDOW_MS, CRIT_CHANCE, CRIT_MULT,
  MINI_RESPAWN_SEC, BOSS_RESPAWN_SEC, AUTO_LOOT_RADIUS, MAX_DROPS,
  MAX_PARTICLES, MAX_TEXTS, ELEM_TICKET_BASE, CLASS_TICKET_BASE,
  ENHANCE_MAX, SHIELD_PRICE, HEAL_CD_MAX, GEAR_ITEMS, ENHANCE_TABLE,
  TITLES, CLASSES, ELEMENTS, POTION_TIERS, MAPS, BOSS_CONFIG, MOB_TIER_MAP,
  MOB_EXP_MULT, SHARE_CAPTIONS, AUTH_ERRORS, getActiveVipTier, getVipPerk, VIP_PERKS
} from "./config.js";
import { createPixelFXEngine, createAudioEngine } from "./effects.js";
import { createTownModule, TOWN_WIDTH } from "./town.js";

const app=initializeApp(firebaseConfig);
const auth=getAuth(app);const functions=getFunctions(app);const db=getFirestore(app);
const call=(name)=>httpsCallable(functions,name);const $=id=>document.getElementById(id);
if(/Line|FBAN|FBAV|Instagram/i.test(navigator.userAgent))$("webviewHint").classList.remove("hidden");

let user=null,admin=false,godMode=false,exp100Mode=false,exp100Until=0,vipUntil=0,vipTier=0,trialVipGranted=false,auto=false,autoLoot=true,hudCollapsed=true,slipHash="",authBusy=false;
let currentMap=MAPS[1],manualWarpMapId="",playerClass="warrior",playerElem="fire",playerNickname="",playerGender="male",regClass="warrior",regElem="fire",regGender="male",hitstop=0;
let deathRespawnTimer=0,isRespawningFromDeath=false;
let classLocked=false,elemLocked=false,elemSwapTokens=0,classSwapTokens=0,elemSwapCount=0,classSwapCount=0,shopTab="swap";
let ownedGear=[],equippedGear={weapon:null,back:null,aura:null};
let gearEnhance={},enhanceShields=0,useEnhanceShield=true;
let unlockedTitles=["starter"],titleExpSpent=0;
const GEM_TYPES={emerald:{name:"มรกต",color:"#00E676",weight:26,expCost:150000},sapphire:{name:"ไพลิน",color:"#1565FF",weight:22,expCost:250000},ruby:{name:"ทับทิม",color:"#FF1744",weight:18,expCost:400000},amethyst:{name:"อเมทิสต์",color:"#B000FF",weight:12,expCost:800000},sun:{name:"สุริยัน",color:"#FFD600",weight:8,expCost:1500000},amber:{name:"อำพัน",color:"#FF7900",weight:6,expCost:3000000},azure:{name:"คราม",color:"#00D5E8",weight:4,expCost:5000000},shadow:{name:"เงามืด",color:"#424242",weight:2.5,expCost:8000000},rose:{name:"กุหลาบ",color:"#FF4FA3",weight:1.5,expCost:12000000}};
const TITLE_GEM_COSTS={arcane:{emerald:3,sapphire:2,ruby:1},storm:{emerald:8,sapphire:6,ruby:5,amethyst:2},star:{emerald:18,sapphire:15,ruby:12,amethyst:8,sun:3},eternity:{emerald:30,sapphire:25,ruby:22,amethyst:16,sun:10,amber:5},blood_sovereign:{ruby:35,amethyst:25,sun:18,amber:12,azure:5},rift_marshal:{sapphire:35,amethyst:30,amber:22,azure:15,shadow:5},hellfire_emperor:{ruby:45,sun:35,amber:25,shadow:12,rose:5},undefeated_god:{amethyst:55,sun:40,azure:30,shadow:18,rose:10},star_devourer:{sapphire:60,amethyst:55,azure:40,shadow:25,rose:15},cosmos_creator:{emerald:50,sapphire:50,ruby:50,amethyst:40,sun:35,amber:30,azure:25,shadow:20,rose:20}};
let mapGemInventory=Object.fromEntries(Object.keys(GEM_TYPES).map(k=>[k,0]));
let equipFlashTimer=0,equipFlashHue=0;
let wakeLock=null;
let lastUiSig="",uiCdAccumulator=0,dirtyUi=false,miniSpawnTimer=MINI_RESPAWN_SEC,bossSpawnTimer=BOSS_RESPAWN_SEC,normalSpawnTimer=1.2,bossAlertTimer=null;
let presenceTimer=null,knownPlayerIds=new Set(),firstRosterFetch=true,onlineCount=0,giftTarget=null,claimingGifts=false;
const state={x:150,y:0,vy:0,grounded:true,face:1,atkAnim:0,skillAnim:0,ultiAnim:0,shake:0,runPhase:0,level:1,exp:0,maxExp:180,overExp:0,titleId:"starter",hp:150,maxHp:150,mp:80,maxMp:80,atk:26,def:10,reflect:0,mesos:0,hpPotions:{s:3,m:0,l:0,xl:0},mpPotions:{s:3,m:0,l:0,xl:0},statUpgrades:{atk:0,hp:0,mp:0,def:0,reflect:0}};
const keys={left:false,right:false,down:false,jump:false};
let mobs=[],drops=[],particles=[],ambientParticles=[],texts=[],cam=0,attackCd=0,skillCd=0,ultiCd=0,healCd=0,toastTimer=null,mapPortalCooldown=0;
const pixelFx=createPixelFXEngine();
const audioFx=createAudioEngine();
const canvas=$("game"),ctx=canvas.getContext("2d");
const bgCanvas=document.createElement("canvas"),bgCtx=bgCanvas.getContext("2d");
let bgKey="";
const groundY=()=>Math.max(220,innerHeight-100);
$("mapSelect").innerHTML=MAPS.map(m=>`<option value="${m.id}">${m.name}${m.isTown?"":` (LV.${m.reqLv??m.minLv}+)`}</option>`).join("");

const getCurrentVipPerk=()=>getVipPerk({vipTier,vipUntil});
const getPickupRadius=()=>AUTO_LOOT_RADIUS+Number(getCurrentVipPerk().pickupRadiusAdd||0);

const getTownDisplayName=()=>playerNickname||(user?.isAnonymous?"Guest":(user?.email||"").split("@")[0]||"ผู้เล่น");
function getNobleTitle(level,gender="male"){
  const female=gender==="female",lv=Math.max(1,Number(level)||1);
  if(lv>=900)return female?"Empress":"Emperor";
  if(lv>=700)return female?"Queen":"King";
  if(lv>=600)return female?"Princess":"Prince";
  if(lv>=500)return female?"Duchess":"Duke";
  if(lv>=400)return female?"Marchioness":"Marquess";
  if(lv>=300)return female?"Countess":"Earl";
  if(lv>=200)return female?"Viscountess":"Viscount";
  if(lv>=100)return female?"Baroness":"Baron";
  if(lv>=50)return female?"Lady":"Lord";
  return female?"Dame":"Sir";
}
function getNobleColor(level,isGM=false){
  if(isGM)return "#FBBF24";
  const lv=Math.max(1,Number(level)||1);
  if(lv>=900)return "#F87171";
  if(lv>=700)return "#FACC15";
  if(lv>=600)return "#22D3EE";
  if(lv>=500)return "#FB923C";
  if(lv>=400)return "#F472B6";
  if(lv>=300)return "#A78BFA";
  if(lv>=200)return "#60A5FA";
  if(lv>=100)return "#2DD4BF";
  if(lv>=50)return "#86EFAC";
  return "#CBD5E1";
}
const town=createTownModule({
  db,ctx,groundY,classes:CLASSES,elements:ELEMENTS,maxLevel:MAX_LEVEL,
  getUser:()=>user,
  getCurrentMap:()=>currentMap,
  getState:()=>state,
  getKeys:()=>keys,
  getDisplayName:getTownDisplayName,
  applyMap:(id,silent)=>applyMap(id,silent,true),
  save:()=>save(true),
  toast:(msg)=>toast(msg),
  onPeersChange:(count)=>{if(!currentMap?.isTown)return;onlineCount=count;if($("onlineBadge"))$("onlineBadge").textContent=String(count)},
  onBeforeWarp:()=>{
    auto=false;
    for(const id of ["mapModal","shopModal","enhanceModal","classModal","elemModal","titleModal","playersModal"])$(id)?.classList.add("hidden");
  }
});
if($("townBtn"))$("townBtn").onclick=()=>town.warpToTown(false);

function syncMobileControls(){
  const isTown=Boolean(currentMap?.isTown);
  if($("mobileCombatPad"))$("mobileCombatPad").classList.toggle("hidden",isTown);
  if($("down"))$("down").classList.toggle("hidden",!isTown);
  if($("townInteract"))$("townInteract").classList.toggle("hidden",!isTown);
}

function triggerPlayerDeathRespawn(){
  if(isRespawningFromDeath||currentMap?.isTown||canGod())return;
  isRespawningFromDeath=true;
  deathRespawnTimer=1.4;
  auto=false;
  hitstop=0;attackCd=0;skillCd=0;ultiCd=0;
  state.hp=0;
  state.shake=Math.max(state.shake,12);
  audioFx.playSfx("bossAlert");
  spawnBurst(state.x+20,state.y+34,"#f43f5e",20);
  pushFeed("💀 พ่ายแพ้! กำลังกลับเมืองเฮเนซิส","#fda4af","#e11d48");
  ui(true);
}

function syncAudioPopover(){
  const bOn=audioFx.isBgmEnabled(),sOn=audioFx.isSfxEnabled();
  $("bgmStateTag").textContent=bOn?"ON":"OFF";
  $("bgmStateTag").className=bOn?"text-emerald-300":"text-rose-400";
  $("sfxStateTag").textContent=sOn?"ON":"OFF";
  $("sfxStateTag").className=sOn?"text-emerald-300":"text-rose-400";
  $("toggleAllAudioBtn").textContent=(bOn||sOn)?"ปิดเสียงทั้งหมด":"เปิดเสียงทั้งหมด";
  $("sfxBtn").textContent=(bOn||sOn)?"🔊 เสียง":"🔇 ปิด";
}
$("sfxBtn").onclick=e=>{
  e.stopPropagation();
  const pop=$("audioPopover"),rect=$("sfxBtn").getBoundingClientRect();
  pop.style.top=Math.ceil(rect.bottom+6)+"px";
  pop.style.right=Math.max(8,Math.ceil(innerWidth-rect.right))+"px";
  syncAudioPopover();
  pop.classList.toggle("hidden");
};
$("closeAudioPopover").onclick=()=>$("audioPopover").classList.add("hidden");
$("toggleBgmBtn").onclick=()=>{audioFx.setBgm(!audioFx.isBgmEnabled());syncAudioPopover();toast(audioFx.isBgmEnabled()?"เปิดเพลงฉากหลังแล้ว":"ปิดเพลงฉากหลังแล้ว")};
$("toggleSfxBtn").onclick=()=>{const next=!audioFx.isSfxEnabled();audioFx.setSfx(next);if(next)audioFx.playSfx("loot");syncAudioPopover();toast(next?"เปิดเสียงตี/อัป/เก็บของแล้ว":"ปิดเสียงตี/อัป/เก็บของแล้ว")};
$("toggleAllAudioBtn").onclick=()=>{const anyOn=audioFx.isBgmEnabled()||audioFx.isSfxEnabled();audioFx.setBgm(!anyOn);audioFx.setSfx(!anyOn);if(!anyOn)audioFx.playSfx("loot");syncAudioPopover()};
document.addEventListener("click",e=>{if(!$("audioPopover").classList.contains("hidden")&&!e.target.closest("#audioPopover, #sfxBtn"))$("audioPopover").classList.add("hidden")});
syncAudioPopover();
addEventListener("pointerdown",()=>audioFx.unlock(),{passive:true});
addEventListener("keydown",()=>audioFx.unlock(),{passive:true});

const getTitleBuyPool=()=>Math.max(0,state.overExp||0);
const isTitleOwned=(id)=>id==="starter"||unlockedTitles.includes(id);
const getActiveTitle=()=>TITLES.find(t=>t.id===state.titleId)||TITLES[0];
const syncUnlockedTitle=()=>{if(!unlockedTitles.includes("starter"))unlockedTitles.unshift("starter");if(!isTitleOwned(state.titleId))state.titleId="starter"};
function getTitleGemCost(id){return id==="starter"?{}:(TITLE_GEM_COSTS[id]||null)}
function canAffordTitle(id){const cost=getTitleGemCost(id);return Boolean(cost)&&Object.entries(cost).every(([k,n])=>Number.isInteger(n)&&n>0&&(mapGemInventory[k]||0)>=n)}
function spendTitleGems(id){const cost=getTitleGemCost(id);if(!canAffordTitle(id))return false;for(const [k,n] of Object.entries(cost))mapGemInventory[k]-=n;return true}
function normalizeGemInventory(raw){const out=Object.fromEntries(Object.keys(GEM_TYPES).map(k=>[k,0]));if(raw&&typeof raw==="object")for(const k of Object.keys(out))out[k]=Math.max(0,Math.floor(Number(raw[k])||0));return out}
function spendExpForGem(id){const g=GEM_TYPES[id];if(!g||(state.overExp||0)<g.expCost)return false;state.overExp-=g.expCost;mapGemInventory[id]=(mapGemInventory[id]||0)+1;return true}
function pickGemColor(){const entries=Object.entries(GEM_TYPES),total=entries.reduce((n,[,g])=>n+g.weight,0);let roll=Math.random()*total;for(const [id,g] of entries){roll-=g.weight;if(roll<=0)return id}return entries[0][0]}

const getGearPlus=(id)=>Math.max(0,Math.min(ENHANCE_MAX,Number(gearEnhance?.[id])||0));
const getEnhancedStats=(item)=>{
  const plus=getGearPlus(item.id),atkMult=1+plus*0.08,hpMpMult=1+plus*0.06;
  return{plus,atkBonus:item.atkBonus?Math.round(item.atkBonus*atkMult):0,hpBonus:item.hpBonus?Math.round(item.hpBonus*hpMpMult):0,mpBonus:item.mpBonus?Math.round(item.mpBonus*hpMpMult):0};
};
const getEquippedList=()=>Object.values(equippedGear||{}).map(id=>GEAR_ITEMS[id]).filter(Boolean);
function getGearBonus(){
  let atk=0,hp=0,mp=0,atkPct=0,range=0;
  for(const g of getEquippedList()){
    const st=getEnhancedStats(g);
    atk+=st.atkBonus;hp+=st.hpBonus;mp+=st.mpBonus;
    atkPct+=g.atkPct||0;range+=g.rangeBonus||0;
  }
  return{atk,hp,mp,atkPct,range};
}
const getEffectiveAtk=()=>Math.round((state.atk+getGearBonus().atk)*(1+(getActiveTitle()?.atkPct||0)+getGearBonus().atkPct)*(getCurrentVipPerk().atkMult||1));
function getEffectiveDef(){
  const gearPlusBonus=
    getGearPlus("arcane_wings")*12+
    getGearPlus("royal_cape")*18+
    getGearPlus("rgb_wings")*25+
    getGearPlus("eternity_halo")*15+
    getGearPlus("rgb_halo")*30;
  return Math.max(0,Math.round((state.def||0)+gearPlusBonus));
}
function getReflectRate(){
  const auraBonus=(getGearPlus("rgb_halo")||0)*0.01;
  const vipReflect=Number(getCurrentVipPerk().reflectAdd||0);
  return Math.min(0.85,Math.max(0,(state.reflect||0)+auraBonus+vipReflect));
}
function getGearPalette(item,now,offset=0){if(!item)return{color:"#fbbf24",glow:"#e2e8f0"};if(!item.rgb)return{color:item.color,glow:item.glow};const hue=((now*0.14)+offset)%360;return{color:`hsl(${hue.toFixed(0)}, 95%, 62%)`,glow:`hsl(${((hue+120)%360).toFixed(0)}, 100%, 68%)`}}

const getElemTicketCost=()=>Math.round(ELEM_TICKET_BASE*Math.pow(2,elemSwapCount));
const getClassTicketCost=()=>Math.round(CLASS_TICKET_BASE*Math.pow(2.5,classSwapCount));
function getStatUpgradeCost(kind){
  const lv=state.statUpgrades?.[kind]||0;
  if(kind==="atk")return Math.round(25000*Math.pow(1.28,lv));
  if(kind==="hp")return Math.round(15000*Math.pow(1.32,lv));
  if(kind==="mp")return Math.round(12000*Math.pow(1.32,lv));
  if(kind==="def")return Math.round(18000*Math.pow(1.34,lv));
  return Math.round(45000*Math.pow(1.48,lv));
}
const formatMeso=(n)=>Number(n||0).toLocaleString();

const feedQueue=[];
function pushFeed(text,color="#fde047",accent="#fbbf24"){
  const box=$("lootFeed");if(!box)return;
  const el=document.createElement("div");el.className="feed-item";el.style.color=color;el.style.borderRightColor=accent;el.textContent=text;
  box.prepend(el);feedQueue.unshift(el);
  while(feedQueue.length>6){const old=feedQueue.pop();old?.remove()}
  setTimeout(()=>{el.style.opacity="0";el.style.transform="translateX(12px)"},1900);
  setTimeout(()=>{el.remove();const idx=feedQueue.indexOf(el);if(idx>=0)feedQueue.splice(idx,1)},2250);
}

function toMillis(ts){if(!ts)return 0;if(typeof ts==="number")return ts;if(typeof ts?.toMillis==="function")return ts.toMillis();if(ts?.seconds)return ts.seconds*1000;return 0}

function getGiftAvailableStock(){
  const cat=$("giftCategory").value;
  if(cat==="gem")return Math.max(0,Number(mapGemInventory[$("giftItemSelect").value])||0);
  if(cat==="meso")return Math.max(0,Number(state.mesos)||0);
  if(cat==="potion"){const [k,t]=$("giftItemSelect").value.split(":");return Math.max(0,Number((k==="hp"?state.hpPotions:state.mpPotions)?.[t])||0)}
  if(cat==="gear")return $("giftItemSelect").value?1:0;
  return 999;
}
function updateGiftStockHint(){$("giftStockHint").textContent=`คงเหลือในกระเป๋า: ${getGiftAvailableStock().toLocaleString()}`}
function syncGiftFormUI(){
  const cat=$("giftCategory").value,itemWrap=$("giftItemWrap"),itemSel=$("giftItemSelect"),amtWrap=$("giftAmountWrap"),quickBtns=$("giftQuickBtns");
  itemSel.replaceChildren();
  if(cat==="gem"){itemWrap.classList.remove("hidden");amtWrap.classList.remove("hidden");quickBtns.classList.add("hidden");for(const [id,g] of Object.entries(GEM_TYPES)){const opt=document.createElement("option");opt.value=id;opt.textContent=`💎 ${g.name} (มี ${mapGemInventory[id]||0})`;itemSel.append(opt)}$("giftAmount").value="1"}
  else if(cat==="meso"){itemWrap.classList.add("hidden");amtWrap.classList.remove("hidden");quickBtns.classList.remove("hidden");$("giftAmount").value=String(Math.min(5000,getGiftAvailableStock()||5000))}
  else if(cat==="potion"){
    itemWrap.classList.remove("hidden");amtWrap.classList.remove("hidden");quickBtns.classList.add("hidden");
    for(const k of ["hp","mp"])for(const t of ["s","m","l","xl"]){const c=Number((k==="hp"?state.hpPotions:state.mpPotions)?.[t])||0;const opt=document.createElement("option");opt.value=`${k}:${t}`;opt.textContent=`${k==="hp"?"❤️ HP":"💙 MP"} ${POTION_TIERS[t].label} (มี ${c})`;itemSel.append(opt)}
    $("giftAmount").value="1";
  }else if(cat==="gear"){
    itemWrap.classList.remove("hidden");amtWrap.classList.add("hidden");
    if(!ownedGear.length)itemSel.innerHTML='<option value="">ไม่มีอุปกรณ์ในกระเป๋า</option>';
    else for(const gid of ownedGear){const g=GEAR_ITEMS[gid];if(!g)continue;const plus=getGearPlus(gid),opt=document.createElement("option");opt.value=gid;opt.textContent=`${g.icon} ${g.name}${plus>0?` +${plus}`:""}${equippedGear[g.slot]===gid?" (ใส่อยู่)":""}`;itemSel.append(opt)}
  }else{itemWrap.classList.remove("hidden");amtWrap.classList.add("hidden");itemSel.innerHTML='<option value="exp100">🚀 บัฟ EXP x100 (24 ชม.)</option><option value="vip_7">💎 VIP 7 วัน (ขั้น 3)</option><option value="vip_30">💎 VIP 30 วัน (ขั้น 5)</option>'}
  updateGiftStockHint();
}
function openGiftModal(player){if(!admin)return;if(!Array.from($("giftCategory").options).some(o=>o.value==="gem")){const opt=document.createElement("option");opt.value="gem";opt.className="admin-only-opt";opt.textContent="💎 อัญมณี (เฉพาะ GM)";$("giftCategory").append(opt)}giftTarget=player;$("giftTargetLabel").textContent=`ผู้รับ: ${player.name} (${player.uid.slice(0,6)}...)`;$("giftStatus").textContent="";$("giftCategory").querySelectorAll(".admin-only-opt").forEach(opt=>opt.hidden=!admin);$("giftCategory").value="meso";syncGiftFormUI();$("giftModal").classList.remove("hidden")}
$("closeGiftModal").onclick=()=>{giftTarget=null;$("giftModal").classList.add("hidden")};
$("giftCategory").onchange=syncGiftFormUI;$("giftItemSelect").onchange=updateGiftStockHint;
document.querySelectorAll(".gift-qbtn").forEach(btn=>btn.onclick=()=>{const stock=getGiftAvailableStock(),q=btn.dataset.qadd;$("giftAmount").value=q==="max"?String(Math.max(1,stock)):String(Math.min(stock||999999999,(Number($("giftAmount").value)||0)+Number(q)))});
$("confirmSendGiftBtn").onclick=async()=>{
  if(!user||!admin||!giftTarget){if(!admin)toast("เฉพาะ GM เท่านั้นที่แจกของขวัญได้");return}
  const cat=$("giftCategory").value,itemVal=$("giftItemSelect").value,amount=(cat==="gear"||cat==="admin_buff")?1:Math.floor(Number($("giftAmount").value));
  let payload=null,feedLabel="",giftCommitted=false;
  const inventoryBefore={
    mesos:state.mesos,hpPotions:{...state.hpPotions},mpPotions:{...state.mpPotions},
    mapGemInventory:{...mapGemInventory},ownedGear:[...ownedGear],equippedGear:{...equippedGear},
    gearEnhance:{...gearEnhance},maxHp:state.maxHp,maxMp:state.maxMp,hp:state.hp,mp:state.mp
  };
  try{
    if(!Number.isSafeInteger(amount)||amount<1||amount>100000000)throw Error("จำนวนของขวัญต้องอยู่ระหว่าง 1 ถึง 100,000,000");
    if(cat==="gem"){if(!admin)throw Error("เฉพาะ GM");if(!GEM_TYPES[itemVal])throw Error("ไม่พบชนิดอัญมณี");if(!Number.isSafeInteger(amount)||amount<1||(mapGemInventory[itemVal]||0)<amount)throw Error("จำนวนอัญมณีไม่ถูกต้องหรือมีไม่พอ");mapGemInventory[itemVal]-=amount;payload={kind:"map_gem",gemId:itemVal,amount};feedLabel=`💎 ${GEM_TYPES[itemVal].name} ×${amount}`}
    else if(cat==="meso"){if(state.mesos<amount)throw Error("Meso ไม่พอ");state.mesos-=amount;payload={kind:"meso",amount};feedLabel=`🪙 ${amount.toLocaleString()} Meso`}
    else if(cat==="potion"){const [k,t]=itemVal.split(":");const bag=k==="hp"?state.hpPotions:state.mpPotions;if((bag?.[t]||0)<amount)throw Error("ยาไม่พอ");bag[t]-=amount;payload={kind:`${k}_potion`,tier:t,amount};feedLabel=`${k==="hp"?"❤️ HP":"💙 MP"} (${POTION_TIERS[t].label}) x${amount}`}
    else if(cat==="gear"){const g=GEAR_ITEMS[itemVal];if(!g||!ownedGear.includes(itemVal))throw Error("ไม่พบอุปกรณ์");const st=getEnhancedStats(g);if(equippedGear[g.slot]===itemVal){equippedGear[g.slot]=null;state.maxHp=Math.max(120,state.maxHp-st.hpBonus);state.maxMp=Math.max(60,state.maxMp-st.mpBonus);state.hp=Math.min(state.hp,state.maxHp);state.mp=Math.min(state.mp,state.maxMp)}ownedGear=ownedGear.filter(id=>id!==itemVal);delete gearEnhance[itemVal];payload={kind:"gear",gearId:itemVal,amount:1};feedLabel=`${g.icon} ${g.name}`}
    else{if(!admin)throw Error("เฉพาะแอดมิน");payload={kind:itemVal,amount:1};feedLabel=itemVal==="exp100"?"🚀 EXP x100":itemVal==="vip_7"?"💎 VIP 7 วัน (ขั้น 3)":"💎 VIP 30 วัน (ขั้น 5)"}
    // Commit the gift, GM inventory deduction and entitlement together.
    // Re-read the recipient inside a transaction to avoid lost VIP/EXP extensions.
    const giftItemsRef=collection(db,"gifts",giftTarget.uid,"items");
    const giftRefs=[];
    let remaining=payload.kind==="meso"?payload.amount:1;
    while(remaining>0){
      const part=payload.kind==="meso"?Math.min(5000000,remaining):payload.amount;
      giftRefs.push({ref:doc(giftItemsRef),amount:part});
      remaining-=part;
    }

    const senderRef=doc(db,"users",user.uid);
    const recipientRef=(payload.kind==="exp100"||payload.kind==="vip_7"||payload.kind==="vip_30")
      ?doc(db,"users",giftTarget.uid):null;
    await runTransaction(db,async(tx)=>{
      let recipientData=null;
      if(recipientRef){
        const recipientSnap=await tx.get(recipientRef);
        if(!recipientSnap.exists())throw Error("ไม่พบข้อมูลผู้รับ");
        recipientData=recipientSnap.data()||{};
      }

      for(const item of giftRefs){
        tx.set(item.ref,{
          fromUid:user.uid,fromName:getTownDisplayName(),
          ...payload,amount:item.amount,claimed:false,createdAt:serverTimestamp()
        });
      }

      tx.set(senderRef,{
        mesos:state.mesos,
        hpPotions:state.hpPotions,
        mpPotions:state.mpPotions,
        mapGemInventory,
        ownedGear,
        equippedGear,
        gearEnhance,
        maxHp:state.maxHp,
        maxMp:state.maxMp,
        hp:state.hp,
        mp:state.mp
      },{merge:true});

      if(payload.kind==="exp100"){
        const currentUntil=Number(recipientData.exp100Until)||0;
        tx.set(recipientRef,{
          exp100Until:Math.max(Date.now(),currentUntil)+EXP100_GIFT_MS,
          exp100GiftAt:serverTimestamp()
        },{merge:true});
      }else if(payload.kind==="vip_7"||payload.kind==="vip_30"){
        const days=payload.kind==="vip_30"?30:7;
        const tier=payload.kind==="vip_30"?5:3;
        tx.set(recipientRef,{
          vipTier:Number(recipientData.vipUntil)>Date.now()
            ?Math.max(Number(recipientData.vipTier)||0,tier):tier,
          vipUntil:Math.max(Date.now(),Number(recipientData.vipUntil)||0)+days*86400000,
          vipPlan:String(days),
          vipUpdatedAt:serverTimestamp()
        },{merge:true});
      }
    });
    giftCommitted=true;
    await save(true);ui(true);audioFx.playSfx("gift");pushFeed(`🎁 ส่ง ${feedLabel} ให้ ${giftTarget.name}`,"#fde047","#f59e0b");$("giftStatus").textContent="ส่งของขวัญเรียบร้อย!";toast(`ส่ง ${feedLabel} ให้ ${giftTarget.name} แล้ว`);setTimeout(()=>$("giftModal").classList.add("hidden"),600);
  }catch(e){
    if(!giftCommitted){
      state.mesos=inventoryBefore.mesos;
      state.hpPotions=inventoryBefore.hpPotions;state.mpPotions=inventoryBefore.mpPotions;
      mapGemInventory=inventoryBefore.mapGemInventory;
      ownedGear=inventoryBefore.ownedGear;equippedGear=inventoryBefore.equippedGear;
      gearEnhance=inventoryBefore.gearEnhance;
      state.maxHp=inventoryBefore.maxHp;state.maxMp=inventoryBefore.maxMp;
      state.hp=inventoryBefore.hp;state.mp=inventoryBefore.mp;
    }
    ui(true);$("giftStatus").textContent="ส่งไม่สำเร็จ: "+(e?.message||e)
  }
};

async function claimPendingGifts(){
  if(!user||claimingGifts)return;
  claimingGifts=true;
  try{
    const snap=await getDocs(query(
      collection(db,"gifts",user.uid,"items"),
      where("claimed","==",false),
      limit(25)
    ));
    if(snap.empty)return;

    const userRef=doc(db,"users",user.uid);
    const result=await runTransaction(db,async(tx)=>{
      const userSnap=await tx.get(userRef);
      if(!userSnap.exists())throw Error("ไม่พบข้อมูลผู้เล่น");
      const giftSnaps=await Promise.all(snap.docs.map(d=>tx.get(d.ref)));
      const profile=userSnap.data()||{};
      const currentVipTier=Math.max(0,Math.min(7,Number(profile.vipTier)||0));
      const currentVipUntil=Number(profile.vipUntil)||0;
      const currentExp100Until=Number(profile.exp100Until)||0;
      const gems=normalizeGemInventory(profile.mapGemInventory);
      const hp=normalizePotions(profile.hpPotions);
      const mp=normalizePotions(profile.mpPotions);
      const gear=Array.isArray(profile.ownedGear)?profile.ownedGear.filter(id=>GEAR_ITEMS[id]):[];
      let mesos=Math.max(0,Number(profile.mesos)||0);
      let addedMeso=0,claimedCount=0,inventoryChanged=false;
      const claimed=[];

      for(let i=0;i<giftSnaps.length;i++){
        const giftSnap=giftSnaps[i];
        if(!giftSnap.exists())continue;
        const g=giftSnap.data()||{};
        if(g.claimed!==false)continue;
        const amount=Math.max(1,Math.floor(Number(g.amount)||1));
        if(!Number.isSafeInteger(amount))continue;

        if(g.kind==="map_gem"){
          if(!GEM_TYPES[g.gemId])continue;
          gems[g.gemId]=(gems[g.gemId]||0)+amount;
          inventoryChanged=true;
        }else if(g.kind==="meso"){
          // Firestore Rules currently limit a player's Meso increase to 5,000,000 per update.
          if(addedMeso+amount>5000000)continue;
          mesos+=amount;addedMeso+=amount;inventoryChanged=true;
        }else if(g.kind==="hp_potion"||g.kind==="mp_potion"){
          if(!POTION_TIERS[g.tier])continue;
          const bag=g.kind==="hp_potion"?hp:mp;
          bag[g.tier]=(bag[g.tier]||0)+amount;
          inventoryChanged=true;
        }else if(g.kind==="gear"){
          const item=GEAR_ITEMS[g.gearId];
          if(!item)continue;
          if(!gear.includes(item.id))gear.push(item.id);
          else{
            if(addedMeso+50000>5000000)continue;
            mesos+=50000;addedMeso+=50000;inventoryChanged=true;
          }
          inventoryChanged=true;
        }else if(g.kind!=="exp100"&&g.kind!=="vip_7"&&g.kind!=="vip_30"){
          continue;
        }

        claimed.push(giftSnap.ref);
        claimedCount++;
      }

      if(!claimedCount)return {claimedCount:0,gems,hp,mp,gear,mesos,claimed:[],vipTier:currentVipTier,vipUntil:currentVipUntil,exp100Until:currentExp100Until};

      // Update player inventory and mark gifts claimed in one transaction:
      // either both succeed, or neither does.
      if(inventoryChanged){
        tx.update(userRef,{
          mapGemInventory:gems,
          mesos,
          hpPotions:hp,
          mpPotions:mp,
          ownedGear:gear
        });
      }
      for(const ref of claimed){
        tx.update(ref,{claimed:true,claimedAt:serverTimestamp()});
      }
      return {claimedCount,gems,hp,mp,gear,mesos,claimed,vipTier:currentVipTier,vipUntil:currentVipUntil,exp100Until:currentExp100Until};
    });

    if(result.claimedCount>0){
      mapGemInventory=result.gems;
      state.mesos=result.mesos;
      state.hpPotions=result.hp;
      state.mpPotions=result.mp;
      ownedGear=result.gear;
      vipTier=result.vipTier;
      vipUntil=result.vipUntil;
      exp100Until=result.exp100Until;
      for(const ref of result.claimed){
        const gift=snap.docs.find(d=>d.ref.path===ref.path)?.data()||{};
        const fromName=gift.fromName||"GM";
        if(gift.kind==="map_gem"&&GEM_TYPES[gift.gemId]){
          const g=GEM_TYPES[gift.gemId];
          pushFeed(`🎁 รับ ${g.name} ×${gift.amount} จาก ${fromName}`,g.color,g.color);
        }else if(gift.kind==="meso"){
          pushFeed(`🎁 รับ +${Number(gift.amount||0).toLocaleString()} Meso จาก ${fromName}`,"#fef08a","#f59e0b");
        }else if(gift.kind==="hp_potion"||gift.kind==="mp_potion"){
          const label=gift.kind==="hp_potion"?"❤️ HP":"💙 MP";
          pushFeed(`🎁 รับ ${label} (${POTION_TIERS[gift.tier]?.label||gift.tier}) ×${gift.amount} จาก ${fromName}`,"#4ade80","#22c55e");
        }else if(gift.kind==="gear"){
          const item=GEAR_ITEMS[gift.gearId];
          pushFeed(item?`🎁 รับ ${item.icon} ${item.name} จาก ${fromName}`:`🎁 รับของขวัญจาก ${fromName}`,"#e879f9","#c084fc");
        }else if(gift.kind==="exp100"){
          pushFeed(`🎁 รับสิทธิ์ EXP x100 จาก ${fromName}`,"#34d399","#10b981");
        }else if(gift.kind==="vip_7"||gift.kind==="vip_30"){
          pushFeed(`🎁 รับสิทธิ์ VIP ${gift.kind==="vip_30"?30:7} วันจาก ${fromName}`,"#fde047","#f59e0b");
        }
      }
      ui(true);
      audioFx.playSfx("gift");
      toast(`🎁 รับของขวัญแล้ว ${result.claimedCount} รายการ!`);
    }
  }catch(e){
    console.warn("claimPendingGifts:",e?.message||e);
  }finally{
    claimingGifts=false;
  }
}

async function syncPublicPlayerProfile(online=true){
  if(!user)return;
  const ref=doc(db,"public_players",user.uid);
  const townOffsetY=currentMap?.isTown?Math.max(-420,Math.min(0,Math.round((state.y+66)-groundY()))):0;
  const payload={nickname:getTownDisplayName(),gender:playerGender,classId:playerClass,element:playerElem,level:Math.min(MAX_LEVEL,state.level),mapId:currentMap.id,townX:Math.max(0,Math.min(10000,Math.round(state.x))),townFace:state.face===-1?-1:1,townOffsetY,online:Boolean(online),isGM:Boolean(admin),lastSeen:serverTimestamp(),updatedAt:serverTimestamp()};
  try{const snap=await getDoc(ref);if(!snap.exists())payload.createdAt=serverTimestamp()}catch(_){}
  await setDoc(ref,payload,{merge:true});
}
async function touchPresence(online=true){
  if(!user)return;
  const townOffsetY=currentMap?.isTown?Math.round((state.y+66)-groundY()):0;
  try{await setDoc(doc(db,"users",user.uid),{nickname:getTownDisplayName(),gender:playerGender,classId:playerClass,element:playerElem,level:Math.min(MAX_LEVEL,state.level),mapId:currentMap.id,townX:Math.round(state.x),townFace:state.face,townOffsetY,online:Boolean(online),lastSeen:serverTimestamp(),updatedAt:serverTimestamp()},{merge:true})}catch(_){}
  try{await syncPublicPlayerProfile(online)}catch(error){console.warn("Public roster sync failed:",error?.message||error)}
}
function startPresenceLoop(){stopPresenceLoop();touchPresence(true);presenceTimer=setInterval(()=>{if(user&&!document.hidden){touchPresence(true);refreshPlayersRoster(true)}},45000)}
function stopPresenceLoop(){if(presenceTimer){clearInterval(presenceTimer);presenceTimer=null}}

async function refreshPlayersRoster(silent=true){
  if(!user)return;
  await claimPendingGifts();
  const listEl=$("playersList"),sumEl=$("playersSummary"),noteEl=$("playersNote");
  try{
    const snap=await getDocs(query(collection(db,"public_players"),orderBy("lastSeen","desc"),limit(40)));
    const now=Date.now(),rows=[];
    for(const d of snap.docs){
      const data=d.data()||{},seenMs=toMillis(data.lastSeen)||toMillis(data.updatedAt),createdMs=toMillis(data.createdAt);
      const isOnline=Boolean(data.online)&&(now-seenMs<ONLINE_WINDOW_MS);
      const isNew=createdMs>0&&(now-createdMs<NEW_PLAYER_WINDOW_MS);
      rows.push({uid:d.id,name:data.nickname||(data.email?data.email.split("@")[0]:`Guest-${d.id.slice(0,5)}`),gender:data.gender==="female"?"female":"male",isGM:Boolean(data.isGM),level:Number(data.level)||1,classId:data.classId||"warrior",element:data.element||"fire",mapId:data.mapId||"henesys",seenMs,isOnline,isNew});
    }
    const currentIds=new Set(rows.map(r=>r.uid));
    if(!firstRosterFetch)for(const r of rows)if(r.uid!==user.uid&&!knownPlayerIds.has(r.uid)&&r.isNew)pushFeed(`🆕 ผู้เล่นใหม่ ${r.name} (LV.${r.level})`,"#67e8f9","#06b6d4");
    knownPlayerIds=currentIds;firstRosterFetch=false;
    const onlineRows=rows.filter(r=>r.isOnline);onlineCount=onlineRows.length;
    if(!currentMap?.isTown&&$("onlineBadge"))$("onlineBadge").textContent=String(onlineCount);
    if(sumEl)sumEl.textContent=onlineCount>0?`กำลังออนไลน์ ${onlineCount} คน`:"ไม่มีผู้เล่นออนไลน์ในขณะนี้";
    if(noteEl)noteEl.textContent=admin?"แสดงผู้เล่นออนไลน์ • GM สามารถกดแจกของขวัญได้":"แสดงรายชื่อผู้เล่นที่ออนไลน์อยู่";
    if(listEl){
      listEl.replaceChildren();
      if(!onlineRows.length){const empty=document.createElement("div");empty.className="text-slate-400 text-center py-4";empty.textContent="ยังไม่มีผู้เล่นออนไลน์ตอนนี้";listEl.append(empty)}
      else for(const r of onlineRows){
        const cls=CLASSES[r.classId]||CLASSES.warrior,el=ELEMENTS[r.element]||ELEMENTS.fire,mp=MAPS.find(m=>m.id===r.mapId)||MAPS[1],isMe=r.uid===user.uid;
        const card=document.createElement("div");card.className="rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2.5 flex items-center justify-between gap-2";
        const rank=r.isGM?"👑 GM":getNobleTitle(r.level,r.gender),rankColor=getNobleColor(r.level,r.isGM);
        const info=document.createElement("div");info.className="min-w-0";
        const heading=document.createElement("div");heading.className="font-bold text-white truncate flex items-center gap-1.5";
        const dot=document.createElement("span");dot.className="inline-block w-2 h-2 rounded-full shrink-0 bg-emerald-400 shadow-[0_0_8px_#34d399]";
        const rankEl=document.createElement("span");rankEl.className=r.isGM?"gm-rgb-badge font-black shrink-0":"font-black shrink-0";rankEl.style.color=r.isGM?"":rankColor;rankEl.textContent=rank;
        const nameEl=document.createElement("span");nameEl.className="truncate";nameEl.textContent=r.name;
        heading.append(dot,rankEl,nameEl);
        if(isMe){const me=document.createElement("span");me.className="text-[10px] text-amber-300";me.textContent="(คุณ)";heading.append(me)}
        if(r.isNew){const fresh=document.createElement("span");fresh.className="px-1.5 py-0.2 rounded bg-cyan-500/25 text-cyan-200 border border-cyan-400/40 text-[9px] shrink-0";fresh.textContent="ใหม่";heading.append(fresh)}
        const details=document.createElement("div");details.className="text-[10px] text-slate-300 truncate";details.textContent=cls.icon+" "+cls.short+" • "+el.icon+" "+el.name+" • "+mp.name+" • LV."+r.level;
        info.append(heading,details);card.append(info);
        const right=document.createElement("div");right.className="flex items-center gap-2 shrink-0";
        const onlineLabel=document.createElement("div");onlineLabel.className="text-[10px] font-bold text-emerald-300";onlineLabel.textContent="ONLINE";right.append(onlineLabel);
        if(admin){const giftBtn=document.createElement("button");giftBtn.type="button";giftBtn.className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] shrink-0";giftBtn.textContent="🎁 แจกของขวัญ";giftBtn.onclick=()=>openGiftModal(r);right.append(giftBtn)}
        card.append(right);listEl.append(card);
      }
    }
  }catch(_){if(sumEl)sumEl.textContent="อ่านรายชื่อไม่ได้ (ตรวจ Firestore Rules)";if(!silent)toast("โหลดรายชื่อไม่สำเร็จ")}
}
$("playersBtn").onclick=async()=>{$("playersModal").classList.remove("hidden");await refreshPlayersRoster(false)};
$("refreshPlayersBtn").onclick=()=>refreshPlayersRoster(false);
$("closePlayersModal").onclick=()=>$("playersModal").classList.add("hidden");

async function requestWakeLock(){if(!("wakeLock" in navigator)||document.hidden)return;try{if(wakeLock&&!wakeLock.released)return;wakeLock=await navigator.wakeLock.request("screen");wakeLock.addEventListener("release",()=>{wakeLock=null})}catch(_){}}
async function releaseWakeLock(){try{if(wakeLock&&!wakeLock.released)await wakeLock.release()}catch(_){}wakeLock=null}
function syncFullscreenUi(){const active=Boolean(document.fullscreenElement),btn=$("fsBtn");if(btn){btn.textContent=active?"🗗 ออกเต็มจอ":"⛶ เต็มจอ";btn.classList.toggle("bg-emerald-500",active);btn.classList.toggle("text-slate-950",active)}if(active)requestWakeLock();else if(!auto)releaseWakeLock()}
$("fsBtn").onclick=async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen({navigationUI:"hide"});await requestWakeLock();toast("เปิดโหมดเต็มจอ + กันจอพักแล้ว")}else{await document.exitFullscreen();if(!auto)await releaseWakeLock();toast("ออกจากโหมดเต็มจอแล้ว")}}catch(_){await requestWakeLock();toast(wakeLock?"อุปกรณ์ไม่รองรับเต็มจอ แต่เปิดกันจอพักให้แล้ว":"เบราว์เซอร์นี้ไม่รองรับโหมดเต็มจอ")}syncFullscreenUi()};
document.addEventListener("fullscreenchange",syncFullscreenUi);
document.addEventListener("visibilitychange",()=>{
  town.onVisibilityChange();
  if(!document.hidden){if(document.fullscreenElement||auto)requestWakeLock();if(user){touchPresence(true);claimPendingGifts();refreshPlayersRoster(true)}}
});
window.addEventListener("pagehide",()=>{if(user){town.stop(true);touchPresence(false)}});

function trimFxBuffers(){if(drops.length>MAX_DROPS)drops.splice(0,drops.length-MAX_DROPS);if(particles.length>MAX_PARTICLES)particles.splice(0,particles.length-MAX_PARTICLES);if(texts.length>MAX_TEXTS)texts.splice(0,texts.length-MAX_TEXTS)}
function syncBossHudOffset(){const hud=$("hud"),bossHud=$("bossHud"),toastEl=$("toast"),feedEl=$("lootFeed");if(!hud)return;const bottom=Math.ceil(hud.getBoundingClientRect().bottom)+6;if(bossHud)bossHud.style.top=bottom+"px";const bossVisible=bossHud&&!bossHud.classList.contains("hidden");if(feedEl)feedEl.style.top=(bottom+(bossVisible?58:8))+"px";if(toastEl)toastEl.style.top=(bottom+(bossVisible?62:4))+"px"}
function hideBossAlert(){clearTimeout(bossAlertTimer);bossAlertTimer=null;const box=$("bossAlert");if(!box)return;box.classList.remove("show");box.classList.add("hidden","force-hide");box.style.display="none"}

function showBossAlert(mob){
  if(currentMap?.isTown||!mob||(mob.rank!=="boss"&&mob.rank!=="mini"))return;
  const isBoss=mob.rank==="boss",el=ELEMENTS[mob.elem]||ELEMENTS.fire,box=$("bossAlert");
  $("bossAlertTag").textContent=isBoss?"BOSS ALERT":"MINI BOSS";
  $("bossAlertTag").className="px-3 py-0.5 rounded-full text-[10px] font-extrabold tracking-[0.22em] uppercase mb-1 "+(isBoss?"bg-amber-400 text-slate-950":"bg-pink-400 text-slate-950");
  $("bossAlertTitle").textContent=(isBoss?"👑 ":"⚔️ ")+mob.name+" ปรากฏตัว!";
  $("bossAlertTitle").className="text-xl sm:text-4xl font-extrabold drop-shadow-[0_3px_12px_rgba(0,0,0,.9)] "+(isBoss?"text-amber-200":"text-pink-200");
  $("bossAlertSub").textContent=`ธาตุประจำตัว: ${el.icon} ${el.name} • ${isBoss?"บอสยักษ์! ดรอปยาและ Meso มหาศาล":"มินิบอส! โบนัส EXP และ Meso พิเศษ"}`;
  box.classList.remove("hidden","force-hide","show");box.style.display="";void box.offsetWidth;box.classList.add("show");
  state.shake=Math.max(state.shake,isBoss?11:6);
  if(isBoss)audioFx.playSfx("bossAlert");
  clearTimeout(bossAlertTimer);bossAlertTimer=setTimeout(()=>hideBossAlert(),3100);
}
if($("bossAlert"))$("bossAlert").addEventListener("animationend",()=>hideBossAlert());

function getPotionTierForLevel(lv=state.level){return lv>=96?"xl":lv>=71?"l":lv>=46?"m":"s"}
function getMobPotionTier(mob,map){if(mob?.tier&&POTION_TIERS[mob.tier])return mob.tier;if(mob?.type&&MOB_TIER_MAP[mob.type])return MOB_TIER_MAP[mob.type];return map?.tier||"s"}
function totalPotions(bag){return Object.values(bag||{}).reduce((a,b)=>a+(Number(b)||0),0)}
function formatPotionCounts(bag){const order=["xl","l","m","s"];const parts=order.filter(k=>(bag[k]||0)>0).map(k=>`${POTION_TIERS[k].label}:${bag[k]}`);return parts.length?parts.join(" "):"0"}
function pickBestPotionTier(bag,preferredTier){const order=["xl","l","m","s"],start=Math.max(0,order.indexOf(preferredTier));for(let i=start;i<order.length;i++){const k=order[i];if((bag[k]||0)>0)return k}for(let i=start-1;i>=0;i--){const k=order[i];if((bag[k]||0)>0)return k}return null}

function setAuthBusy(busy,msg=""){authBusy=busy;for(const id of ["google","facebookLogin","guestSignIn","signIn","register","submitRegister"]){const el=$(id);if(el)el.disabled=busy}if(msg)$("loginError").textContent=msg}
function formatAuthError(e){return AUTH_ERRORS[e?.code]||e?.message||"เกิดข้อผิดพลาดในการเข้าสู่ระบบ"}

const shareBannerImg=new Image();shareBannerImg.src="share-banner.jpg";
function buildShareCardCanvas(){
  const c=document.createElement("canvas");c.width=1080;c.height=600;const g=c.getContext("2d");
  const bg=g.createLinearGradient(0,0,c.width,c.height);bg.addColorStop(0,currentMap.sky1);bg.addColorStop(0.55,"#0f172a");bg.addColorStop(1,"#020617");
  g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  if(shareBannerImg.complete&&shareBannerImg.naturalWidth>0){const scale=Math.max(c.width/shareBannerImg.naturalWidth,c.height/shareBannerImg.naturalHeight);const w=shareBannerImg.naturalWidth*scale,h=shareBannerImg.naturalHeight*scale;g.globalAlpha=0.72;g.drawImage(shareBannerImg,(c.width-w)/2,(c.height-h)/2,w,h);g.globalAlpha=1}
  g.fillStyle="rgba(2, 6, 23, 0.48)";g.fillRect(0,0,c.width,c.height);
  g.strokeStyle="rgba(251, 191, 36, 0.75)";g.lineWidth=6;g.strokeRect(26,26,c.width-52,c.height-52);
  g.fillStyle="#fde047";g.font="800 58px Kanit,sans-serif";g.fillText("MapleStory Mini",68,130);
  const cls=CLASSES[playerClass]||CLASSES.warrior;
  g.fillStyle="#67e8f9";g.font="700 32px Kanit,sans-serif";g.fillText(`${currentMap.name}  •  ${cls.icon} ${cls.name}  •  LV.${state.level}  •  🪙 ${state.mesos.toLocaleString()}`,68,195);
  return c;
}
function attachSnapshotFallback(){const snap=$("shareSnapshot");if(!snap)return;snap.onerror=()=>{try{const fallback=buildShareCardCanvas().toDataURL("image/jpeg",0.72);snap.onerror=null;snap.src=fallback}catch(_){snap.classList.add("hidden")}}}
attachSnapshotFallback();

const getElemMultiplier=(atkElem,defElem)=>{const e=ELEMENTS[atkElem];if(!e||!defElem)return 1;if(e.beats===defElem)return 1.15;if(e.weak===defElem)return 0.75;return 1};
const getRecommendedMapForLevel=(lv=state.level)=>{let chosen=MAPS[1];for(const m of MAPS){if(!m.isTown&&lv>=m.minLv)chosen=m}return chosen};
const activeVipTier=()=>getActiveVipTier({vipTier,vipUntil});
const hasVip=()=>activeVipTier()>0||(vipUntil>9e12&&vipTier>0);
const canGod=()=>admin&&godMode;
const canExp100=()=>admin&&exp100Mode;
const hasExp100Gift=()=>exp100Until>Date.now()||exp100Until>9e12;
const canEnterMap=(map)=>Boolean(map?.isTown)||canGod()||state.level>=(map.reqLv??map.minLv);
function formatExp100GiftRem(){if(!hasExp100Gift())return"";const remMs=Math.max(0,exp100Until-Date.now());const h=Math.floor(remMs/3600000),m=Math.max(1,Math.ceil((remMs%3600000)/60000));return`${h}ชม.${m}น.`}
function formatVipStatus(){
  const tier=activeVipTier(),perk=VIP_PERKS[tier]||VIP_PERKS[0];
  if(vipUntil>9e12)return`สถานะ: VIP ตลอดชีพ • ขั้น ${tier} (EXP x${perk.expMult}) 💎`;
  if(vipUntil>Date.now()){
    const remMs=vipUntil-Date.now();
    const hours=Math.floor(remMs/3600000);
    const mins=Math.max(1,Math.ceil((remMs%3600000)/60000));
    return`สถานะ: VIP ขั้น ${tier} (EXP x${perk.expMult})${trialVipGranted?" (ทดลอง 24 ชม.)":""} • เหลือ ${hours} ชม. ${mins} นาที`;
  }
  return trialVipGranted?"สถานะ: หมดเวลา VIP ทดลอง 24 ชม. แล้ว (ขั้น 0)":"สถานะ: ยังไม่เป็น VIP (ขั้น 0)";
}
function renderVipModalPerks(){
  const tier=activeVipTier(),perk=VIP_PERKS[tier]||VIP_PERKS[0];
  const sum=$("vipPerkSummary");
  if(sum){
    sum.innerHTML=`บัฟปัจจุบัน (ขั้น ${tier}): EXP <b>x${perk.expMult}</b> • ดรอป <b>x${perk.dropMult.toFixed(2)}</b> • Meso <b>x${perk.mesoMult.toFixed(2)}</b> • ATK <b>x${perk.atkMult.toFixed(2)}</b><br>Crit <b>+${Math.round(perk.critAdd*100)}%</b> • สะท้อน <b>+${Math.round(perk.reflectAdd*100)}%</b> • รัศมีดูด <b>+${perk.pickupRadiusAdd}px</b> • เอฟเฟกต์อัลติคริ: <b>${perk.critUltFx?"มี":"-"}</b> • กันตกขั้นฟรี(+8↑): <b>${perk.enhanceGuard?"มี":"-"}</b>`;
  }
  const tbl=$("vipTierTable");
  if(tbl){
    tbl.replaceChildren();
    for(let t=0;t<=7;t++){
      const p=VIP_PERKS[t],isCur=t===tier;
      const row=document.createElement("div");
      row.className="flex items-center justify-between rounded-lg px-2 py-1 border "+(isCur?"bg-amber-500/20 border-amber-400 text-amber-200 font-bold":"bg-slate-900/70 border-slate-800 text-slate-300");
      row.innerHTML=`<span>ขั้น ${t}</span><span>EXP x${p.expMult} • ATK x${p.atkMult.toFixed(2)} • Meso x${p.mesoMult.toFixed(2)} • Drop x${p.dropMult.toFixed(2)}</span>`;
      tbl.append(row);
    }
  }
}

function applyHudCollapse(){const mobile=innerWidth<640;$("hudStats").classList.toggle("collapsed",mobile&&hudCollapsed);$("toggleHud").classList.toggle("bg-amber-500/20",mobile&&!hudCollapsed);$("toggleHud").classList.toggle("border-amber-400",mobile&&!hudCollapsed);requestAnimationFrame(syncBossHudOffset)}
function resize(){const prevGround=groundY(),dpr=Math.min(2,devicePixelRatio||1);canvas.width=innerWidth*dpr;canvas.height=innerHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);if(state.grounded||state.y===0)state.y=groundY()-66;else state.y+=groundY()-prevGround;for(const d of drops){if(d.grounded)d.y=groundY()-14}bgKey="";applyHudCollapse()}
addEventListener("resize",resize);state.y=groundY()-66;resize();
$("toggleHud").onclick=()=>{hudCollapsed=!hudCollapsed;applyHudCollapse()};

function toast(s){syncBossHudOffset();$("toast").textContent=s;$("toast").style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").style.opacity=0,2500)}
function addText(x,y,t,c="#fde047",opts={}){
  const isUlt=Boolean(opts.ult);
  const isCrit=Boolean(opts.crit);
  const kind=opts.kind||(isUlt?"ult":isCrit?"crit":"normal");
  const life=opts.life||(isUlt?0.9:isCrit?0.8:0.65);
  texts.push({
    x:x+(Math.random()-0.5)*14,
    y,
    t,
    c,
    kind,
    ult:isUlt,
    crit:isCrit,
    big:Boolean(opts.big||isCrit||isUlt),
    center:false,
    life,
    maxLife:life,
    vy:isUlt?-28:isCrit?-24:-18
  });
  trimFxBuffers();
}

function spawnBurst(x,y,color="#fde047",count=8){const capped=canGod()?Math.min(count,5):count;for(let i=0;i<capped;i++){const ang=(Math.PI*2*i)/capped+(Math.random()-.5)*.5,spd=70+Math.random()*130;particles.push({x,y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-60,r:2.5+Math.random()*2.5,color,life:.45+Math.random()*.25})}trimFxBuffers()}
function spawnRgbEquipBurst(item){const cx=state.x+20,cy=state.y+34;equipFlashTimer=0.75;equipFlashHue=(performance.now()*0.2)%360;for(let i=0;i<18;i++){const ang=(Math.PI*2*i)/18,spd=110+(i%3)*55,hue=(equipFlashHue+i*20)%360;particles.push({x:cx,y:cy,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-40,r:3.5+(i%2)*1.5,color:`hsl(${hue.toFixed(0)}, 98%, 62%)`,life:0.65})}trimFxBuffers();pushFeed(`✨ สวมใส่ ${item.name}`,`hsl(${equipFlashHue.toFixed(0)}, 98%, 68%)`,"#f472b6");state.shake=Math.max(state.shake,4.5)}
function syncGodButton(){const b=$("godBtn");if(b){b.textContent=godMode?"ON":"OFF";b.className="px-3 py-1.5 rounded-lg text-xs font-extrabold "+(godMode?"bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,.8)]":"bg-slate-700 text-slate-200")}const e=$("exp100Btn");if(e){e.textContent=exp100Mode?"ON":"OFF";e.className="px-3 py-1.5 rounded-lg text-xs font-extrabold "+(exp100Mode?"bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,.8)]":"bg-slate-700 text-slate-200")}}
function initAmbientParticles(){ambientParticles=[];const count=currentMap.prop==="snow"?42:currentMap.prop==="dragon"?26:16;for(let i=0;i<count;i++)ambientParticles.push({x:Math.random()*2800,y:Math.random()*Math.max(400,innerHeight),r:1.5+Math.random()*2.6,spdX:(Math.random()-.5)*28,spdY:currentMap.prop==="snow"?38+Math.random()*42:currentMap.prop==="dragon"?-24-Math.random()*36:-8+Math.random()*16,phase:Math.random()*6.28})}
function rebuildBgCache(){
  const gY=groundY(),w=Math.max(1600,currentMap?.isTown?TOWN_WIDTH:1600),h=Math.max(360,gY+140),key=`${currentMap.id}:${w}:${h}`;
  if(key===bgKey)return;
  bgKey=key;bgCanvas.width=w;bgCanvas.height=h;
  const g=bgCtx,sky=g.createLinearGradient(0,0,0,gY);
  if(currentMap.id==="ellinia" && currentMap.prop==="forest"){
    sky.addColorStop(0,"#07152a");sky.addColorStop(0.48,"#123b4a");sky.addColorStop(1,"#4b8b78");
  }else{
    sky.addColorStop(0,currentMap.sky1);sky.addColorStop(0.65,currentMap.sky2);sky.addColorStop(1,"#ffffff22");
  }
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  if(currentMap.prop==="forest"){
    // Enchanted Ellinia: a soft moon halo and layered ancient-tree silhouettes.
    const moon=g.createRadialGradient(1190,112,8,1190,112,190);
    moon.addColorStop(0,"rgba(190,255,231,.42)");moon.addColorStop(.35,"rgba(104,235,199,.17)");moon.addColorStop(1,"rgba(34,197,94,0)");
    g.fillStyle=moon;g.fillRect(980,-70,420,380);
    g.fillStyle="rgba(214,255,239,.82)";g.beginPath();g.arc(1190,112,31,0,Math.PI*2);g.fill();
    // Distant trunks and small luminous canopies.
    for(let i=0;i<15;i++){
      const x=i*126+24,top=125+(i%4)*31,wide=42+(i%3)*12;
      g.fillStyle=i%2?"rgba(8,43,48,.76)":"rgba(10,57,54,.8)";
      g.fillRect(x+wide*.36,top+62,wide*.28,gY-top-50);
      const canopy=g.createRadialGradient(x+wide/2,top+38,4,x+wide/2,top+38,wide*1.5);
      canopy.addColorStop(0,"rgba(83,220,167,.68)");canopy.addColorStop(1,"rgba(13,90,75,.04)");
      g.fillStyle=canopy;g.beginPath();g.arc(x+wide/2,top+38,wide*1.5,0,Math.PI*2);g.fill();
      g.fillStyle=i%3===0?"rgba(129,255,210,.28)":"rgba(37,150,119,.45)";
      g.beginPath();g.arc(x+wide/2,top+30,wide*.72,0,Math.PI*2);g.fill();
    }
    // Oversized foreground trunks frame the playfield without covering it.
    for(const x of [18,w-72]){
      g.fillStyle="#102f2d";g.fillRect(x,gY-260,54,270);
      g.fillStyle="rgba(94,234,212,.35)";g.fillRect(x+8,gY-250,5,245);
      g.fillStyle="#164e43";g.beginPath();g.arc(x+25,gY-250,88,0,Math.PI*2);g.fill();
    }
    // Glowing mushrooms along the forest floor.
    for(let i=0;i<10;i++){
      const x=90+i*153,y=gY-12-(i%2)*5,r=8+(i%3)*3;
      const glow=g.createRadialGradient(x,y-r,2,x,y-r,34);
      glow.addColorStop(0,"rgba(134,239,172,.3)");glow.addColorStop(1,"rgba(34,197,94,0)");
      g.fillStyle=glow;g.beginPath();g.arc(x,y-r,34,0,Math.PI*2);g.fill();
      g.fillStyle="#d1fae5";g.fillRect(x-2,y-r,4,r+7);
      g.fillStyle=i%2?"#2dd4bf":"#a7f3d0";g.beginPath();g.ellipse(x,y-r, r*1.35,r*.62,0,Math.PI,Math.PI*2);g.fill();
    }
  }else if(currentMap.id==="henesys" && currentMap.prop==="meadow"){
    // Henesys Field: a bright fantasy grassland with soft clouds, rolling hills and distant trees.
    const sunGlow=g.createRadialGradient(1190,112,8,1190,112,205);
    sunGlow.addColorStop(0,"rgba(255,249,196,.92)");
    sunGlow.addColorStop(.28,"rgba(253,224,150,.38)");
    sunGlow.addColorStop(1,"rgba(253,224,150,0)");
    g.fillStyle=sunGlow;g.fillRect(970,-90,440,410);
    g.fillStyle="#fff4c2";g.beginPath();g.arc(1190,112,34,0,Math.PI*2);g.fill();
    // Soft clouds at several depths.
    for(const c of [{x:210,y:105,s:1},{x:650,y:72,s:.72},{x:1030,y:160,s:.62},{x:1450,y:90,s:.9}]){
      g.save();g.translate(c.x,c.y);g.scale(c.s,c.s);
      g.fillStyle="rgba(255,255,255,.68)";g.beginPath();
      g.arc(0,8,24,Math.PI,0);g.arc(26,0,31,Math.PI,0);g.arc(56,10,22,Math.PI,0);
      g.lineTo(78,25);g.lineTo(-24,25);g.closePath();g.fill();g.restore();
    }
    // Distant tree line and bright meadow silhouettes.
    for(let i=0;i<18;i++){
      const x=i*102+18,base=255+(i%4)*22,r=23+(i%3)*8;
      g.fillStyle=i%2?"rgba(34,116,75,.48)":"rgba(21,128,83,.42)";
      g.fillRect(x-5,base+12,10,gY-base+10);
      g.beginPath();g.arc(x,base,r,0,Math.PI*2);g.arc(x-r*.72,base+12,r*.68,0,Math.PI*2);g.arc(x+r*.72,base+12,r*.7,0,Math.PI*2);g.fill();
      g.fillStyle="rgba(187,247,208,.2)";g.beginPath();g.arc(x-r*.25,base-r*.28,r*.32,0,Math.PI*2);g.fill();
    }
    // A tiny windmill gives the far hillside a recognizable landmark.
    g.fillStyle="rgba(120,75,42,.72)";g.fillRect(1215,205,13,105);
    g.fillStyle="rgba(255,248,220,.86)";g.beginPath();g.arc(1221,205,7,0,Math.PI*2);g.fill();
    g.strokeStyle="rgba(255,248,220,.88)";g.lineWidth=7;g.lineCap="round";
    for(let a=0;a<4;a++){const ang=a*Math.PI/2+.18;g.beginPath();g.moveTo(1221,205);g.lineTo(1221+Math.cos(ang)*48,205+Math.sin(ang)*48);g.stroke()}
    // Small wildflower patches along the distant meadow edge.
    for(let i=0;i<42;i++){
      const x=(i*67+31)%w,y=gY-24-(i%5)*8;
      g.fillStyle=i%3===0?"rgba(251,191,36,.7)":i%3===1?"rgba(244,114,182,.62)":"rgba(255,255,255,.68)";
      g.beginPath();g.arc(x,y,2.2+(i%2),0,Math.PI*2);g.fill();
    }
  }else if(currentMap.id==="perion"){
    // Sun-baked mesas, canyon strata and ancient sandstone pillars.
    const sun=g.createRadialGradient(1180,105,8,1180,105,250);sun.addColorStop(0,"rgba(255,239,170,.88)");sun.addColorStop(.4,"rgba(251,146,60,.28)");sun.addColorStop(1,"rgba(251,146,60,0)");g.fillStyle=sun;g.fillRect(900,-100,520,430);g.fillStyle="#fff1be";g.beginPath();g.arc(1180,105,29,0,7);g.fill();
    for(let i=0;i<8;i++){const x=i*220-25,top=145+(i%3)*34;g.fillStyle=i%2?"#7c2d12":"#9a3412";g.beginPath();g.moveTo(x,gY);g.lineTo(x+30,top+65);g.lineTo(x+95,top);g.lineTo(x+165,top+22);g.lineTo(x+215,gY);g.closePath();g.fill();g.fillStyle="rgba(251,191,36,.22)";g.fillRect(x+95,top+8,72,5)}
    for(const x of [260,650,1040,1430]){g.fillStyle="#5b2b18";g.fillRect(x,gY-145,24,145);g.fillStyle="#b45309";g.fillRect(x-8,gY-151,40,15);g.fillStyle="rgba(253,186,116,.45)";g.fillRect(x+5,gY-132,4,115)}
    for(let i=0;i<30;i++){const x=(i*113+37)%w,y=90+(i*47)%(gY-110);g.fillStyle="rgba(255,226,173,.18)";g.fillRect(x,y,25+(i%4)*8,2)}
  }else if(currentMap.id==="elnath"){
    // Icy peaks, aurora ribbons and drifting snow.
    const aur=g.createLinearGradient(0,25,w,230);aur.addColorStop(0,"rgba(34,211,238,0)");aur.addColorStop(.4,"rgba(103,232,249,.4)");aur.addColorStop(.75,"rgba(167,243,208,.24)");aur.addColorStop(1,"rgba(34,211,238,0)");g.fillStyle=aur;g.beginPath();g.moveTo(0,110);g.quadraticCurveTo(430,5,820,130);g.quadraticCurveTo(1200,220,w,65);g.lineTo(w,155);g.quadraticCurveTo(1200,300,820,205);g.quadraticCurveTo(430,85,0,180);g.closePath();g.fill();
    for(let i=0;i<9;i++){const x=i*205-35,peak=90+(i%4)*28,wide=145+(i%3)*22;g.fillStyle=i%2?"#64748b":"#94a3b8";g.beginPath();g.moveTo(x,gY);g.lineTo(x+wide/2,peak);g.lineTo(x+wide,gY);g.closePath();g.fill();g.fillStyle="#f0f9ff";g.beginPath();g.moveTo(x+wide/2,peak);g.lineTo(x+wide*.36,peak+wide*.28);g.lineTo(x+wide*.53,peak+wide*.21);g.lineTo(x+wide*.68,peak+wide*.34);g.closePath();g.fill()}
    g.fillStyle="rgba(224,242,254,.78)";for(let i=0;i<45;i++){const x=(i*71+19)%w,y=(i*43+30)%(gY-35);g.beginPath();g.arc(x,y,1.2+(i%3),0,7);g.fill()}
  }else if(currentMap.id==="leafre"){
    // Ember-lit dragon highlands and jagged volcanic ridges.
    const em=g.createRadialGradient(1180,120,5,1180,120,245);em.addColorStop(0,"rgba(255,196,110,.9)");em.addColorStop(.3,"rgba(249,115,22,.38)");em.addColorStop(1,"rgba(127,29,29,0)");g.fillStyle=em;g.fillRect(900,-100,500,450);g.fillStyle="#fed7aa";g.beginPath();g.arc(1180,120,31,0,7);g.fill();
    for(let i=0;i<8;i++){const x=i*210-30,peak=115+(i%3)*32;g.fillStyle=i%2?"#450a0a":"#7f1d1d";g.beginPath();g.moveTo(x,gY);g.lineTo(x+55,peak+50);g.lineTo(x+105,peak);g.lineTo(x+145,peak+43);g.lineTo(x+190,gY);g.closePath();g.fill();g.fillStyle="rgba(251,146,60,.42)";g.beginPath();g.moveTo(x+105,peak);g.lineTo(x+145,peak+43);g.lineTo(x+124,peak+34);g.closePath();g.fill()}
    for(let i=0;i<28;i++){const x=(i*97+20)%w,y=80+(i*59)%(gY-100);g.fillStyle="rgba(251,146,60,.38)";g.beginPath();g.arc(x,y,1.5+(i%3),0,7);g.fill()}
  }else if(currentMap.id==="arcane"){
    // Floating violet citadel, crystal spires and orbiting magic rings.
    const neb=g.createRadialGradient(820,150,12,820,150,440);neb.addColorStop(0,"rgba(196,181,253,.4)");neb.addColorStop(.55,"rgba(109,40,217,.2)");neb.addColorStop(1,"rgba(76,29,149,0)");g.fillStyle=neb;g.fillRect(350,-180,900,600);
    for(let i=0;i<7;i++){const x=90+i*235,base=235+(i%3)*24;g.fillStyle="rgba(30,27,75,.9)";g.fillRect(x,base,48,gY-base);g.fillStyle="#7c3aed";g.beginPath();g.moveTo(x-18,base);g.lineTo(x+24,base-95-(i%2)*30);g.lineTo(x+66,base);g.closePath();g.fill();g.fillStyle="rgba(196,181,253,.7)";g.fillRect(x+20,base+24,5,52)}
    g.strokeStyle="rgba(196,181,253,.4)";g.lineWidth=3;for(let i=0;i<3;i++){g.beginPath();g.ellipse(820,175,115+i*42,28+i*13,-.18,0,7);g.stroke()}
    for(let i=0;i<24;i++){const x=(i*131+27)%w,y=55+(i*67)%(gY-90);g.fillStyle=i%2?"#c4b5fd":"#67e8f9";g.shadowColor=g.fillStyle;g.shadowBlur=9;g.beginPath();g.arc(x,y,2+(i%3),0,7);g.fill()}g.shadowBlur=0;
  }else if(currentMap.id==="stormspire"){
    // Thunder pass, layered storm clouds and branching lightning.
    const st=g.createLinearGradient(0,0,0,gY);st.addColorStop(0,"rgba(2,6,23,.3)");st.addColorStop(.55,"rgba(30,64,175,.18)");st.addColorStop(1,"rgba(14,116,144,.08)");g.fillStyle=st;g.fillRect(0,0,w,gY);
    for(let i=0;i<6;i++){const x=i*290-60,y=75+(i%3)*45;g.fillStyle="rgba(15,23,42,.65)";g.beginPath();g.ellipse(x+130,y,180,38,0,0,7);g.fill()}
    for(let i=0;i<7;i++){const x=i*235-40,peak=110+(i%4)*35;g.fillStyle="#172554";g.beginPath();g.moveTo(x,gY);g.lineTo(x+105,peak);g.lineTo(x+210,gY);g.closePath();g.fill();g.fillStyle="#1d4ed8";g.beginPath();g.moveTo(x+105,peak);g.lineTo(x+90,peak+55);g.lineTo(x+120,peak+43);g.closePath();g.fill()}
    g.strokeStyle="rgba(125,211,252,.95)";g.lineWidth=4;for(const x of [330,920,1370]){g.beginPath();g.moveTo(x,35);g.lineTo(x-22,95);g.lineTo(x+12,112);g.lineTo(x-18,178);g.stroke()}
    g.fillStyle="rgba(186,230,253,.65)";for(let i=0;i<30;i++){const x=(i*83+15)%w,y=180+(i*31)%(gY-190);g.fillRect(x,y,2,10)}
  }else if(currentMap.id==="stargrave"){
    // Cursed star cemetery, crimson eclipse and broken monoliths.
    const ec=g.createRadialGradient(1190,118,8,1190,118,220);ec.addColorStop(0,"rgba(251,113,133,.6)");ec.addColorStop(.48,"rgba(190,24,93,.24)");ec.addColorStop(1,"rgba(76,29,149,0)");g.fillStyle=ec;g.fillRect(940,-100,500,440);g.fillStyle="#1e102e";g.beginPath();g.arc(1190,118,44,0,7);g.fill();g.strokeStyle="rgba(251,113,133,.8)";g.lineWidth=5;g.beginPath();g.arc(1190,118,54,0,7);g.stroke();
    for(let i=0;i<8;i++){const x=i*205+15,top=165+(i%4)*24;g.fillStyle="#312e81";g.beginPath();g.moveTo(x,gY);g.lineTo(x+8,top+20);g.lineTo(x+34,top);g.lineTo(x+61,top+20);g.lineTo(x+70,gY);g.closePath();g.fill();g.fillStyle="rgba(251,113,133,.35)";g.fillRect(x+30,top+35,5,55)}
    for(let i=0;i<42;i++){const x=(i*89+11)%w,y=20+(i*53)%(gY-40);g.fillStyle=i%3===0?"#fda4af":"#c4b5fd";g.globalAlpha=.45+(i%4)*.12;g.beginPath();g.arc(x,y,1+(i%2),0,7);g.fill()}g.globalAlpha=1;
  }else if(currentMap.id==="eternity"){
    // Golden cosmic throne, monumental columns and celestial rings.
    const co=g.createRadialGradient(800,110,5,800,110,330);co.addColorStop(0,"rgba(253,224,71,.6)");co.addColorStop(.35,"rgba(217,119,6,.24)");co.addColorStop(1,"rgba(30,27,75,0)");g.fillStyle=co;g.fillRect(420,-220,760,620);
    for(let i=0;i<9;i++){const x=i*190-20,base=255+(i%3)*18,ht=115+(i%4)*22;g.fillStyle=i%2?"#451a03":"#78350f";g.fillRect(x,base-ht,34,ht+gY-base);g.fillStyle="#fbbf24";g.fillRect(x-9,base-ht-12,52,14);g.fillStyle="rgba(253,224,71,.35)";g.fillRect(x+9,base-ht+12,5,ht-8)}
    g.strokeStyle="rgba(253,224,71,.58)";g.lineWidth=5;for(let i=0;i<4;i++){g.beginPath();g.ellipse(800,145,105+i*55,32+i*13,.08,0,7);g.stroke()}g.fillStyle="#fef3c7";g.beginPath();g.arc(800,145,18,0,7);g.fill();
    for(let i=0;i<34;i++){const x=(i*107+31)%w,y=35+(i*61)%(gY-75);g.fillStyle=i%2?"#fde68a":"#f0abfc";g.globalAlpha=.5+(i%3)*.15;g.beginPath();g.arc(x,y,1.5+(i%2),0,7);g.fill()}g.globalAlpha=1;
  }else if(currentMap.prop==="snow"){
    g.fillStyle="rgba(240,249,255,0.9)";g.beginPath();g.arc(1240,105,36,0,7);g.fill();
  }else if(currentMap.prop==="dragon"){
    const rg=g.createRadialGradient(1180,120,10,1180,120,170);rg.addColorStop(0,"rgba(251,146,60,0.45)");rg.addColorStop(1,"rgba(28,6,9,0)");
    g.fillStyle=rg;g.beginPath();g.arc(1180,120,170,0,7);g.fill();
  }else{
    const sg=g.createRadialGradient(280,95,8,280,95,120);sg.addColorStop(0,"rgba(254,249,195,0.95)");sg.addColorStop(1,"rgba(254,249,195,0)");
    g.fillStyle=sg;g.beginPath();g.arc(280,95,120,0,7);g.fill();
  }
  g.fillStyle=currentMap.hillFar;
  for(let i=0;i<Math.ceil(w/210)+1;i++){
    const bx=i*210-40,bh=95+(i%3)*34;g.beginPath();g.moveTo(bx,gY);g.lineTo(bx+105,gY-bh);g.lineTo(bx+215,gY);g.closePath();g.fill();
  }
  g.fillStyle=currentMap.hillNear;
  for(let i=0;i<Math.ceil(w/190)+1;i++){g.beginPath();g.arc(i*190+30,gY+14,135,Math.PI,0);g.fill()}
  g.fillStyle=currentMap.soil;g.fillRect(0,gY+14,w,h-gY);
  g.fillStyle=currentMap.ground;g.fillRect(0,gY+4,w,16);
  g.fillStyle=currentMap.grass;g.fillRect(0,gY,w,6);
}

function syncHealButtonUi(hpPotCount,mpPotCount){
  const btn=$("heal"),bar=$("healCdBar"),badge=$("healBadge");
  if(!btn)return;
  const cdRatio=Math.max(0,Math.min(1,healCd/HEAL_CD_MAX));
  if(bar)bar.style.height=(cdRatio*100).toFixed(1)+"%";
  if(badge)badge.textContent=healCd>0?`${healCd.toFixed(1)}s`:`${hpPotCount}/${mpPotCount}`;
  btn.disabled=isRespawningFromDeath||healCd>0;
  btn.classList.toggle("bg-emerald-600",healCd<=0);
  btn.classList.toggle("bg-slate-700",healCd>0);
}

function ui(force=false){
  syncMobileControls();
  syncUnlockedTitle();
  const cls=CLASSES[playerClass]||CLASSES.warrior,el=ELEMENTS[playerElem]||ELEMENTS.fire,activeTitle=getActiveTitle();
  const vTier=activeVipTier(),vPerk=VIP_PERKS[vTier]||VIP_PERKS[0];
  const god=canGod(),x100=canExp100(),giftRem=formatExp100GiftRem(),isTown=Boolean(currentMap?.isTown);
  const ultLabel=ultiCd>0?`${Math.ceil(ultiCd)}s`:"ULT",ultDisabled=ultiCd>0?1:0;
  const hpText=god?"∞ HP":`${Math.ceil(state.hp)}/${state.maxHp} HP`,mpText=god?"∞ MP":`${Math.ceil(state.mp)}/${state.maxMp} MP`;
  const expPctNum=state.level>=MAX_LEVEL?100:Math.max(0,Math.min(100,(100*state.exp)/Math.max(1,state.maxExp)));
  const titlePool=getTitleBuyPool();
  const expText=state.level>=MAX_LEVEL?`MAX LV.${MAX_LEVEL} • EXP ธนาคาร ${Number(state.overExp||0).toLocaleString()}`:`${state.exp}/${state.maxExp} EXP (${expPctNum.toFixed(1)}%)`;
  const hpPct=Math.max(0,Math.min(100,(100*state.hp)/state.maxHp)).toFixed(1),mpPct=Math.max(0,Math.min(100,(100*state.mp)/state.maxMp)).toFixed(1),expPct=expPctNum.toFixed(1);
  const mobMaxHp=Math.round((currentMap?.hpBase||60)+((currentMap?.maxLv||20)-(currentMap?.minLv||1))*(currentMap?.hpStep||8.4));
  const uidText="UID: "+(user?user.uid:"-"),hpPotCount=totalPotions(state.hpPotions),mpPotCount=totalPotions(state.mpPotions);
  const hpPotStr=`❤️ ยา HP: ${hpPotCount} (${formatPotionCounts(state.hpPotions)})`,mpPotStr=`💙 ยา MP: ${mpPotCount} (${formatPotionCounts(state.mpPotions)})`;
  const recTier=POTION_TIERS[getPotionTierForLevel(state.level)]||POTION_TIERS.s,potTierStr=`ไซส์ ${recTier.label}`,vipStatusStr=formatVipStatus();
  const boss=isTown?null:mobs.find(m=>m.rank==="boss"),miniAlive=isTown?0:mobs.filter(m=>m.rank==="mini").length;
  const townTier=isTown?town.getCurrentTier():1;
  const healCdBucket=healCd>0?healCd.toFixed(1):"0";
  audioFx.setMusicContext(currentMap.id,Boolean(boss));
  const bossSig=boss?`${boss.name}:${Math.max(0,boss.hp)}/${boss.max}`:"none";
  const enhSig=Object.entries(gearEnhance||{}).map(([k,v])=>`${k}:${v}`).join(",");
  const gearSig=`${ownedGear.length}:${equippedGear.weapon||""}:${equippedGear.back||""}:${equippedGear.aura||""}:${enhSig}:${enhanceShields}`;
  const titleSig=`${activeTitle.id}:${unlockedTitles.length}:${titlePool}:${Object.values(mapGemInventory).join(",")}`;
  const sig=[playerClass,playerElem,classLocked?1:0,elemLocked?1:0,classSwapTokens,elemSwapTokens,titleSig,gearSig,state.level,state.mesos,state.def||0,Number(state.reflect||0).toFixed(2),hpPct,mpPct,expPct,hpText,mpText,expText,currentMap.name,currentMap.minLv,currentMap.maxLv,mobMaxHp,auto?1:0,uidText,ultLabel,ultDisabled,god?1:0,x100?1:0,giftRem,hpPotStr,mpPotStr,potTierStr,hpPotCount+mpPotCount,healCdBucket,isRespawningFromDeath?1:0,vipStatusStr,vTier,vPerk.expMult,bossSig,miniAlive,onlineCount,isTown?1:0,townTier].join("|");
  if(!force&&sig===lastUiSig)return;
  lastUiSig=sig;
  $("classBtn").textContent=`${cls.icon} ${cls.short}${classSwapTokens>0?"*":classLocked?"🔒":""}`;
  $("elemBtn").textContent=`${el.icon} ${el.name}${elemSwapTokens>0?"*":elemLocked?"🔒":""}`;
  $("titleBtn").textContent=`🏅 ${activeTitle.short}`;
  $("vipBtn").textContent=vTier>0?`💎 VIP ${vTier}`:"💎 VIP";
  $("onlineBadge").textContent=String(onlineCount);
  $("level").textContent=state.level;$("mesos").textContent=state.mesos.toLocaleString();
  if($("shopMesos"))$("shopMesos").textContent=state.mesos.toLocaleString();
  if($("enhMesos"))$("enhMesos").textContent=state.mesos.toLocaleString();
  if($("enhShields"))$("enhShields").textContent=String(enhanceShields);
  $("hpbar").style.width=hpPct+"%";$("mpbar").style.width=mpPct+"%";$("expbar").style.width=expPct+"%";
  $("hpText").textContent=hpText;$("mpText").textContent=mpText;$("expText").textContent=expText;
  $("hpPotText").textContent=hpPotStr;$("mpPotText").textContent=mpPotStr;$("potTierText").textContent=potTierStr;
  syncHealButtonUi(hpPotCount,mpPotCount);
  if($("vipStatusText"))$("vipStatusText").textContent=vipStatusStr;
  if(!$("vipModal").classList.contains("hidden"))renderVipModalPerks();
  $("mapName").textContent=currentMap.name+(isTown?` • ชั้น ${townTier}`:"")+(boss?" 👑":miniAlive?" ⚔️":"")+(giftRem?` 🚀 x100 ${giftRem}`:x100?" 🚀":"");
  $("mapReq").textContent=isTown?"โซนปลอดภัย 4 ชั้น • กด E โต้ตอบ • กด แมพ เพื่อกลับไปฟาร์ม":`มอน LV.${currentMap.minLv}–${currentMap.maxLv} • EXP ${currentMap.exp} • HP ~${mobMaxHp.toLocaleString()}`;
  $("autoBtn").textContent="🤖 Auto: "+(auto?"ON":"OFF");$("vipUid").textContent=uidText;
  const ultBtn=$("ulti");if(ultBtn){ultBtn.textContent=ultLabel;ultBtn.classList.toggle("opacity-60",ultiCd>0)}
  const bossHud=$("bossHud");
  if(boss){bossHud.classList.remove("hidden");$("bossHudName").textContent=`👑 ${boss.name}`;const bHp=Math.max(0,Math.ceil(boss.hp));$("bossHudHpText").textContent=`${bHp.toLocaleString()} / ${boss.max.toLocaleString()}`;$("bossHudBar").style.width=Math.max(0,Math.min(100,(100*bHp)/Math.max(1,boss.max)))+"%"}
  else{bossHud.classList.add("hidden")}
  syncBossHudOffset();syncGodButton();syncAudioPopover();
}

function spawn(rank="normal"){
  const cfg=BOSS_CONFIG[currentMap.id]||BOSS_CONFIG.henesys,pool=currentMap?.mobs||["slime","mushroom","emerald"],elemPool=currentMap?.elems||["nature"];
  const minLv=currentMap?.minLv||1,maxLv=currentMap?.maxLv||20,span=Math.max(0,maxLv-minLv);
  const ratio=Math.random(),baseHp=Math.round((currentMap?.hpBase||60)+ratio*span*(currentMap?.hpStep||8.4));
  const mobLv=Math.min(MAX_LEVEL,Math.max(1,Math.round(minLv+ratio*span)));
  if(rank==="boss"){const hp=Math.round(baseHp*11),w=134,h=118;return{x:460+Math.random()*920,y:groundY()-h,w,h,hp,max:hp,atk:Math.max(4,Math.round((currentMap?.mobAtk||1)*3.2)),atkCd:0.9,exp:Math.round((currentMap?.exp||5)*9.0),meso:Math.round((currentMap?.meso||12)*8.5),elem:cfg.bossElem,lv:Math.min(MAX_LEVEL,maxLv+5),type:cfg.bossType,tier:cfg.tier,rank:"boss",name:cfg.bossName,dir:Math.random()<.5?-1:1,hitFlash:0}}
  if(rank==="mini"){const hp=Math.round(baseHp*4.8),w=90,h=80;const t=pool[Math.floor(Math.random()*pool.length)];return{x:260+Math.random()*1140,y:groundY()-h,w,h,hp,max:hp,atk:Math.max(2,Math.round((currentMap?.mobAtk||1)*1.9)),atkCd:0.8,exp:Math.round((currentMap?.exp||5)*4.0),meso:Math.round((currentMap?.meso||12)*3.8),elem:cfg.miniElem,lv:Math.min(MAX_LEVEL,maxLv+2),type:t,tier:cfg.tier,rank:"mini",name:cfg.miniName,dir:Math.random()<.5?-1:1,hitFlash:0}}
  const t=pool[Math.floor(Math.random()*pool.length)],elem=elemPool[Math.floor(Math.random()*elemPool.length)],tier=MOB_TIER_MAP[t]||currentMap?.tier||"s",expMult=MOB_EXP_MULT[t]||1;
  return{x:100+Math.random()*1400,y:groundY()-42,w:46,h:42,hp:baseHp,max:baseHp,atk:currentMap?.mobAtk||1,atkCd:0.4+Math.random()*0.7,exp:Math.max(1,Math.round((currentMap?.exp||5)*expMult)),meso:currentMap?.meso||12,elem,lv:mobLv,type:t,tier,rank:"normal",dir:Math.random()<.5?-1:1,hitFlash:0};
}
function init(){
  hideBossAlert();
  if(currentMap?.isTown){mobs=[];drops=[];initAmbientParticles();return}
  const boss=spawn("boss"),mini=spawn("mini");
  mobs=[...Array.from({length:22},()=>spawn("normal")),mini,boss];
  miniSpawnTimer=MINI_RESPAWN_SEC;bossSpawnTimer=BOSS_RESPAWN_SEC;initAmbientParticles();
  if(user)showBossAlert(boss);
}

function applyMap(mapId,silent=false,forceGodWarp=false){
  const target=MAPS.find(x=>x.id===mapId)||MAPS[1];let m=target;
  if(!forceGodWarp&&!canEnterMap(target)){m=getRecommendedMapForLevel(state.level);manualWarpMapId="";if(!silent)toast(`ต้อง LV.${target.reqLv??target.minLv} จึงจะเข้า ${target.name} ได้`)}
  else if(forceGodWarp&&canGod()&&!target.isTown){manualWarpMapId=target.id}
  const changed=currentMap.id!==m.id||(!m.isTown&&mobs.length===0);
  currentMap=m;$("mapSelect").value=m.id;bgKey="";
  if(changed){state.x=m.isTown?1450:150;state.y=groundY()-66;state.vy=0;state.grounded=true;drops=[];particles=[];init()}
  if(m.isTown){auto=false;town.start()}else{town.stop(true)}
  syncMobileControls();
  ui(true);if(!silent&&currentMap.id===target.id)toast("เข้าสู่ "+m.name);
}
function syncMapByLevel(announce=true){if(currentMap?.isTown)return;if(manualWarpMapId&&canGod())return;const rec=getRecommendedMapForLevel(state.level);if(currentMap.id!==rec.id){applyMap(rec.id,true);if(announce)toast(`เลื่อนแมพอัตโนมัติ: ${rec.name} (LV.${rec.minLv}+)`)}}

applyMap(MAPS[1].id,true);
const initParams=new URLSearchParams(location.search),initMapParam=initParams.get("map");

function renderClassModal(){
  const box=$("classList");box.replaceChildren();const canPick=!classLocked||classSwapTokens>0||canGod();
  $("classLockNote").innerHTML=classSwapTokens>0?`🎟️ มีตั๋วเปลี่ยนอาชีพ ${classSwapTokens} สิทธิ์ — เลือกอาชีพใหม่ได้ 1 ครั้งแล้วล็อกทันที`:classLocked&&!canGod()?`🔒 อาชีพล็อกถาวรแล้ว — ซื้อ <b>ใบเปลี่ยนอาชีพ</b> ใน Shop (เริ่ม ${formatMeso(getClassTicketCost())} Meso)`:`กดอัลติ: ปุ่ม <b>ULT</b> หรือคีย์ <b>R / Q</b> (เลือกครั้งแรกได้ 1 อาชีพ)`;
  for(const c of Object.values(CLASSES)){
    const active=playerClass===c.id,btn=document.createElement("button");btn.type="button";
    btn.className="w-full rounded-xl p-3 border text-left space-y-1 "+(active?"bg-amber-500/20 border-amber-400 text-amber-200":canPick?"bg-slate-900/90 border-slate-700 hover:border-cyan-400 text-white":"bg-slate-950/70 border-slate-800 text-slate-500 cursor-not-allowed");
    btn.innerHTML=`<div class="flex justify-between font-bold text-sm"><span>${c.icon} ${c.name}</span><span class="text-cyan-300">อัลติ: ${c.ultiName}</span></div><div class="text-[10px] text-slate-300">ดาเมจอัลติ x${c.ultiMult} • ระยะ x${c.rangeMult} • ATK ${c.atkBonus>=0?"+":""}${c.atkBonus} / MP ${c.mpBonus>=0?"+":""}${c.mpBonus}</div>`;
    btn.onclick=async()=>{if(!canPick){toast("อาชีพล็อกถาวรแล้ว ซื้อใบเปลี่ยนอาชีพใน Shop ก่อน");return}if(active&&classLocked&&!canGod()){toast("คุณเลือกอาชีพนี้อยู่แล้ว");return}const prev=CLASSES[playerClass]||CLASSES.warrior;playerClass=c.id;state.maxHp=Math.max(120,state.maxHp-prev.hpBonus+c.hpBonus);state.hp=Math.min(state.maxHp,state.hp);state.maxMp=Math.max(60,state.maxMp-prev.mpBonus+c.mpBonus);state.mp=Math.min(state.maxMp,state.mp);state.atk=Math.max(26,state.atk-prev.atkBonus+c.atkBonus);if(classSwapTokens>0&&!canGod())classSwapTokens=Math.max(0,classSwapTokens-1);classLocked=true;ui(true);$("classModal").classList.add("hidden");toast(`ยืนยันอาชีพ${c.name} ${c.icon} และล็อกถาวรแล้ว`);await save(true)};
    box.append(btn);
  }
}
$("classBtn").onclick=()=>{renderClassModal();$("classModal").classList.remove("hidden")};$("closeClassModal").onclick=()=>$("classModal").classList.add("hidden");

function renderElemModal(){
  const box=$("elemList");box.replaceChildren();const canPick=!elemLocked||elemSwapTokens>0||canGod();
  $("elemLockNote").innerHTML=elemSwapTokens>0?`🎟️ มีตั๋วเปลี่ยนธาตุ ${elemSwapTokens} สิทธิ์ — เลือกธาตุใหม่ได้ 1 ครั้งแล้วล็อกทันที`:elemLocked&&!canGod()?`🔒 ธาตุล็อกถาวรแล้ว — ซื้อ <b>ตั๋วเปลี่ยนธาตุ</b> ใน Shop (เริ่ม ${formatMeso(getElemTicketCost())} Meso)`:`ชนะธาตุ +15% • แพ้ธาตุ -25% (เลือกครั้งแรกได้ 1 ธาตุ)`;
  for(const e of Object.values(ELEMENTS)){
    const active=playerElem===e.id,btn=document.createElement("button");btn.type="button";
    btn.className="rounded-xl p-2.5 border text-left space-y-0.5 "+(active?"bg-amber-500/20 border-amber-400 text-amber-200":canPick?"bg-slate-900/90 border-slate-700 hover:border-cyan-400 text-white":"bg-slate-950/70 border-slate-800 text-slate-500 cursor-not-allowed");
    btn.innerHTML=`<div class="font-bold text-sm">${e.icon} ${e.name}</div><div class="text-[10px] text-emerald-300">ชนะ ${ELEMENTS[e.beats].icon} ${ELEMENTS[e.beats].name} (+15%)</div><div class="text-[10px] text-rose-300">แพ้ ${ELEMENTS[e.weak].icon} ${ELEMENTS[e.weak].name} (-25%)</div>`;
    btn.onclick=async()=>{if(!canPick){toast("ธาตุล็อกถาวรแล้ว ซื้อตั๋วเปลี่ยนธาตุใน Shop ก่อน");return}if(active&&elemLocked&&!canGod()){toast("คุณเลือกธาตุนี้อยู่แล้ว");return}playerElem=e.id;if(elemSwapTokens>0&&!canGod())elemSwapTokens=Math.max(0,elemSwapTokens-1);elemLocked=true;ui(true);$("elemModal").classList.add("hidden");toast(`ยืนยันธาตุ${e.name} ${e.icon} และล็อกถาวรแล้ว`);await save(true)};
    box.append(btn);
  }
}
$("elemBtn").onclick=()=>{renderElemModal();$("elemModal").classList.remove("hidden")};$("closeElemModal").onclick=()=>$("elemModal").classList.add("hidden");

async function toggleEquipGear(gearId){
  const item=GEAR_ITEMS[gearId];if(!item)return;
  const prevItem=equippedGear[item.slot]?GEAR_ITEMS[equippedGear[item.slot]]:null,isEquipping=equippedGear[item.slot]!==gearId;
  if(prevItem){const prevSt=getEnhancedStats(prevItem);state.maxHp=Math.max(120,state.maxHp-prevSt.hpBonus);state.maxMp=Math.max(60,state.maxMp-prevSt.mpBonus)}
  equippedGear[item.slot]=isEquipping?gearId:null;
  if(isEquipping){const st=getEnhancedStats(item);state.maxHp+=st.hpBonus;state.hp=Math.min(state.maxHp,state.hp+st.hpBonus);state.maxMp+=st.mpBonus;state.mp=Math.min(state.maxMp,state.mp+st.mpBonus);if(item.rgb||st.plus>=10){$("shopModal").classList.add("hidden");spawnRgbEquipBurst(item)}$("shopStatus").textContent=`สวมใส่ ${item.icon} ${item.name}${st.plus>0?` +${st.plus}`:""} แล้ว`}
  else{state.hp=Math.min(state.maxHp,state.hp);state.mp=Math.min(state.maxMp,state.mp);$("shopStatus").textContent=`ถอด ${item.icon} ${item.name} แล้ว`}
  ui(true);renderShopModal();await save(true);
}

function renderShopModal(){
  $("shopMesos").textContent=formatMeso(state.mesos);
  document.querySelectorAll(".shop-tab").forEach(btn=>{const active=btn.dataset.shopTab===shopTab;btn.className="shop-tab rounded-xl py-2 "+(active?"bg-amber-400 text-slate-950":"bg-slate-800 text-slate-200")});
  const box=$("shopList");box.replaceChildren();
  const addCard=(title,sub,cost,btnLabel,disabled,onBuy,btnClass="bg-emerald-400 text-slate-950")=>{const card=document.createElement("div");card.className="rounded-2xl bg-slate-900/90 border border-slate-700 p-3 flex items-center justify-between gap-2";card.innerHTML=`<div><div class="font-bold text-amber-200">${title}</div><div class="text-[10px] text-slate-300">${sub}</div>${cost!==null?`<div class="text-[11px] font-bold text-cyan-300 mt-0.5">ราคา: 🪙 ${formatMeso(cost)}</div>`:""}</div>`;const b=document.createElement("button");b.type="button";b.disabled=disabled;b.className=`px-3 py-2 rounded-xl font-extrabold shrink-0 ${btnClass}`;b.textContent=btnLabel;b.onclick=onBuy;card.append(b);box.append(card)};
  if(shopTab==="swap"){
    const eCost=getElemTicketCost(),cCost=getClassTicketCost();
    addCard(`🎟️ ตั๋วเปลี่ยนธาตุ (ถืออยู่ ${elemSwapTokens})`,`ปลดล็อกเลือกธาตุได้ 1 ครั้ง (เปลี่ยนซ้ำ x2, เคยเปลี่ยน ${elemSwapCount} ครั้ง)`,eCost,"ซื้อตั๋ว",state.mesos<eCost,async()=>{if(!confirm(`ยืนยันซื้อตั๋วเปลี่ยนธาตุ ราคา ${formatMeso(eCost)} Meso?`))return;state.mesos-=eCost;elemSwapTokens+=1;elemSwapCount+=1;elemLocked=false;$("shopStatus").textContent="ซื้อตั๋วเปลี่ยนธาตุแล้ว กดปุ่มธาตุที่ HUD เพื่อเลือกใหม่";ui(true);renderShopModal();await save(true)});
    addCard(`📜 ใบเปลี่ยนอาชีพ (ถืออยู่ ${classSwapTokens})`,`ปลดล็อกเลือกอาชีพได้ 1 ครั้ง (เปลี่ยนซ้ำ x2.5, เคยเปลี่ยน ${classSwapCount} ครั้ง)`,cCost,"ซื้อใบ",state.mesos<cCost,async()=>{if(!confirm(`ยืนยันซื้อใบเปลี่ยนอาชีพ ราคา ${formatMeso(cCost)} Meso?`))return;state.mesos-=cCost;classSwapTokens+=1;classSwapCount+=1;classLocked=false;$("shopStatus").textContent="ซื้อใบเปลี่ยนอาชีพแล้ว กดปุ่มอาชีพที่ HUD เพื่อเลือกใหม่";ui(true);renderShopModal();await save(true)});
  }else if(shopTab==="gear"){
    for(const g of Object.values(GEAR_ITEMS)){
      const owned=ownedGear.includes(g.id),equipped=equippedGear[g.slot]===g.id,slotLabel=g.slot==="weapon"?"อาวุธ":g.slot==="back"?"ปีก/หลัง":"ออร่า";
      const plus=getGearPlus(g.id),st=getEnhancedStats(g);
      const plusTag=owned&&plus>0?` <span class="text-fuchsia-300">+${plus}</span>`:"";
      const rgbTag=g.rgb?` <span class="text-[10px] px-1.5 py-0.5 rounded bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40">RGB</span>`:"";
      const subText=owned?`ATK +${st.atkBonus} • HP +${st.hpBonus} • MP +${st.mpBonus}`:g.desc;
      if(owned)addCard(`${g.icon} ${g.name}${plusTag}${rgbTag} <span class="text-[10px] text-cyan-300">[${slotLabel}]</span>`,subText,null,equipped?"ถอดออก":"สวมใส่",false,()=>toggleEquipGear(g.id),equipped?"bg-amber-400 text-slate-950":"bg-sky-400 text-slate-950");
      else addCard(`${g.icon} ${g.name}${rgbTag} <span class="text-[10px] text-cyan-300">[${slotLabel}]</span>`,subText,g.price,"ซื้อ",state.mesos<g.price,async()=>{state.mesos-=g.price;ownedGear.push(g.id);await toggleEquipGear(g.id);$("shopStatus").textContent=`ซื้อและสวมใส่ ${g.name} แล้ว`});
    }
  }else if(shopTab==="upgrade"){
    const atkCost=getStatUpgradeCost("atk"),hpCost=getStatUpgradeCost("hp"),mpCost=getStatUpgradeCost("mp"),defCost=getStatUpgradeCost("def");
    const refRate=getReflectRate(),refMaxed=refRate>=0.85,refCost=getStatUpgradeCost("reflect");
    const effDef=getEffectiveDef(),dmgRedPct=Math.round((1-100/(100+effDef))*100);
    addCard(`⚔️ อัป ATK ถาวร (+12) • Lv.${state.statUpgrades.atk||0} <span class="text-emerald-300">[รวม ${getEffectiveAtk().toLocaleString()}]</span>`,"เพิ่มพลังโจมตีพื้นฐาน (คำนวณฉายา+อุปกรณ์+VIP แล้ว)",atkCost,"อัปเกรด",state.mesos<atkCost,async()=>{state.mesos-=atkCost;state.statUpgrades.atk=(state.statUpgrades.atk||0)+1;state.atk+=12;$("shopStatus").textContent=`อัป ATK แล้ว • รวม ${getEffectiveAtk().toLocaleString()}`;ui(true);renderShopModal();await save(true)});
    addCard(`❤️ อัป Max HP ถาวร (+120) • Lv.${state.statUpgrades.hp||0} <span class="text-emerald-300">[รวม ${state.maxHp.toLocaleString()}]</span>`,"เพิ่มเลือดสูงสุดและฟื้นเต็มทันที",hpCost,"อัปเกรด",state.mesos<hpCost,async()=>{state.mesos-=hpCost;state.statUpgrades.hp=(state.statUpgrades.hp||0)+1;state.maxHp+=120;state.hp=state.maxHp;$("shopStatus").textContent=`อัป Max HP แล้ว • รวม ${state.maxHp.toLocaleString()}`;ui(true);renderShopModal();await save(true)});
    addCard(`💙 อัป Max MP ถาวร (+45) • Lv.${state.statUpgrades.mp||0} <span class="text-emerald-300">[รวม ${state.maxMp.toLocaleString()}]</span>`,"เพิ่มมานาสูงสุดสำหรับสกิล/อัลติ",mpCost,"อัปเกรด",state.mesos<mpCost,async()=>{state.mesos-=mpCost;state.statUpgrades.mp=(state.statUpgrades.mp||0)+1;state.maxMp+=45;state.mp=state.maxMp;$("shopStatus").textContent=`อัป Max MP แล้ว • รวม ${state.maxMp.toLocaleString()}`;ui(true);renderShopModal();await save(true)});
    addCard(`🛡️ อัปพลังป้องกัน (+15 DEF) • Lv.${state.statUpgrades.def||0} <span class="text-cyan-300">[รวม ${effDef.toLocaleString()}]</span>`,`ลดดาเมจที่รับจากมอน (ลดตอนนี้ ~${dmgRedPct}%)`,defCost,"อัปเกรด",state.mesos<defCost,async()=>{state.mesos-=defCost;state.statUpgrades.def=(state.statUpgrades.def||0)+1;state.def=(state.def||0)+15;$("shopStatus").textContent=`อัป DEF แล้ว • รวม ${getEffectiveDef().toLocaleString()}`;ui(true);renderShopModal();await save(true)});
    addCard(`↩️ อัปพลังสะท้อน (+3%) • Lv.${state.statUpgrades.reflect||0} <span class="text-fuchsia-300">[รวม ${(refRate*100).toFixed(0)}%]</span>`,"สะท้อนดาเมจกลับใส่มอนตอนถูกตี (รวม VIP แล้ว)",refMaxed?null:refCost,refMaxed?"MAX":"อัปเกรด",refMaxed||state.mesos<refCost,async()=>{if(refMaxed)return;state.mesos-=refCost;state.statUpgrades.reflect=(state.statUpgrades.reflect||0)+1;state.reflect=Math.min(0.65,(state.reflect||0)+0.03);$("shopStatus").textContent=`อัปพลังสะท้อนแล้ว • รวม ${(getReflectRate()*100).toFixed(0)}%`;ui(true);renderShopModal();await save(true)},refMaxed?"bg-slate-700 text-slate-300":"bg-fuchsia-400 text-slate-950");
  }else{
    for(const k of ["s","m","l","xl"]){
      const t=POTION_TIERS[k];
      addCard(`🧪 แพ็กยา HP ${t.label} x10`,"เติม HP ตามเปอร์เซ็นต์และเลเวล",t.priceHp*8,"ซื้อ",state.mesos<t.priceHp*8,async()=>{state.mesos-=t.priceHp*8;state.hpPotions[k]=(state.hpPotions[k]||0)+10;$("shopStatus").textContent=`รับยา HP ${t.label} x10 แล้ว`;ui(true);renderShopModal();await save(true)});
      addCard(`💧 แพ็กยา MP ${t.label} x10`,"เติม MP ตามเปอร์เซ็นต์และเลเวล",t.priceMp*8,"ซื้อ",state.mesos<t.priceMp*8,async()=>{state.mesos-=t.priceMp*8;state.mpPotions[k]=(state.mpPotions[k]||0)+10;$("shopStatus").textContent=`รับยา MP ${t.label} x10 แล้ว`;ui(true);renderShopModal();await save(true)});
    }
  }
}
document.querySelectorAll(".shop-tab").forEach(btn=>{btn.onclick=()=>{shopTab=btn.dataset.shopTab;$("shopStatus").textContent="";renderShopModal()}});
$("shopBtn").onclick=()=>{$("shopStatus").textContent="";renderShopModal();$("shopModal").classList.remove("hidden")};$("closeShopModal").onclick=()=>$("shopModal").classList.add("hidden");

function renderEnhanceModal(){
  $("enhMesos").textContent=formatMeso(state.mesos);
  $("enhShields").textContent=String(enhanceShields);
  const vipGuard=Boolean(getCurrentVipPerk().enhanceGuard);
  $("useShieldToggle").textContent=useEnhanceShield?"ON":"OFF";
  $("useShieldToggle").className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold "+(useEnhanceShield?"bg-emerald-400 text-slate-950":"bg-slate-700 text-slate-300");
  const box=$("enhanceList");box.replaceChildren();
  if(!ownedGear.length){box.innerHTML='<div class="text-center text-slate-400 py-5">ยังไม่มีอุปกรณ์ในกระเป๋า ไปซื้อที่ Meso Shop ก่อนนะ</div>';return}
  for(const gid of ownedGear){
    const g=GEAR_ITEMS[gid];if(!g)continue;
    const plus=getGearPlus(gid),st=getEnhancedStats(g),rule=ENHANCE_TABLE[plus],isMax=plus>=ENHANCE_MAX;
    const card=document.createElement("div");card.className="rounded-2xl bg-slate-900/90 border border-slate-700 p-3 flex items-center justify-between gap-2";
    card.innerHTML=`<div class="min-w-0"><div class="font-bold text-amber-200 truncate">${g.icon} ${g.name} <span class="text-fuchsia-300">+${plus}</span>${equippedGear[g.slot]===gid?' <span class="text-[10px] text-emerald-300">(ใส่อยู่)</span>':""}</div><div class="text-[10px] text-slate-300">ATK +${st.atkBonus} • HP +${st.hpBonus} • MP +${st.mpBonus}</div><div class="text-[11px] text-cyan-300 mt-0.5">${isMax?"ตีบวกสูงสุดแล้ว":`ติด ${Math.round(rule.rate*100)}% • ใช้ 🪙 ${formatMeso(rule.cost)}${rule.drop?(vipGuard?" • VIP 7 กันฟรี":` • พลาดตก -${rule.drop}`):""}`}</div></div>`;
    const btn=document.createElement("button");btn.type="button";btn.disabled=isMax||state.mesos<(rule?.cost||0);
    btn.className="px-3 py-2 rounded-xl bg-fuchsia-400 text-slate-950 font-extrabold shrink-0";
    btn.textContent=isMax?"MAX":"ตีบวก";
    btn.onclick=()=>attemptEnhance(gid);
    card.append(btn);box.append(card);
  }
}
async function attemptEnhance(gid){
  const g=GEAR_ITEMS[gid];if(!g)return;
  const plus=getGearPlus(gid),rule=ENHANCE_TABLE[plus];
  if(!rule||plus>=ENHANCE_MAX)return;
  if(state.mesos<rule.cost){$("enhanceStatus").textContent="Meso ไม่พอตีบวก";return}
  state.mesos-=rule.cost;
  const prevSt=getEnhancedStats(g),equipped=equippedGear[g.slot]===gid;
  if(Math.random()<=rule.rate){
    gearEnhance[gid]=plus+1;
    const nextSt=getEnhancedStats(g);
    if(equipped){state.maxHp+=nextSt.hpBonus-prevSt.hpBonus;state.maxMp+=nextSt.mpBonus-prevSt.mpBonus;state.hp=Math.min(state.maxHp,state.hp+Math.max(0,nextSt.hpBonus-prevSt.hpBonus));state.mp=Math.min(state.maxMp,state.mp+Math.max(0,nextSt.mpBonus-prevSt.mpBonus))}
    audioFx.playSfx("levelup");spawnRgbEquipBurst(g);
    $("enhanceStatus").textContent=`🎉 ตีบวก ${g.name} สำเร็จเป็น +${plus+1}!`;
  }else{
    let msg=`💥 ตีบวก ${g.name} พลาด (คงที่ +${plus})`;
    if(rule.drop>0){
      const vipGuard=Boolean(getCurrentVipPerk().enhanceGuard);
      if(vipGuard){msg=`💎 VIP 7 กันตกขั้นฟรี! ${g.name} คงอยู่ที่ +${plus}`}
      else if(useEnhanceShield&&enhanceShields>0){enhanceShields-=1;msg=`🛡️ กันแตกทำงาน! ${g.name} คงอยู่ที่ +${plus} (เหลือ ${enhanceShields} ใบ)`}
      else{const nextPlus=Math.max(0,plus-rule.drop);gearEnhance[gid]=nextPlus;const nextSt=getEnhancedStats(g);if(equipped){state.maxHp=Math.max(120,state.maxHp+(nextSt.hpBonus-prevSt.hpBonus));state.maxMp=Math.max(60,state.maxMp+(nextSt.mpBonus-prevSt.mpBonus));state.hp=Math.min(state.maxHp,state.hp);state.mp=Math.min(state.maxMp,state.mp)}msg=`💔 ตีบวกพลาด! ${g.name} ลดลงเป็น +${nextPlus}`}
    }
    audioFx.playSfx("bossAlert");$("enhanceStatus").textContent=msg;
  }
  ui(true);renderEnhanceModal();await save(true);
}
$("enhanceBtn").onclick=()=>{$("enhanceStatus").textContent="";renderEnhanceModal();$("enhanceModal").classList.remove("hidden")};
$("closeEnhanceModal").onclick=()=>$("enhanceModal").classList.add("hidden");
$("useShieldToggle").onclick=()=>{useEnhanceShield=!useEnhanceShield;renderEnhanceModal()};
$("buyShieldBtn").onclick=async()=>{if(state.mesos<SHIELD_PRICE){$("enhanceStatus").textContent="Meso ไม่พอซื้อใบกันแตก";return}state.mesos-=SHIELD_PRICE;enhanceShields+=1;$("enhanceStatus").textContent="ซื้อใบกันแตก +1 แล้ว";ui(true);renderEnhanceModal();await save(true)};

function renderTitleModal(){
  syncUnlockedTitle();const pool=getTitleBuyPool();
  $("titleSummary").textContent=`EXP ธนาคาร: ${pool.toLocaleString()} • แลกอัญมณีได้โดยไม่กระทบ EXP อัปเลเวล`;
  let exchange=$("gemExchange");if(!exchange){exchange=document.createElement("div");exchange.id="gemExchange";exchange.className="rounded-xl border border-cyan-400/30 bg-slate-950/70 p-2 space-y-2";$("titleSummary").after(exchange)}exchange.replaceChildren();
  const heading=document.createElement("div");heading.className="font-extrabold text-cyan-200";heading.textContent="💎 คลังอัญมณี";exchange.append(heading);const grid=document.createElement("div");grid.className="grid grid-cols-3 gap-1";for(const [id,g] of Object.entries(GEM_TYPES)){const cell=document.createElement("div");cell.className="rounded-lg border border-white/10 bg-slate-900 p-1 text-center text-[11px]";cell.innerHTML=`<span style="color:${g.color}">◆</span> ${g.name}<div class="font-extrabold text-cyan-200">${mapGemInventory[id]||0}</div>`;grid.append(cell)}exchange.append(grid);const buys=document.createElement("div");buys.className="space-y-1";for(const [id,g] of Object.entries(GEM_TYPES)){const b=document.createElement("button");b.type="button";b.className="w-full rounded-lg bg-slate-800 px-2 py-1.5 flex justify-between text-[11px]";b.innerHTML=`<span style="color:${g.color}">◆ ซื้อ ${g.name} 1 เม็ด</span><b>${g.expCost.toLocaleString()} EXP</b>`;b.disabled=pool<g.expCost;b.onclick=async()=>{if(!spendExpForGem(id))return;ui(true);renderTitleModal();await save(true)};buys.append(b)}exchange.append(buys);
  const box=$("titleList");box.replaceChildren();
  for(const t of TITLES){
    const owned=isTitleOwned(t.id),active=state.titleId===t.id,cost=getTitleGemCost(t.id),canAfford=canAffordTitle(t.id),btn=document.createElement("button");btn.type="button";
    btn.className=`w-full px-5 py-3 text-left flex items-center justify-between gap-2 title-card title-tier-${t.tier||0} ${t.rgb?"title-rgb-card":""} ${active?"ring-2 ring-amber-300":"text-white"} ${!owned&&!canAfford?"opacity-70 text-slate-200":""}`;
    if(!t.rgb)btn.style.background=t.bg;
    const costLabel=t.id==="starter"?"ฟรี":cost?Object.entries(cost).map(([k,n])=>`${GEM_TYPES[k]?.name||k} ×${n}`).join(" • "):"ยังไม่กำหนดราคา",tierBadge=t.rgb?` <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/20 text-amber-200 font-extrabold">RGB T${t.tier}</span>`:` <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-slate-100 font-bold">T${t.tier}</span>`;
    btn.innerHTML=`<div><div class="font-extrabold text-sm">🏅 ${t.name}${tierBadge}</div><div class="text-[11px] font-semibold opacity-95">ATK +${Math.round(t.atkPct*100)}% • ${costLabel}</div></div><span class="text-[11px] font-extrabold shrink-0 px-2.5 py-1 rounded ${active?"bg-amber-400 text-slate-950":owned?"bg-emerald-500/30 text-emerald-100":canAfford?"bg-cyan-400 text-slate-950":"bg-slate-800 text-slate-300"}">${active?"สวมใส่อยู่":owned?"สวมใส่":canAfford?"ซื้อเลย" :"เพชรไม่พอ"}</span>`;
    btn.onclick=async()=>{if(owned){state.titleId=t.id;ui(true);renderTitleModal();await save(true);toast(`สวมใส่ฉายา "${t.name}" แล้ว`);return}if(!canAfford){toast("อัญมณีไม่พอสำหรับแลกฉายานี้");return}if(!spendTitleGems(t.id)){toast("อัญมณีไม่พอ");return}unlockedTitles.push(t.id);state.titleId=t.id;if(t.rgb)spawnRgbEquipBurst(t);ui(true);renderTitleModal();await save(true);toast(`ซื้อและสวมใส่ฉายา "${t.name}" แล้ว!`)};
    box.append(btn);
  }
}
$("titleBtn").onclick=()=>{renderTitleModal();$("titleModal").classList.remove("hidden")};$("closeTitleModal").onclick=()=>$("titleModal").classList.add("hidden");

function renderMapModal(){
  const box=$("mapList");box.replaceChildren();
  for(const m of MAPS){
    const reqLv=m.reqLv??m.minLv,unlocked=canEnterMap(m),active=currentMap.id===m.id,elemIcons=m.elems.map(id=>ELEMENTS[id]?.icon||"").join(" ");
    const btn=document.createElement("button");btn.type="button";btn.className="w-full text-left rounded-xl p-2.5 border flex items-center justify-between "+(active?"bg-amber-500/20 border-amber-400 text-amber-200":unlocked?"bg-slate-900/90 border-slate-700 hover:border-cyan-400 text-white":"bg-slate-950/80 border-slate-800 text-slate-500");
    const sub=m.isTown?"Safe Zone 4 ชั้น • เจอผู้เล่นเรียลไทม์ • ไม่มีมอนสเตอร์":`มอน LV.${m.minLv}–${m.maxLv} • EXP ${m.exp} • 🪙 ${m.meso}`;
    const right=active?"กำลังเล่น":m.isTown?"เข้าเมือง":unlocked?`LV.${reqLv}+`:`ต้อง LV.${reqLv}`;
    btn.innerHTML=`<div><div class="font-bold">${m.name} <span class="text-[10px]">${elemIcons}</span></div><div class="text-[10px] opacity-80">${sub}</div></div><span class="text-[11px] font-bold">${right}</span>`;
    btn.onclick=()=>{if(!unlocked){toast(`ต้อง LV.${reqLv} จึงจะเข้า ${m.name} ได้`);return}manualWarpMapId=(canGod()&&!m.isTown)?m.id:"";applyMap(m.id,false,canGod()||m.isTown);$("mapModal").classList.add("hidden")};
    box.append(btn);
  }
}
$("mapBtn").onclick=()=>{renderMapModal();$("mapModal").classList.remove("hidden")};$("closeMapModal").onclick=()=>$("mapModal").classList.add("hidden");

function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function drawDrops(){
  const now=performance.now();
  for(const d of drops){
    const x=d.x-cam,bob=d.grounded?Math.sin(now/180+d.phase)*3:0,y=d.y+bob,kind=d.kind||"meso",tier=POTION_TIERS[d.tier]||POTION_TIERS.s;
    ctx.save();ctx.fillStyle="#0004";ctx.beginPath();ctx.ellipse(x,d.groundY+4,11,3.5,0,0,7);ctx.fill();
    if(kind==="map_gem"){const gem=GEM_TYPES[d.gemId]||GEM_TYPES.emerald;ctx.shadowColor=gem.color;ctx.shadowBlur=13;ctx.fillStyle=gem.color;ctx.strokeStyle="#fff";ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,y-11);ctx.lineTo(x+9,y-2);ctx.lineTo(x+5,y+10);ctx.lineTo(x-5,y+10);ctx.lineTo(x-9,y-2);ctx.closePath();ctx.fill();ctx.stroke();ctx.shadowBlur=0}
    else if(kind==="hp_potion"||kind==="mp_potion"){const isHp=kind==="hp_potion",mainCol=isHp?tier.color:tier.mpColor;ctx.fillStyle="#e2e8f0";ctx.fillRect(x-3.5,y-12,7,4);const grad=ctx.createLinearGradient(x-9,y-8,x+9,y+10);grad.addColorStop(0,"#ffffff");grad.addColorStop(0.28,mainCol);grad.addColorStop(1,"#0f172a");ctx.fillStyle=grad;ctx.strokeStyle="#fffbeb";ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(x-8.5,y-8,17,18,6);ctx.fill();ctx.stroke();ctx.fillStyle="#fff";ctx.font="800 8px Kanit";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(tier.label,x,y+1.5)}
    else{const grad=ctx.createLinearGradient(x-10,y-10,x+10,y+10);grad.addColorStop(0,"#fef08a");grad.addColorStop(1,"#d97706");ctx.fillStyle=grad;ctx.strokeStyle="#fffbeb";ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,10,8,0,0,7);ctx.fill();ctx.stroke();ctx.fillStyle="#78350f";ctx.font="bold 9px Kanit";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("M",x,y+0.5)}
    ctx.restore();
  }
}
function drawParticles(){for(const p of particles){ctx.save();ctx.globalAlpha=Math.max(0,p.life/.7);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x-cam,p.y,p.r,0,7);ctx.fill();ctx.restore()}}
function drawMonster(m){
  const isBoss=m.rank==="boss",isMini=m.rank==="mini",baseScale=isBoss?2.85:isMini?1.95:1,shapeX=({bat:1.48,dragon:1.52,scorpion:1.42,knight:1.28,yeti:1.38,mushroom:1.24,ghost:1.18,slime:1.22,emerald:1.22}[m.type]||1.25),shapeY=({bat:1.16,dragon:1.42,scorpion:1.38,knight:1.36,yeti:1.32,mushroom:1.48,ghost:1.32,slime:1.18,emerald:1.2}[m.type]||1.25),visualBoost=isBoss?1.06:isMini?1.16:1.34,now=performance.now(),x=m.x-cam,y=m.y,b=Math.sin(now/180+m.x)*(isBoss?6:isMini?4.5:3),cx=x+m.w/2;
  const blink=((Math.floor(now/1900+m.x)%11)===0),liteGodRing=innerWidth<640&&canGod();
  ctx.save();
  if(isBoss||isMini){const auraR=isBoss?118:76,glow=ctx.createRadialGradient(cx,y+m.h*0.55,10,cx,y+m.h*0.55,auraR);glow.addColorStop(0,isBoss?"rgba(251,191,36,0.34)":"rgba(244,114,182,0.28)");glow.addColorStop(1,"rgba(15,23,42,0)");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(cx,y+m.h*0.55,auraR,0,Math.PI*2);ctx.fill();ctx.save();ctx.translate(cx,y+m.h*0.55);if(!liteGodRing)ctx.rotate(now/(isBoss?650:900)*(isBoss?1:-1));ctx.strokeStyle=isBoss?"rgba(251,191,36,0.95)":"rgba(244,114,182,0.88)";ctx.lineWidth=isBoss?4:2.5;if(!liteGodRing)ctx.setLineDash(isBoss?[18,10]:[10,8]);ctx.beginPath();ctx.ellipse(0,0,m.w*0.64,m.h*0.58,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
  ctx.translate(cx,y+m.h);ctx.scale(baseScale*visualBoost*shapeX,baseScale*visualBoost*shapeY);ctx.translate(-23,-42);ctx.fillStyle="#0006";ctx.beginPath();ctx.ellipse(23,44,24,6,0,0,7);ctx.fill();
  const palette={slime:"#4ade80",emerald:"#10b981",mushroom:"#fb923c",scorpion:"#d97706",yeti:"#f1f5f9",bat:"#7c3aed",ghost:"#e2e8f0",knight:"#64748b",dragon:"#ef4444"};
  const baseC=isBoss?"#dc2626":isMini?"#a855f7":(palette[m.type]||"#60a5fa"),c=(m.hitFlash>0)?"#ffffff":baseC;
  // Distinct layered silhouettes; rendering only (no physics or gameplay changes).
  const eye=(ex,ey,r=2.4)=>{ctx.fillStyle="#111827";ctx.beginPath();ctx.arc(ex,ey,r,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(ex-.7,ey-.8,.7,0,Math.PI*2);ctx.fill()};
  const shine=(ex,ey,rx,ry)=>{ctx.fillStyle="#ffffff99";ctx.beginPath();ctx.ellipse(ex,ey,rx,ry,-.45,0,Math.PI*2);ctx.fill()};
  const stroke=(pts,color,width=2)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]+b);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]+b);ctx.stroke()};
  const shell=ctx.createLinearGradient(5,4+b,40,46+b);shell.addColorStop(0,"#ffffffaa");shell.addColorStop(.22,c);shell.addColorStop(1,"#111827cc");
  if(m.type==="slime"||m.type==="emerald"){
    ctx.fillStyle="#064e3b";ctx.beginPath();ctx.ellipse(23,30+b,22,14,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=shell;ctx.beginPath();ctx.moveTo(1,29+b);ctx.bezierCurveTo(3,12+b,13,8+b,23,9+b);ctx.bezierCurveTo(35,8+b,44,17+b,45,29+b);ctx.quadraticCurveTo(24,53+b,1,29+b);ctx.fill();
    shine(13,17+b,7,3);eye(16,29+b,3);eye(31,29+b,3);
    ctx.strokeStyle="#ecfeff";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(23,34+b,5,.15,Math.PI-.15);ctx.stroke();
    if(m.type==="emerald"){ctx.fillStyle="#a7f3d0";ctx.strokeStyle="#ecfdf5";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(23,0+b);ctx.lineTo(31,13+b);ctx.lineTo(23,24+b);ctx.lineTo(15,13+b);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle="#34d399";ctx.fillRect(21,5+b,3,11)}
  }else if(m.type==="mushroom"){
    ctx.fillStyle="#fef3c7";ctx.beginPath();ctx.ellipse(23,34+b,11,13,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#92400e";ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,22+b);ctx.bezierCurveTo(2,4+b,12,1+b,23,1+b);ctx.bezierCurveTo(35,1+b,45,7+b,46,22+b);ctx.quadraticCurveTo(24,32+b,0,22+b);ctx.fill();ctx.strokeStyle="#7c2d12";ctx.lineWidth=2;ctx.stroke();
    for(const [sx,sy,rr] of [[11,15,4],[25,8,4],[36,16,3],[23,22,2]]){ctx.fillStyle="#fff7ed";ctx.beginPath();ctx.arc(sx,sy+b,rr,0,7);ctx.fill()}
    eye(17,32+b,2);eye(29,32+b,2);ctx.fillStyle="#b45309";ctx.fillRect(20,38+b,6,2);
  }else if(m.type==="bat"){
    const flap=Math.sin(now/100+m.x)*10;
    ctx.fillStyle="#2e1065";ctx.beginPath();ctx.moveTo(23,24+b);ctx.quadraticCurveTo(10,1+b-flap,0,8+b-flap);ctx.lineTo(4,29+b);ctx.lineTo(12,24+b);ctx.lineTo(18,35+b);ctx.lineTo(23,29+b);ctx.lineTo(28,35+b);ctx.lineTo(34,24+b);ctx.lineTo(42,29+b);ctx.lineTo(46,8+b-flap);ctx.quadraticCurveTo(36,1+b-flap,23,24+b);ctx.fill();ctx.strokeStyle="#c4b5fd";ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(23,27+b,9,15,0,0,7);ctx.fill();ctx.fillStyle="#c4b5fd";ctx.beginPath();ctx.moveTo(17,17+b);ctx.lineTo(14,7+b);ctx.lineTo(22,15+b);ctx.moveTo(29,17+b);ctx.lineTo(33,7+b);ctx.lineTo(24,15+b);ctx.fill();eye(20,25+b,2);eye(27,25+b,2);
  }else if(m.type==="ghost"){
    ctx.fillStyle="#64748b66";ctx.beginPath();ctx.ellipse(23,45+b,16,4,0,0,7);ctx.fill();
    ctx.fillStyle=shell;ctx.beginPath();ctx.moveTo(5,43+b);ctx.lineTo(5,22+b);ctx.bezierCurveTo(5,0+b,41,0+b,41,22+b);ctx.lineTo(41,43+b);ctx.lineTo(32,37+b);ctx.lineTo(23,45+b);ctx.lineTo(14,37+b);ctx.closePath();ctx.fill();ctx.strokeStyle="#e0f2fe";ctx.lineWidth=1.5;ctx.stroke();
    shine(14,14+b,6,3);eye(17,26+b,2.7);eye(29,26+b,2.7);ctx.strokeStyle="#334155";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(23,33+b,4,0,Math.PI);ctx.stroke();
  }else if(m.type==="scorpion"){
    stroke([[22,23],[31,14],[37,8],[35,1]],c,5);ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.moveTo(35,0+b);ctx.lineTo(30,8+b);ctx.lineTo(39,6+b);ctx.closePath();ctx.fill();
    ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(23,30+b,15,10,0,0,7);ctx.fill();ctx.strokeStyle="#78350f";ctx.lineWidth=2;ctx.stroke();
    for(let i=0;i<3;i++){stroke([[12+i*2,31],[5+i*2,39],[2+i*2,43]],c,2.5);stroke([[31-i*2,31],[38-i*2,39],[41-i*2,43]],c,2.5)}
    stroke([[10,25],[3,19],[1,23]],"#fbbf24",4);stroke([[36,25],[43,19],[45,23]],"#fbbf24",4);eye(18,27+b,2);eye(28,27+b,2);
  }else if(m.type==="yeti"){
    ctx.fillStyle="#e2e8f0";ctx.beginPath();ctx.arc(23,25+b,20,0,7);ctx.fill();ctx.strokeStyle="#94a3b8";ctx.lineWidth=2;ctx.stroke();
    for(let i=0;i<9;i++){const a=i*Math.PI*2/9;ctx.fillStyle=i%2?"#cbd5e1":"#fff";ctx.beginPath();ctx.arc(23+Math.cos(a)*19,25+b+Math.sin(a)*17,5,0,7);ctx.fill()}
    ctx.fillStyle="#64748b";ctx.beginPath();ctx.arc(7,12+b,7,0,7);ctx.arc(39,12+b,7,0,7);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.ellipse(23,34+b,13,7,0,0,7);ctx.fill();eye(16,23+b,2.8);eye(30,23+b,2.8);ctx.fillStyle="#475569";ctx.beginPath();ctx.moveTo(20,31+b);ctx.lineTo(26,31+b);ctx.lineTo(23,35+b);ctx.fill();
  }else if(m.type==="knight"){
    stroke([[11,17],[4,10],[5,36],[13,31]],"#94a3b8",4);stroke([[35,17],[42,10],[41,36],[33,31]],"#94a3b8",4);
    ctx.fillStyle="#334155";rounded(9,15+b,28,29,5,"#334155");ctx.fillStyle=shell;ctx.beginPath();ctx.moveTo(23,1+b);ctx.lineTo(37,10+b);ctx.lineTo(35,29+b);ctx.lineTo(23,43+b);ctx.lineTo(11,29+b);ctx.lineTo(9,10+b);ctx.closePath();ctx.fill();ctx.strokeStyle="#e2e8f0";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#0f172a";ctx.fillRect(14,18+b,18,7);ctx.fillStyle="#fbbf24";ctx.fillRect(16,20+b,14,2);ctx.fillStyle="#cbd5e1";ctx.fillRect(20,29+b,6,12);ctx.fillStyle="#64748b";ctx.fillRect(7,32+b,32,4);
    ctx.strokeStyle="#e2e8f0";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,7+b);ctx.lineTo(44,39+b);ctx.stroke();ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.moveTo(42,3+b);ctx.lineTo(38,11+b);ctx.lineTo(46,11+b);ctx.fill();
  }else if(m.type==="dragon"){
    ctx.fillStyle="#7f1d1d";ctx.beginPath();ctx.moveTo(20,23+b);ctx.lineTo(0,1+b);ctx.lineTo(4,29+b);ctx.lineTo(16,34+b);ctx.lineTo(26,22+b);ctx.lineTo(46,1+b);ctx.lineTo(42,29+b);ctx.lineTo(30,34+b);ctx.closePath();ctx.fill();ctx.strokeStyle="#fca5a5";ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(17,19+b);ctx.lineTo(11,6+b);ctx.lineTo(21,13+b);ctx.lineTo(25,13+b);ctx.lineTo(35,6+b);ctx.lineTo(30,20+b);ctx.lineTo(38,36+b);ctx.lineTo(23,45+b);ctx.lineTo(8,36+b);ctx.closePath();ctx.fill();
    ctx.fillStyle=shell;rounded(15,18+b,16,23,6,shell);ctx.fillStyle="#fef08a";ctx.beginPath();ctx.moveTo(19,33+b);ctx.lineTo(23,40+b);ctx.lineTo(27,33+b);ctx.fill();eye(18,24+b,2);eye(29,24+b,2);
    stroke([[9,34],[3,41],[8,42]],"#fca5a5",3);ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.moveTo(23,37+b);ctx.lineTo(20,43+b);ctx.lineTo(26,43+b);ctx.fill();
  }else{
    ctx.fillStyle=shell;rounded(3,8+b,40,34,10,shell);eye(14,22+b);eye(31,22+b);
  }
  ctx.restore();
  const barW=isBoss?148:isMini?96:m.w;ctx.fillStyle="#111827";ctx.fillRect(cx-barW/2,y-15,barW,isBoss?9:isMini?7:5);ctx.fillStyle=isBoss?"#fbbf24":isMini?"#f472b6":"#ef4444";ctx.fillRect(cx-barW/2,y-15,barW*Math.max(0,m.hp/m.max),isBoss?9:isMini?7:5);

  const elemMult=getElemMultiplier(playerElem,m.elem);
  const elemColor=elemMult>1?"#4ade80":elemMult<1?"#94a3b8":null;
  const baseLabelColor=isBoss?"#fde047":isMini?"#f9a8d4":"#ffffff";
  const elemIcon=ELEMENTS[m.elem]?.icon||"";
  const mobLv=m.lv||(currentMap?.minLv||1);
  const prefixText=isBoss?`👑 BOSS ${m.name} • `:isMini?`⚔️ MINI ${m.name} • `:"";
  const tagText=`${elemIcon} LV.${mobLv}`;

  ctx.font=isBoss?"800 13px Kanit":isMini?"700 12px Kanit":"10px Kanit";
  ctx.textAlign="left";ctx.textBaseline="alphabetic";
  const wPrefix=prefixText?ctx.measureText(prefixText).width:0;
  const wTag=ctx.measureText(tagText).width;
  const startX=cx-(wPrefix+wTag)/2,textY=y-22;
  ctx.lineJoin="round";ctx.lineWidth=3.5;ctx.strokeStyle="rgba(2,6,23,0.92)";
  if(prefixText){ctx.strokeText(prefixText,startX,textY);ctx.fillStyle=baseLabelColor;ctx.fillText(prefixText,startX,textY)}
  ctx.strokeText(tagText,startX+wPrefix,textY);ctx.fillStyle=elemColor||baseLabelColor;ctx.fillText(tagText,startX+wPrefix,textY);
}

function traceCyberWingPath(cx,cy,hw,hh,wing,tilt){ctx.beginPath();ctx.moveTo(cx-hw-wing,cy+tilt*0.55);ctx.lineTo(cx-hw+10,cy-hh-tilt);ctx.lineTo(cx+hw-10,cy-hh+tilt);ctx.lineTo(cx+hw+wing,cy-tilt*0.55);ctx.lineTo(cx+hw-10,cy+hh+tilt);ctx.lineTo(cx-hw+10,cy+hh-tilt);ctx.closePath()}
function traceCyberInnerPath(cx,cy,hw,hh,cut){ctx.beginPath();ctx.moveTo(cx-hw+cut,cy-hh);ctx.lineTo(cx+hw-cut,cy-hh);ctx.lineTo(cx+hw,cy);ctx.lineTo(cx+hw-cut,cy+hh);ctx.lineTo(cx-hw+cut,cy+hh);ctx.lineTo(cx-hw,cy);ctx.closePath()}

function drawTitleTag(px,py,now){
  const t=getActiveTitle();if(!t)return;
  const tier=t.tier||0,cx=px+20,y=py-48,hue=(now*0.28)%360,rgbGrad=ctx.createLinearGradient(cx-135,y,cx+135,y);
  for(let i=0;i<=4;i++)rgbGrad.addColorStop(i/4,`hsl(${((hue+i*90)%360).toFixed(0)},100%,62%)`);
  ctx.save();const fontPx=tier>=7?15.5:tier>=4?14.5:13.5;ctx.font=`800 ${fontPx}px Kanit`;
  const label=`🏅 ${t.name}`,padX=22+Math.min(12,tier*1.1),w=Math.max(114,ctx.measureText(label).width+padX*2),hw=w/2,hh=15+(tier>=6?1.5:0),wing=14+Math.min(10,tier*0.9),tilt=3.5;
  if(tier>=2){const rad=ctx.createRadialGradient(cx,y,6,cx,y,hw+28);rad.addColorStop(0,t.rgb?`hsla(${hue.toFixed(0)},100%,62%,0.48)`:"rgba(251,191,36,0.28)");rad.addColorStop(1,"rgba(15,23,42,0)");ctx.fillStyle=rad;ctx.beginPath();ctx.arc(cx,y,hw+28,0,Math.PI*2);ctx.fill()}
  if(tier>=4){const dashShift=(now*0.08)%28;ctx.save();ctx.strokeStyle=rgbGrad;ctx.lineWidth=3.6;ctx.lineDashOffset=-dashShift;ctx.setLineDash([14,8]);traceCyberWingPath(cx,y,hw+6,hh+5,wing+8,tilt);ctx.stroke();ctx.strokeStyle=`hsla(${((hue+180)%360).toFixed(0)},100%,72%,0.92)`;ctx.lineWidth=2.6;ctx.lineDashOffset=dashShift*1.25;ctx.setLineDash([9,10]);traceCyberWingPath(cx,y,hw+13,hh+11,wing+15,tilt);ctx.stroke();ctx.restore()}
  ctx.shadowColor=t.rgb?`hsl(${hue.toFixed(0)},100%,58%)`:t.border;ctx.shadowBlur=14+tier*3.2;ctx.fillStyle="rgba(15,23,42,0.96)";ctx.strokeStyle=t.rgb?rgbGrad:t.border;ctx.lineWidth=t.rgb?5.2:3.2;traceCyberWingPath(cx,y,hw,hh,wing,tilt);ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;ctx.fillStyle="rgba(9,13,30,0.98)";ctx.strokeStyle=t.rgb?rgbGrad:t.border;ctx.lineWidth=t.rgb?3.6:2.2;traceCyberInnerPath(cx,y,hw-8,hh-3.5,14);ctx.fill();ctx.stroke();
  ctx.lineWidth=3.8;ctx.strokeStyle="rgba(2,6,23,0.96)";ctx.textAlign="center";ctx.textBaseline="middle";ctx.strokeText(label,cx,y+0.8);ctx.fillStyle=t.rgb?`hsl(${((hue+50)%360).toFixed(0)},100%,93%)`:t.text;ctx.fillText(label,cx,y+0.8);ctx.restore();
}

function drawVipTag(px,py,now){
  const tier=activeVipTier();
  if(tier<=0)return;
  const perk=VIP_PERKS[tier]||VIP_PERKS[0];
  const activeTitle=getActiveTitle();
  const titleTier=activeTitle?.tier||0;
  const titleOffsetY=titleTier>=7?64:titleTier>=4?62:60;
  const cx=px+20;
  const bob=Math.sin(now/240+px*0.02)*(tier>=6?3.5:2);
  const y=py-titleOffsetY-(tier>=6?36:30)+bob;
  const hue=(now*0.32)%360;
  const label=tier>=7?`👑 VIP 7 • x${perk.expMult}`:`💎 VIP ${tier} • x${perk.expMult}`;

  ctx.save();
  ctx.font=tier>=6?"900 14px Kanit":"800 12.5px Kanit";
  const padX=tier>=6?24:18;
  const w=Math.max(106,ctx.measureText(label).width+padX*2);
  const hw=w/2,hh=tier>=6?14.5:12,wing=10+tier*2.2;

  // แสงฟุ้งด้านหลังป้าย VIP
  const glowR=hw+(tier>=6?46:26);
  const rg=ctx.createRadialGradient(cx,y,4,cx,y,glowR);
  if(tier>=6){
    rg.addColorStop(0,`hsla(${hue.toFixed(0)},100%,66%,0.68)`);
    rg.addColorStop(0.55,`hsla(${((hue+160)%360).toFixed(0)},100%,58%,0.30)`);
    rg.addColorStop(1,"rgba(15,23,42,0)");
  }else if(tier>=4){
    rg.addColorStop(0,`hsla(${hue.toFixed(0)},98%,62%,0.48)`);
    rg.addColorStop(1,"rgba(15,23,42,0)");
  }else{
    const c=tier===3?"251,191,36":tier===2?"192,132,252":"56,189,248";
    rg.addColorStop(0,`rgba(${c},0.45)`);
    rg.addColorStop(1,"rgba(15,23,42,0)");
  }
  ctx.fillStyle=rg;
  ctx.beginPath();ctx.arc(cx,y,glowR,0,Math.PI*2);ctx.fill();

  const rgbGrad=ctx.createLinearGradient(cx-hw-wing,y,cx+hw+wing,y);
  for(let i=0;i<=5;i++)rgbGrad.addColorStop(i/5,`hsl(${((hue+i*72)%360).toFixed(0)},100%,64%)`);

  // ปีกพลังงานด้านข้างสำหรับขั้น 3-7
  if(tier>=3){
    const flap=Math.sin(now/160)*3;
    ctx.save();
    ctx.fillStyle=tier>=4?rgbGrad:"rgba(251,191,36,0.85)";
    ctx.globalAlpha=tier>=6?0.9:0.65;
    for(const side of [-1,1]){
      ctx.beginPath();
      ctx.moveTo(cx+side*(hw-2),y);
      ctx.lineTo(cx+side*(hw+wing+8),y-11+flap);
      ctx.lineTo(cx+side*(hw+wing*0.75),y+1);
      ctx.lineTo(cx+side*(hw+wing+4),y+10-flap);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // เส้นออร่าวิ่งรอบป้ายสำหรับขั้น 4-7
  if(tier>=4){
    const shift=(now*0.1)%28;
    ctx.save();
    ctx.strokeStyle=rgbGrad;
    ctx.lineWidth=tier>=6?3.2:2.2;
    ctx.lineDashOffset=-shift;
    ctx.setLineDash([14,8]);
    traceCyberWingPath(cx,y,hw+6,hh+4,wing*0.55,2.5);
    ctx.stroke();
    ctx.restore();
  }

  // ตัวป้ายหลัก
  const bgGrad=ctx.createLinearGradient(cx-hw,y-hh,cx+hw,y+hh);
  if(tier>=7){bgGrad.addColorStop(0,"#450a0a");bgGrad.addColorStop(0.5,"#1e1b4b");bgGrad.addColorStop(1,"#451a03")}
  else if(tier===6){bgGrad.addColorStop(0,"#0f172a");bgGrad.addColorStop(0.5,"#3b0764");bgGrad.addColorStop(1,"#082f49")}
  else if(tier>=4){bgGrad.addColorStop(0,"#090d1e");bgGrad.addColorStop(1,"#1e293b")}
  else if(tier===3){bgGrad.addColorStop(0,"#78350f");bgGrad.addColorStop(1,"#b45309")}
  else if(tier===2){bgGrad.addColorStop(0,"#4c1d95");bgGrad.addColorStop(1,"#6d28d9")}
  else{bgGrad.addColorStop(0,"#0c4a6e");bgGrad.addColorStop(1,"#0369a1")}

  ctx.shadowColor=tier>=4?`hsl(${hue.toFixed(0)},100%,60%)`:"#fbbf24";
  ctx.shadowBlur=tier>=6?24:12;
  ctx.fillStyle=bgGrad;
  ctx.strokeStyle=tier>=4?rgbGrad:(tier===3?"#fde047":"#7dd3fc");
  ctx.lineWidth=tier>=6?3.8:2.4;
  traceCyberInnerPath(cx,y,hw,hh,10);
  ctx.fill();
  ctx.stroke();

  // มงกุฎทองด้านบนสำหรับ VIP 7
  if(tier>=7){
    const crownY=y-hh-5;
    ctx.fillStyle="#fde047";
    ctx.beginPath();
    ctx.moveTo(cx-15,crownY);
    ctx.lineTo(cx-17,crownY-12);
    ctx.lineTo(cx-7,crownY-5);
    ctx.lineTo(cx,crownY-15);
    ctx.lineTo(cx+7,crownY-5);
    ctx.lineTo(cx+17,crownY-12);
    ctx.lineTo(cx+15,crownY);
    ctx.closePath();
    ctx.fill();
  }

  // แสงกวาดผ่านป้ายสำหรับขั้น 5-7
  if(tier>=5){
    const sheenX=cx-hw+((now*0.16)%(w+44))-22;
    const sg=ctx.createLinearGradient(sheenX-16,y,sheenX+16,y);
    sg.addColorStop(0,"rgba(255,255,255,0)");
    sg.addColorStop(0.5,"rgba(255,255,255,0.62)");
    sg.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=sg;
    traceCyberInnerPath(cx,y,hw,hh,10);
    ctx.fill();
  }

  // ประกายดาวโคจรเล็กๆ รอบป้ายสำหรับขั้น 5-7
  if(tier>=5){
    const sparks=tier>=7?6:4;
    for(let i=0;i<sparks;i++){
      const ang=(now*0.0032)+(i*Math.PI*2)/sparks;
      const sx=cx+Math.cos(ang)*(hw+14);
      const sy=y+Math.sin(ang)*(hh+8);
      const sr=1.6+Math.sin(now*0.01+i)*0.9;
      ctx.fillStyle=`hsl(${((hue+i*55)%360).toFixed(0)},100%,80%)`;
      ctx.beginPath();ctx.arc(sx,sy,Math.max(1,sr),0,Math.PI*2);ctx.fill();
    }
  }

  ctx.shadowBlur=0;
  ctx.lineWidth=3.8;
  ctx.strokeStyle="rgba(2,6,23,0.96)";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.strokeText(label,cx,y+0.6);
  ctx.fillStyle=tier>=6?`hsl(${((hue+60)%360).toFixed(0)},100%,92%)`:"#fef08a";
  ctx.fillText(label,cx,y+0.6);
  ctx.restore();
}

function drawGodRgbPillar(px,py,now,hue){
  const cx=px+20,bottomY=py+65,pillarH=Math.max(innerHeight+260,py+320);
  const pillarW=(innerWidth<640?92:136)+Math.sin(now*0.008)*16;
  ctx.save();
  ctx.globalCompositeOperation="lighter";

  const beamGrad=ctx.createLinearGradient(cx,bottomY+6,cx,bottomY-pillarH);
  beamGrad.addColorStop(0,`hsla(${(hue%360).toFixed(0)},100%,62%,0.78)`);
  beamGrad.addColorStop(0.45,`hsla(${((hue+120)%360).toFixed(0)},100%,58%,0.38)`);
  beamGrad.addColorStop(1,`hsla(${((hue+240)%360).toFixed(0)},100%,52%,0)`);
  ctx.fillStyle=beamGrad;
  ctx.fillRect(cx-pillarW/2,bottomY-pillarH,pillarW,pillarH+6);

  const coreW=pillarW*0.36;
  const coreGrad=ctx.createLinearGradient(cx,bottomY+4,cx,bottomY-pillarH*0.86);
  coreGrad.addColorStop(0,"rgba(255,255,255,0.9)");
  coreGrad.addColorStop(0.55,`hsla(${((hue+50)%360).toFixed(0)},100%,78%,0.35)`);
  coreGrad.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=coreGrad;
  ctx.fillRect(cx-coreW/2,bottomY-pillarH*0.86,coreW,pillarH*0.86);

  const streaks=innerWidth<640?4:7;
  for(let i=0;i<streaks;i++){
    const p=((now*0.0014+i*(1/streaks))%1);
    const ox=(Math.sin(i*2.35)*0.42)*pillarW;
    const sy=bottomY-p*(pillarH*0.92);
    const sLen=24+p*18;
    ctx.strokeStyle=`hsla(${((hue+i*52)%360).toFixed(0)},100%,72%,${(1-p)*0.85})`;
    ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(cx+ox,sy);ctx.lineTo(cx+ox,sy-sLen);ctx.stroke();
  }

  ctx.strokeStyle=`hsla(${(hue%360).toFixed(0)},100%,68%,0.95)`;
  ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(cx,bottomY,pillarW*0.66,10,0,0,Math.PI*2);ctx.stroke();
  ctx.restore();
}

function drawOwnNameplate(px,py,now){
  const isGM=Boolean(admin);
  const rank=isGM?"👑 GM":getNobleTitle(state.level,playerGender);
  const rankColor=getNobleColor(state.level,isGM);
  const suffix=`  ${getTownDisplayName()} • LV.${state.level}`;
  const cx=px+20,y=py-15;
  ctx.save();
  ctx.font="700 11px Kanit";
  ctx.textAlign="left";
  const rankWidth=ctx.measureText(rank).width;
  const suffixWidth=ctx.measureText(suffix).width;
  const w=rankWidth+suffixWidth+18,h=19,left=cx-w/2,top=y-10;
  ctx.fillStyle="rgba(15,23,42,.94)";
  ctx.beginPath();ctx.roundRect(left,top,w,h,6);ctx.fill();
  if(isGM){
    const hue=(now/18)%360;
    const border=ctx.createLinearGradient(left,top,left+w,top+h);
    for(let i=0;i<=6;i++)border.addColorStop(i/6,`hsl(${(hue+i*60)%360},100%,65%)`);
    ctx.strokeStyle=border;ctx.lineWidth=2;ctx.shadowColor=`hsl(${hue},100%,65%)`;ctx.shadowBlur=8;
  }else{
    ctx.strokeStyle=rankColor;ctx.lineWidth=1.4;ctx.shadowColor=rankColor;ctx.shadowBlur=5;
  }
  ctx.beginPath();ctx.roundRect(left,top,w,h,6);ctx.stroke();ctx.shadowBlur=0;
  const textX=cx-(rankWidth+suffixWidth)/2;
  ctx.textBaseline="middle";ctx.fillStyle=rankColor;ctx.fillText(rank,textX,y);
  ctx.fillStyle="#F8FAFC";ctx.fillText(suffix,textX+rankWidth,y);
  ctx.restore();
}

function drawCharacter(px,py){
  const f=state.face,now=performance.now(),isMax=state.level>=MAX_LEVEL,isAwakened=state.level>=120,aura=ELEMENTS[playerElem]||ELEMENTS.fire;
  const eqWeapon=GEAR_ITEMS[equippedGear.weapon]||null,eqBack=GEAR_ITEMS[equippedGear.back]||null,eqAura=GEAR_ITEMS[equippedGear.aura]||null;
  const moving=keys.left||keys.right||(auto&&hasVip()),bob=state.grounded?(moving?Math.sin(state.runPhase)*2.5:Math.sin(now/300)*1.2):-3;
  const legSwing=state.grounded?(moving?Math.sin(state.runPhase)*6:0):5,atkSwing=state.atkAnim>0?Math.sin((1-state.atkAnim/0.24)*Math.PI):0,hue=(now*0.26)%360;
  if(canGod())drawGodRgbPillar(px,py,now,hue*1.2);
  ctx.fillStyle="#0006";ctx.beginPath();ctx.ellipse(px+20,py+65,20,5.5,0,0,7);ctx.fill();
  if(equipFlashTimer>0){const p=1-(equipFlashTimer/0.75),radius=26+p*58,fHue=(equipFlashHue+p*240)%360;ctx.save();ctx.globalAlpha=(1-p)*0.95;ctx.strokeStyle=`hsl(${fHue.toFixed(0)}, 98%, 62%)`;ctx.lineWidth=7*(1-p)+2;ctx.beginPath();ctx.arc(px+20,py+34,radius,0,Math.PI*2);ctx.stroke();ctx.restore()}
  {const cx=px+20,cy=py+62,dashOffset=(now*0.075)%32;ctx.save();ctx.strokeStyle=eqAura?.rgb?`hsl(${hue.toFixed(0)},100%,60%)`:`rgb(${aura.ring1})`;ctx.lineWidth=4.2;ctx.lineDashOffset=-dashOffset;ctx.setLineDash([16,9]);ctx.beginPath();ctx.ellipse(cx,cy,40,13.5,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=eqAura?.rgb?`hsl(${((hue+180)%360).toFixed(0)},100%,68%)`:`rgb(${aura.ring2})`;ctx.lineWidth=3.6;ctx.lineDashOffset=dashOffset*1.25;ctx.setLineDash([11,11]);ctx.beginPath();ctx.ellipse(cx,cy,50,17,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
  if(isAwakened||canGod()||hasVip()){const pulse=0.78+0.22*Math.sin(now/150);ctx.save();ctx.strokeStyle=canGod()?`rgba(251,191,36,${pulse})`:`rgba(${aura.mid},${pulse})`;ctx.lineWidth=canGod()?3.8:2.8;ctx.beginPath();ctx.ellipse(px+20,py+34,canGod()?35:29,39,0,0,7);ctx.stroke();ctx.restore()}
  if(eqBack){const flap=Math.sin(now/140)*0.18,pal=getGearPalette(eqBack,now,90);ctx.save();ctx.translate(px+20-f*8,py+34+bob);ctx.fillStyle=pal.color;ctx.globalAlpha=0.9;for(const side of [-1,1]){ctx.save();ctx.rotate(side*(0.35+flap));ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(side*28,-22,side*38,-2);ctx.quadraticCurveTo(side*20,10,0,6);ctx.closePath();ctx.fill();ctx.restore()}ctx.restore()}
  const legL=py+47+bob+legSwing,legR=py+47+bob-legSwing;
  rounded(px+10,py+45+bob,8,12,3,"#1e293b");rounded(px+22,py+45+bob,8,12,3,"#1e293b");rounded(px+8,legL+7,12,7,3,"#78350f");rounded(px+20,legR+7,12,7,3,"#78350f");
  const bodyGrad=ctx.createLinearGradient(px,py+25,px,py+50);bodyGrad.addColorStop(0,isMax||canGod()?"#fef08a":"#38bdf8");bodyGrad.addColorStop(1,isMax||canGod()?"#d97706":"#0369a1");
  rounded(px+8,py+27+bob,24,22,7,bodyGrad);
  const hy=py+15+bob;ctx.fillStyle="#fde68a";ctx.beginPath();ctx.moveTo(px+7,hy-8);ctx.quadraticCurveTo(px+20,hy-17,px+33,hy-8);ctx.quadraticCurveTo(px+33,hy+10,px+20,hy+15);ctx.quadraticCurveTo(px+7,hy+10,px+7,hy-8);ctx.fill();
  const eyeX=px+20+f*6;rounded(eyeX-6,hy-3,5,7,2.5,"#0f172a");rounded(eyeX+2,hy-3,5,7,2.5,"#0f172a");
  const wPal=getGearPalette(eqWeapon,now,180),wPlus=eqWeapon?getGearPlus(eqWeapon.id):0;
  ctx.save();ctx.translate(px+20+f*11,py+34+bob);ctx.rotate(f*(0.25-atkSwing*1.35));rounded(-4,-3,13,7,3,"#fde68a");rounded(12,-7,3,14,1.5,eqWeapon?wPal.color:"#fbbf24");ctx.fillStyle=eqWeapon?wPal.glow:(isMax||canGod()?"#fef08a":"#e2e8f0");ctx.beginPath();ctx.moveTo(15,-5);ctx.lineTo(eqWeapon?(52+Math.min(18,wPlus*1.1)):44,-1);ctx.lineTo(15,5);ctx.closePath();ctx.fill();ctx.restore();
  pixelFx.render(ctx,px,py,f);
  drawTitleTag(px,py,now);
  drawOwnNameplate(px,py,now);
  drawVipTag(px,py,now);
}

function triggerJump(){if(state.grounded){state.vy=currentMap?.isTown?-760:-620;state.grounded=false}}
function useHealPotion(){
  if(isRespawningFromDeath||healCd>0)return;
  const hpRatio=state.hp/Math.max(1,state.maxHp),mpRatio=state.mp/Math.max(1,state.maxMp);
  let needHp=hpRatio<0.85,needMp=mpRatio<0.5;
  if(!needHp&&!needMp){
    if(hpRatio<0.99||mpRatio<0.99){if(hpRatio<=mpRatio)needHp=true;else needMp=true}
    else{toast("HP/MP เต็มอยู่แล้ว");return}
  }
  const preferred=getPotionTierForLevel(state.level),hpTier=needHp?pickBestPotionTier(state.hpPotions,preferred):null,mpTier=needMp?pickBestPotionTier(state.mpPotions,preferred):null;
  if(!hpTier&&!mpTier){toast("ยา HP/MP หมด — ซื้อใน Shop หรือตีมอนเก็บยาเพิ่ม");return}
  healCd=HEAL_CD_MAX;const msgs=[];
  if(hpTier){state.hpPotions[hpTier]=Math.max(0,(state.hpPotions[hpTier]||0)-1);const t=POTION_TIERS[hpTier],hpGain=Math.max(t.hpFlat,Math.round(state.maxHp*t.hpPct));state.hp=Math.min(state.maxHp,state.hp+hpGain);msgs.push(`+${hpGain} HP (${t.label})`)}
  if(mpTier){state.mpPotions[mpTier]=Math.max(0,(state.mpPotions[mpTier]||0)-1);const t=POTION_TIERS[mpTier],mpGain=Math.max(t.mpFlat,Math.round(state.maxMp*t.mpPct));state.mp=Math.min(state.maxMp,state.mp+mpGain);msgs.push(`+${mpGain} MP (${t.label})`)}
  audioFx.playSfx("heal");spawnBurst(state.x+20,state.y+32,"#4ade80",10);pushFeed("🧪 "+msgs.join(" • "),"#4ade80","#22c55e");ui(true);
}
function collectDrops(range=getPickupRadius(),forceMagnet=false){for(const d of drops){const dist=Math.hypot((state.x+20)-d.x,(state.y+36)-d.y);if(dist<=range||forceMagnet)d.magnet=true}}

function spawnMobDrops(m){
  const perk=getCurrentVipPerk(),mesoMult=Number(perk.mesoMult||1),dropMult=Number(perk.dropMult||1);
  const isBoss=m.rank==="boss",isMini=m.rank==="mini",count=canGod()?(isBoss?3:1):(isBoss?6:isMini?3:m.meso>=50?2:1);
  const totalMeso=Math.max(1,Math.round(m.meso*mesoMult));
  for(let i=0;i<count;i++)drops.push({kind:"meso",x:m.x+m.w/2+(Math.random()-.5)*52,y:m.y+12,vx:(Math.random()-.5)*220,vy:-290-Math.random()*120,groundY:groundY()-14,grounded:false,magnet:autoLoot,val:Math.max(1,Math.round(totalMeso/count)),phase:Math.random()*6.28,ttl:28});
  const gemChance=isBoss?0.04:isMini?0.015:0.004;if(!canGod()&&Math.random()<gemChance){const gemId=pickGemColor(),gem=GEM_TYPES[gemId];drops.push({kind:"map_gem",gemId,x:m.x+m.w/2+(Math.random()-.5)*46,y:m.y+4,vx:(Math.random()-.5)*170,vy:-320-Math.random()*80,groundY:groundY()-14,grounded:false,magnet:autoLoot,val:1,phase:Math.random()*6.28,ttl:40});pushFeed(`✨ มีอัญมณี ${gem.name} ดรอป!`,gem.color,gem.color)}
  const tier=getMobPotionTier(m,currentMap),tierInfo=POTION_TIERS[tier]||POTION_TIERS.s;
  const dropChance=Math.min(1,(isBoss?1:isMini?0.75:0.42)*dropMult);
  if(Math.random()<dropChance){const kind=Math.random()<0.6?"hp_potion":"mp_potion";drops.push({kind,tier,x:m.x+m.w/2+(Math.random()-.5)*44,y:m.y+8,vx:(Math.random()-.5)*180,vy:-300-Math.random()*90,groundY:groundY()-14,grounded:false,magnet:autoLoot,val:isBoss?3:isMini?2:1,phase:Math.random()*6.28,ttl:34});if(!canGod())pushFeed(`ดรอป ${kind==="hp_potion"?"❤️ HP":"💙 MP"} ${tierInfo.label}`,"#fde047","#f59e0b")}
  trimFxBuffers();
}

function applyDamageToMobs(rangeX,mult,prefix,defaultColor,isUlti=false){
  let hitAny=false,critAny=false,leveledUp=false;
  const effAtk=getEffectiveAtk(),perk=getCurrentVipPerk(),critChance=Math.min(0.95,CRIT_CHANCE+Number(perk.critAdd||0));
  for(const m of mobs){
    const dx=m.x-state.x,inFront=(dx*state.face)>=-55||isUlti||canGod();
    if(inFront&&Math.abs(dx)<rangeX+m.w*0.5){
      const elemMult=getElemMultiplier(playerElem,m.elem),isCrit=Math.random()<critChance,dmg=Math.max(1,Math.round(effAtk*mult*elemMult*(isCrit?CRIT_MULT:1)));
      m.hp-=dmg;m.hitFlash=0.12;hitAny=true;if(isCrit)critAny=true;
      if(isUlti&&isCrit&&perk.critUltFx){state.shake=Math.max(state.shake,14);spawnBurst(m.x+m.w/2,m.y+m.h*0.4,"#fde047",16)}
      const tag=elemMult>1?" ↑15%":elemMult<1?" ↓25%":"",dmgLabel=isCrit?`💥 ${dmg.toLocaleString()}!${tag}`:`${prefix}${dmg.toLocaleString()}${tag}`;
      const dmgColor=isCrit?"#ff4d8d":elemMult>1?"#4ade80":elemMult<1?"#94a3b8":canGod()?"#fef08a":defaultColor;
      const anchorY=m.y+m.h*0.18-(m.rank==="boss"?12:m.rank==="mini"?6:0);
      addText(m.x+m.w/2,anchorY,dmgLabel,dmgColor,{
        crit:isCrit,
        ult:isUlti,
        big:m.rank==="boss",
        center:false,
        life:isUlti?0.85:isCrit?0.75:0.6
      });
      if(isCrit)spawnBurst(m.x+m.w/2,m.y+m.h*0.4,"#ff4d8d",6);
      if(m.hp<=0){
        const lvGapBonus=1+Math.max(0,state.level-(currentMap?.minLv||1))*0.012,is100=canExp100()||hasExp100Gift();
        const vipExpMult=Number(perk.expMult||1);
        const gainExp=Math.max(1,Math.round(m.exp*lvGapBonus*(is100?100:vipExpMult)));
        if(state.level<MAX_LEVEL){state.exp+=gainExp}else{state.overExp=(state.overExp||0)+gainExp}
        pushFeed(`+${gainExp.toLocaleString()} ${state.level>=MAX_LEVEL?"สะสม":"EXP"}${is100?" x100":vipExpMult>1?` x${vipExpMult}`:""}`,is100?"#34d399":"#fde047","#22c55e");
        if(m.rank==="boss"){hideBossAlert();bossSpawnTimer=BOSS_RESPAWN_SEC;toast(`👑 ปราบ ${m.name} สำเร็จ!`)}
        else if(m.rank==="mini"){hideBossAlert();miniSpawnTimer=MINI_RESPAWN_SEC;toast(`⚔️ ปราบ ${m.name} สำเร็จ!`)}
        spawnMobDrops(canGod()?{...m,meso:m.meso*5}:m);
        spawnBurst(m.x+m.w/2,m.y+m.h/2,m.rank==="boss"?"#fbbf24":"#fde047",m.rank==="boss"?24:m.rank==="mini"?14:7);
        while(state.level<MAX_LEVEL&&state.exp>=state.maxExp){state.exp-=state.maxExp;state.level++;const growth=state.level>120?1.045:1.11,step=state.level>120?18:24;state.maxExp=Math.round(state.maxExp*growth+state.level*step);state.maxHp+=55;state.hp=state.maxHp;state.maxMp+=12;state.mp=state.maxMp;state.atk+=18;leveledUp=true;toast("LEVEL UP! Lv."+state.level)}
        if(state.level>=MAX_LEVEL){state.level=MAX_LEVEL;if(state.exp>state.maxExp)state.overExp=(state.overExp||0)+(state.exp-state.maxExp);state.exp=state.maxExp}
      }
    }
  }
  if(hitAny&&!isUlti)audioFx.playSfx(critAny?"crit":"hit");
  if(leveledUp){audioFx.playSfx("levelup");syncMapByLevel(true)}
  if(!hitAny)addText(state.x+state.face*45,state.y-58,prefix||"/",defaultColor);
  mobs=mobs.filter(m=>m.hp>0);if(!mobs.some(m=>m.rank==="boss"||m.rank==="mini"))hideBossAlert();
  dirtyUi=true;return hitAny;
}

function attack(skill=false){
  if(isRespawningFromDeath)return;
  if(currentMap?.isTown){toast("ในเมืองเฮเนซิสเป็น Safe Zone ห้ามโจมตี");return}
  const cls=CLASSES[playerClass]||CLASSES.warrior,aura=ELEMENTS[playerElem]||ELEMENTS.fire,gearBonus=getGearBonus();
  if(skill){if(!canGod()&&(skillCd>0||state.mp<12))return;if(!canGod())state.mp-=12;skillCd=canGod()?.16:.55;state.skillAnim=cls.id==="mage"?0.34:0.25;audioFx.playSfx("skill");pixelFx.trigger(cls.id==="mage"?"orb":cls.id==="archer"?"volley":"slash",state.face,playerElem);spawnBurst(state.x+state.face*95,state.y+26,`rgb(${aura.ring1})`,10)}
  else{if(!canGod()&&attackCd>0)return;attackCd=canGod()?.09:.22;if(cls.id==="archer"||cls.id==="warrior")pixelFx.trigger(cls.id==="archer"?"volley":"slash",state.face,playerElem)}
  state.atkAnim=skill?0.24:0.16;
  const godMult=canGod()?10:1,rangeX=((skill?220:115)*cls.rangeMult+gearBonus.range)*(canGod()?1.3:1),mult=(skill?2.15:1)*godMult;
  const hitAny=applyDamageToMobs(rangeX,mult,skill?"✦":"",skill?"#38bdf8":"#fde047",false);
  if(hitAny&&!canGod())hitstop=Math.max(hitstop,cls.id==="mage"?(skill?0.04:0.02):0.03);
}
function castUlti(){
  if(isRespawningFromDeath)return;
  if(currentMap?.isTown){toast("ในเมืองเฮเนซิสเป็น Safe Zone ห้ามใช้อัลติ");return}
  const cls=CLASSES[playerClass]||CLASSES.warrior,aura=ELEMENTS[playerElem]||ELEMENTS.fire,gearBonus=getGearBonus();
  if(!canGod()){if(ultiCd>0){if(!auto)toast(`อัลติยังไม่พร้อม (${ultiCd.toFixed(1)}s)`);return}if(state.mp<cls.mpCost){if(!auto)toast(`MP ไม่พอ (ต้องการ ${cls.mpCost})`);return}state.mp-=cls.mpCost}
  ultiCd=canGod()?.9:cls.cd;state.ultiAnim=0.72;state.shake=canGod()?Math.min(state.shake,3):(cls.id==="mage"?10:6);state.atkAnim=0.24;
  audioFx.playSfx("ulti");
  pixelFx.trigger(cls.id==="mage"?"nova":cls.id==="archer"?"storm":"dragon",state.face,playerElem);
  const godMult=canGod()?10:1,rangeX=((cls.id==="archer"?430:cls.id==="mage"?370:270)+gearBonus.range)*(canGod()?1.25:1);
  const hitAny=applyDamageToMobs(rangeX,cls.ultiMult*godMult,"★ULT ",`rgb(${aura.core})`,true);
  if(hitAny&&!canGod())hitstop=Math.max(hitstop,cls.id==="mage"?0.11:cls.id==="warrior"?0.09:0.08);
}

function update(dt){
  if(hitstop>0){hitstop=Math.max(0,hitstop-dt);pixelFx.step(dt*0.35);state.shake=Math.max(0,state.shake-dt*14);uiCdAccumulator+=dt;if(uiCdAccumulator>=0.12){uiCdAccumulator=0;ui()}return}
  pixelFx.step(dt);attackCd=Math.max(0,attackCd-dt);skillCd=Math.max(0,skillCd-dt);ultiCd=Math.max(0,ultiCd-dt);healCd=Math.max(0,healCd-dt);equipFlashTimer=Math.max(0,equipFlashTimer-dt);mapPortalCooldown=Math.max(0,mapPortalCooldown-dt);
  state.atkAnim=Math.max(0,state.atkAnim-dt);state.skillAnim=Math.max(0,state.skillAnim-dt);state.ultiAnim=Math.max(0,state.ultiAnim-dt);state.shake=Math.max(0,state.shake-dt*28);state.mp=Math.min(state.maxMp,state.mp+dt*(playerClass==="mage"?4.5:2.8));

  if(isRespawningFromDeath){
    deathRespawnTimer-=dt;
    state.shake=Math.max(0,state.shake-dt*18);
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=420*dt;p.life-=dt}
    particles=particles.filter(p=>p.life>0);
    if(deathRespawnTimer<=0){
      isRespawningFromDeath=false;
      const penalty=Math.min(state.mesos,Math.max(0,Math.round(state.mesos*0.03)));
      state.mesos=Math.max(0,state.mesos-penalty);
      state.hp=Math.max(1,Math.round(state.maxHp*0.6));
      state.mp=Math.max(1,Math.round(state.maxMp*0.6));
      town.warpToTown(true);
      toast(penalty>0?`💀 ตายแล้วกลับเมือง • หักค่าชุบ ${penalty.toLocaleString()} Meso`:"💀 ตายแล้วกลับเมือง • ฟื้น HP/MP 60%");
      save(true);
    }
    uiCdAccumulator+=dt;if(uiCdAccumulator>=0.12){uiCdAccumulator=0;ui()}
    return;
  }

  const floor=groundY()-66,speed=canGod()?390:260;let moved=false;
  if(keys.left){state.x-=speed*dt;state.face=-1;moved=true}if(keys.right){state.x+=speed*dt;state.face=1;moved=true}if(keys.jump)triggerJump();

  if(currentMap?.isTown){
    if(keys.down&&state.grounded&&state.y<floor-4){state.y+=8;state.grounded=false;state.vy=120}
    state.vy+=1500*dt;state.y+=state.vy*dt;
    town.update(dt);
    if(moved)state.runPhase+=dt*14;
    for(const ap of ambientParticles){ap.x+=ap.spdX*dt+Math.sin(performance.now()/900+ap.phase)*6*dt;ap.y+=ap.spdY*dt;if(ap.y>groundY())ap.y=10;if(ap.y<0)ap.y=groundY()-10;if(ap.x<0)ap.x=TOWN_WIDTH;if(ap.x>TOWN_WIDTH)ap.x=0}
    cam=Math.max(0,Math.min(Math.max(0,TOWN_WIDTH-innerWidth),state.x-innerWidth/2));
    uiCdAccumulator+=dt;if(uiCdAccumulator>=0.15){uiCdAccumulator=0;ui()}
    return;
  }

  state.vy+=1500*dt;state.y+=state.vy*dt;if(state.y>=floor){state.y=floor;state.vy=0;state.grounded=true}state.x=Math.max(20,Math.min(1550,state.x));updateMapPortalTransition();
  const normalCount=mobs.filter(m=>m.rank==="normal").length;
  const miniCount=mobs.filter(m=>m.rank==="mini").length;
  const bossCount=mobs.filter(m=>m.rank==="boss").length;

  if(normalCount<22){
    normalSpawnTimer-=dt;
    if(normalSpawnTimer<=0){
      const need=Math.min(4,22-normalCount);
      for(let i=0;i<need;i++)mobs.push(spawn("normal"));
      normalSpawnTimer=1.2;
    }
  }else{
    normalSpawnTimer=1.2;
  }

  if(miniCount<1){miniSpawnTimer-=dt;if(miniSpawnTimer<=0){const mb=spawn("mini");mobs.push(mb);miniSpawnTimer=MINI_RESPAWN_SEC;showBossAlert(mb)}}
  if(bossCount<1){bossSpawnTimer-=dt;if(bossSpawnTimer<=0){const b=spawn("boss");mobs.push(b);bossSpawnTimer=BOSS_RESPAWN_SEC;showBossAlert(b)}}
  if(miniCount===0&&bossCount===0&&$("bossAlert")?.classList.contains("show"))hideBossAlert();
  for(const m of mobs){
    m.y=groundY()-m.h;m.atkCd=Math.max(0,(m.atkCd||0)-dt);m.hitFlash=Math.max(0,(m.hitFlash||0)-dt);m.x+=m.dir*(m.rank==="boss"?20:m.rank==="mini"?28:35)*dt;if(m.x<20||m.x>1550)m.dir*=-1;
    const reachX=m.rank==="boss"?112:m.rank==="mini"?82:54;
    if(!canGod()&&Math.abs((m.x+m.w/2)-(state.x+20))<reachX&&Math.abs(m.y-state.y)<76&&m.atkCd<=0){
      m.atkCd=m.rank==="boss"?1.5:1.25;
      const rawDmg=Math.max(2,Math.round(m.atk*(1+(currentMap?.minLv||1)*0.08)*getElemMultiplier(m.elem,playerElem)));
      const finalDmg=Math.max(1,Math.round(rawDmg*(100/(100+getEffectiveDef()))));
      state.hp=Math.max(0,state.hp-finalDmg);
      state.shake=Math.max(state.shake,m.rank==="boss"?7:3.5);
      spawnBurst(state.x+20,state.y+30,"#fb7185",5);
      addText(state.x+20,state.y-26,`-${finalDmg}`,"#fb7185");
      const refRate=getReflectRate();
      if(refRate>0){
        const refDmg=Math.max(1,Math.round(rawDmg*refRate));
        m.hp-=refDmg;m.hitFlash=0.12;
        spawnBurst(m.x+m.w/2,m.y+m.h*0.4,"#c084fc",6);
        addText(m.x+m.w/2,m.y-34,`↩ -${refDmg}`,"#e879f9",{big:true});
        if(m.hp<=0)mobs=mobs.filter(x=>x.hp>0);
      }
      if(state.hp<=0){triggerPlayerDeathRespawn();break}
    }
  }
  if(canGod()){state.hp=state.maxHp;state.mp=state.maxMp}
  if(!isRespawningFromDeath&&auto&&(hasVip()||canGod())){
    if((state.hp<state.maxHp*0.45||state.mp<state.maxMp*0.25)&&healCd<=0)useHealPotion();
    const m=mobs.slice().sort((a,b)=>(b.rank==="boss"?2:b.rank==="mini"?1:0)-(a.rank==="boss"?2:a.rank==="mini"?1:0)||Math.abs(a.x-state.x)-Math.abs(b.x-state.x))[0];
    if(m){const d=m.x-state.x;if(Math.abs(d)>85){state.x+=Math.sign(d)*speed*dt;state.face=Math.sign(d);moved=true}else{state.face=d>=0?1:-1;if(ultiCd<=0&&state.mp>=25)castUlti();else if(skillCd<=0&&state.mp>=12)attack(true);else attack(false)}}
    collectDrops(getPickupRadius(),true);
  }
  if(moved)state.runPhase+=dt*14;
  for(const d of drops){
    d.ttl=(d.ttl??30)-dt;
    if(!d.grounded){d.vy+=1200*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;if(d.y>=d.groundY){d.y=d.groundY;d.vy=0;d.vx=0;d.grounded=true}}
    if(autoLoot||d.magnet){const dx=(state.x+20)-d.x,dy=(state.y+36)-d.y,dist=Math.hypot(dx,dy);if(dist<getPickupRadius()||d.magnet){const spd=Math.max(260,dist*8.5);d.x+=(dx/Math.max(1,dist))*spd*dt;d.y+=(dy/Math.max(1,dist))*spd*dt}}
    if(Math.hypot((state.x+20)-d.x,(state.y+36)-d.y)<44){
      const kind=d.kind||"meso";
      if(kind==="map_gem"){const gem=GEM_TYPES[d.gemId]||GEM_TYPES.emerald;mapGemInventory[d.gemId]=(mapGemInventory[d.gemId]||0)+Math.max(1,d.val||1);addText(d.x,d.y-10,`+1 ${gem.name}`,gem.color);pushFeed(`เก็บอัญมณี ${gem.name} แล้ว`,gem.color,gem.color)}
      else if(kind==="hp_potion"||kind==="mp_potion"){const tier=POTION_TIERS[d.tier]?d.tier:"s",amt=Math.max(1,d.val||1);if(kind==="hp_potion")state.hpPotions[tier]=(state.hpPotions[tier]||0)+amt;else state.mpPotions[tier]=(state.mpPotions[tier]||0)+amt;addText(d.x,d.y-10,`+${amt} ${kind==="hp_potion"?"HP":"MP"} ${POTION_TIERS[tier].label}`,kind==="hp_potion"?"#fda4af":"#7dd3fc");pushFeed(`เก็บ ${kind==="hp_potion"?"❤️ HP":"💙 MP"} ${POTION_TIERS[tier].label} +${amt}`,"#4ade80","#22c55e")}
      else{state.mesos+=d.val;addText(d.x,d.y-10,"+"+d.val+" M");pushFeed(`เก็บ +${Number(d.val).toLocaleString()} Meso`,"#fef08a","#f59e0b")}
      audioFx.playSfx("loot");d.done=true;dirtyUi=true;
    }
  }
  drops=drops.filter(d=>!d.done&&(d.ttl??1)>0);
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=420*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
  for(const ap of ambientParticles){ap.x+=ap.spdX*dt+Math.sin(performance.now()/900+ap.phase)*6*dt;ap.y+=ap.spdY*dt;if(ap.y>groundY())ap.y=10;if(ap.y<0)ap.y=groundY()-10;if(ap.x<0)ap.x=1600;if(ap.x>1600)ap.x=0}
  for(const t of texts){t.y+=t.vy*dt;t.vy*=0.94;t.life-=dt}texts=texts.filter(t=>t.life>0);
  cam=Math.max(0,Math.min(1600-innerWidth,state.x-innerWidth/2));
  uiCdAccumulator+=dt;if(dirtyUi||uiCdAccumulator>=0.12){uiCdAccumulator=0;dirtyUi=false;ui()}
}

function getAdjacentCombatMap(direction){
  // The left exit of the first field leads back to Henesys Town.
  if(direction<0&&currentMap.id==="henesys")return MAPS.find(m=>m.isTown)||null;
  const maps=MAPS.filter(m=>!m.isTown);
  const index=maps.findIndex(m=>m.id===currentMap.id);
  return index<0?null:maps[index+direction]||null;
}
function drawMapPortal(worldX,target,direction,now){
  const x=worldX-cam,y=groundY()-49,pulse=0.5+Math.sin(now/260+(direction*0.7))*0.5;
  const locked=target&&!canEnterMap(target);
  const color=locked?"#fb7185":direction>0?"#67e8f9":"#fbbf24";
  ctx.save();ctx.globalAlpha=0.22+pulse*0.12;
  const glow=ctx.createRadialGradient(x,y,8,x,y,76);
  glow.addColorStop(0,locked?"rgba(251,113,133,.5)":direction>0?"rgba(34,211,238,.48)":"rgba(251,191,36,.48)");
  glow.addColorStop(1,"rgba(15,23,42,0)");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,76,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;ctx.shadowColor=color;ctx.shadowBlur=18+pulse*12;
  ctx.strokeStyle="rgba(15,23,42,.95)";ctx.lineWidth=13;ctx.beginPath();ctx.ellipse(x,y,32,43,0,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(x,y,29,40,0,0,Math.PI*2);ctx.stroke();
  ctx.setLineDash([7,6]);ctx.lineDashOffset=now*0.025*direction;ctx.lineWidth=2.5;ctx.strokeStyle="#ffffff";ctx.beginPath();ctx.ellipse(x,y,22,33,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  ctx.globalAlpha=0.35+pulse*0.2;ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,19,29,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.font="900 12px Kanit,sans-serif";ctx.lineWidth=3.5;ctx.strokeStyle="#020617";
  const label=target?(locked?("🔒 LV."+(target.reqLv??target.minLv)):target.name):(direction>0?"สุดเขต":"ทางกลับ");
  ctx.strokeText(label,x,y-59);ctx.fillStyle=target?color:"#cbd5e1";ctx.fillText(label,x,y-59);
  ctx.font="800 10px Kanit,sans-serif";const directionLabel=target?.isTown?"◀ เข้าเมืองเฮเนซิส":direction>0?"▶ ไปแมพถัดไป":"◀ แมพก่อนหน้า";
  ctx.strokeText(directionLabel,x,y+56);ctx.fillStyle="#fff";ctx.fillText(directionLabel,x,y+56);ctx.restore();
}
function updateMapPortalTransition(){
  if(currentMap?.isTown||mapPortalCooldown>0)return;
  let direction=0;if(state.x<=82)direction=-1;else if(state.x>=1518)direction=1;
  if(!direction)return;
  const target=getAdjacentCombatMap(direction);
  if(!target){state.x=direction<0?86:1514;return}
  if(!canEnterMap(target)){state.x=direction<0?86:1514;mapPortalCooldown=1.1;toast("ต้อง LV."+(target.reqLv??target.minLv)+" จึงจะเข้า "+target.name+" ได้");return}
  if(target.isTown){
    applyMap(target.id,true,true);
    state.x=260;state.y=groundY()-66;state.vy=0;state.grounded=true;state.face=1;
  }else{
    applyMap(target.id,true,false);state.x=direction>0?112:1488;state.face=direction>0?1:-1;
  }
  mapPortalCooldown=1.0;toast("วาปไปยัง "+target.name+" แล้ว");save(false);
}
function draw(){
  rebuildBgCache();ctx.clearRect(0,0,innerWidth,innerHeight);
  const shakeMag=canGod()?Math.min(state.shake,2.5):state.shake;
  const sx=(Math.random()-.5)*shakeMag,sy=(Math.random()-.5)*shakeMag;
  ctx.save();ctx.translate(sx,sy);
  const worldW=currentMap?.isTown?TOWN_WIDTH:1600;
  ctx.drawImage(bgCanvas,-cam,0,worldW,bgCanvas.height);
  for(const ap of ambientParticles){const ax=ap.x-cam;if(ax<-20||ax>innerWidth+20)continue;ctx.save();ctx.globalAlpha=currentMap.prop==="snow"?0.72:currentMap.prop==="forest"?0.78:0.5;ctx.fillStyle=currentMap.prop==="snow"?"#f8fafc":currentMap.prop==="dragon"?"#fb923c":currentMap.prop==="forest"?"#a7f3d0":"#fef08a";if(currentMap.prop==="forest"){ctx.shadowColor="#6ee7b7";ctx.shadowBlur=10}ctx.beginPath();ctx.arc(ax,ap.y,ap.r,0,7);ctx.fill();ctx.restore()}
  if(currentMap?.isTown){
    town.drawBackgroundProps(cam);
    town.drawPeers(cam,drawCharacter);
    drawCharacter(state.x-cam,state.y);
    town.drawForegroundProps(cam);
  }else{
    for(const m of mobs)drawMonster(m);drawDrops();drawParticles();drawMapPortal(58,getAdjacentCombatMap(-1),-1,performance.now());drawMapPortal(1542,getAdjacentCombatMap(1),1,performance.now());drawCharacter(state.x-cam,state.y);
  }
  for(const t of texts){
    ctx.save();
    const maxLife=t.maxLife||0.75;
    const p=1-Math.max(0,t.life/maxLife);
    const popScale=p<0.16?0.95+(p/0.16)*0.32:1.27-(p-0.16)*0.20;
    ctx.globalAlpha=Math.max(0,Math.min(1,(t.life/maxLife)*1.38));

    const kind=t.kind||(t.ult?"ult":t.crit?"crit":"normal");
    let mainCol=t.c||"#f8fafc",glowCol="rgba(2,6,23,0.9)";
    if(kind==="ult"){mainCol="#f5d0fe";glowCol="#e879f9"}
    else if(kind==="crit"){mainCol="#fde047";glowCol="#f97316"}

    const fontSize=kind==="ult"?28:kind==="crit"?25:t.big?22:19;
    ctx.font=`900 ${fontSize}px Kanit,sans-serif`;
    ctx.textAlign="center";
    ctx.textBaseline="middle";


    // ลอยขึ้นเบาๆ จากหัวมอน ไม่เด้งขึ้นไปกองกลางจอ
    const driftY=p*(kind==="ult"?28:kind==="crit"?22:15);
    const tx=t.x-cam;
    const ty=t.y-driftY;
    ctx.translate(tx,ty);
    ctx.scale(popScale,popScale);

    ctx.lineJoin="round";
    ctx.lineWidth=kind==="ult"||kind==="crit"?4.2:3.4;
    ctx.strokeStyle="rgba(2,6,23,0.96)";
    ctx.strokeText(t.t,0,0);

    ctx.shadowColor=glowCol;
    ctx.shadowBlur=kind==="ult"?10:kind==="crit"?7:2;
    ctx.fillStyle=mainCol;
    ctx.fillText(t.t,0,0);
    ctx.restore();
  }
  ctx.restore();
}

let last=performance.now(),lastFrame=0,saveTimer=0,saving=false;
const FPS_INTERVAL=1000/60;
function loop(now){
  requestAnimationFrame(loop);const elapsed=now-lastFrame;if(elapsed<FPS_INTERVAL)return;lastFrame=now-(elapsed%FPS_INTERVAL);
  const dt=Math.min(0.05,(now-last)/1000);last=now;if(!user)return;update(dt);draw();
  saveTimer+=dt;if(saveTimer>=18){saveTimer=0;save()}
}
requestAnimationFrame(loop);

function normalizePotions(raw){const out={s:0,m:0,l:0,xl:0};if(!raw||typeof raw!=="object")return out;for(const k of ["s","m","l","xl"])out[k]=Math.max(0,Math.floor(Number(raw[k])||0));return out}
function normalizeGearEnhance(raw){const out={};if(!raw||typeof raw!=="object")return out;for(const [k,v] of Object.entries(raw)){if(GEAR_ITEMS[k])out[k]=Math.max(0,Math.min(ENHANCE_MAX,Math.floor(Number(v)||0)))}return out}
function normalizeUpgrades(raw){const out={atk:0,hp:0,mp:0,def:0,reflect:0};if(!raw||typeof raw!=="object")return out;for(const k of Object.keys(out))out[k]=Math.max(0,Math.floor(Number(raw[k])||0));return out}

async function save(force=false){
  if(!user||saving)return;saving=true;
  try{
    const townOffsetY=currentMap?.isTown?Math.round((state.y+66)-groundY()):0;
    await setDoc(doc(db,"users",user.uid),{nickname:getTownDisplayName(),gender:playerGender,email:user.email||"",isAnonymous:Boolean(user.isAnonymous),classId:playerClass,element:playerElem,classLocked,elemLocked,classSwapTokens,elemSwapTokens,classSwapCount,elemSwapCount,titleId:state.titleId,unlockedTitles,titleExpSpent,mapGemInventory,ownedGear,equippedGear,gearEnhance,enhanceShields,useEnhanceShield,level:Math.min(MAX_LEVEL,state.level),exp:state.exp,maxExp:state.maxExp,overExp:state.overExp||0,hp:state.hp,maxHp:state.maxHp,mp:state.mp,maxMp:state.maxMp,atk:state.atk,def:state.def||0,reflect:state.reflect||0,mesos:state.mesos,hpPotions:state.hpPotions,mpPotions:state.mpPotions,statUpgrades:state.statUpgrades,mapId:currentMap.id,townX:Math.round(state.x),townFace:state.face,townOffsetY,vipTier,vipUntil,trialVipGranted,online:true,lastSeen:serverTimestamp(),updatedAt:serverTimestamp()},{merge:true});
    try{await syncPublicPlayerProfile(true)}catch(profileError){console.warn("Public roster sync failed:",profileError?.message||profileError)}
    if(force)toast("บันทึกแล้ว");
  }catch(e){if(force)toast("บันทึกไม่สำเร็จ: "+(e?.message||e))}finally{saving=false}
}

async function loadUser(){
  if(!user)return;const ref=doc(db,"users",user.uid);let snap=await getDoc(ref);
  if(!snap.exists()){
    const trialUntil=Date.now()+TRIAL_VIP_MS;
    await setDoc(ref,{nickname:playerNickname||(user.email?user.email.split("@")[0]:"Guest"),gender:playerGender,email:user.email||"",isAnonymous:Boolean(user.isAnonymous),classId:playerClass,element:playerElem,classLocked:true,elemLocked:true,classSwapTokens:0,elemSwapTokens:0,classSwapCount:0,elemSwapCount:0,titleId:"starter",unlockedTitles:["starter"],titleExpSpent:0,mapGemInventory:Object.fromEntries(Object.keys(GEM_TYPES).map(k=>[k,0])),ownedGear:[],equippedGear:{weapon:null,back:null,aura:null},gearEnhance:{},enhanceShields:0,useEnhanceShield:true,level:1,exp:0,maxExp:180,overExp:0,hp:150,maxHp:150,mp:80,maxMp:80,atk:26,def:10,reflect:0,mesos:2500,hpPotions:{s:5,m:0,l:0,xl:0},mpPotions:{s:5,m:0,l:0,xl:0},statUpgrades:{atk:0,hp:0,mp:0,def:0,reflect:0},mapId:"henesys",townX:1450,townFace:1,townOffsetY:0,vipTier:1,vipUntil:trialUntil,trialVipGranted:true,exp100Until:0,online:true,lastSeen:serverTimestamp(),createdAt:serverTimestamp()},{merge:true});
    snap=await getDoc(ref);
  }
  const d=snap.data()||{};
  playerNickname=d.nickname||playerNickname||(user.email?user.email.split("@")[0]:"Guest");playerGender=d.gender==="female"?"female":"male";
  playerClass=CLASSES[d.classId]?d.classId:playerClass;playerElem=ELEMENTS[d.element]?d.element:playerElem;
  classLocked=d.classLocked!==false;elemLocked=d.elemLocked!==false;
  classSwapTokens=Math.max(0,Number(d.classSwapTokens)||0);elemSwapTokens=Math.max(0,Number(d.elemSwapTokens)||0);
  classSwapCount=Math.max(0,Number(d.classSwapCount)||0);elemSwapCount=Math.max(0,Number(d.elemSwapCount)||0);
  unlockedTitles=Array.isArray(d.unlockedTitles)?d.unlockedTitles.filter(id=>TITLES.some(t=>t.id===id)):["starter"];
  titleExpSpent=Math.max(0,Number(d.titleExpSpent)||0);mapGemInventory=normalizeGemInventory(d.mapGemInventory);syncUnlockedTitle();
  ownedGear=Array.isArray(d.ownedGear)?d.ownedGear.filter(id=>GEAR_ITEMS[id]):[];
  gearEnhance=normalizeGearEnhance(d.gearEnhance);
  enhanceShields=Math.max(0,Math.floor(Number(d.enhanceShields)||0));
  useEnhanceShield=d.useEnhanceShield!==false;
  equippedGear={weapon:GEAR_ITEMS[d.equippedGear?.weapon]?.id||null,back:GEAR_ITEMS[d.equippedGear?.back]?.id||null,aura:GEAR_ITEMS[d.equippedGear?.aura]?.id||null};
  for(const slot of ["weapon","back","aura"])if(equippedGear[slot]&&!ownedGear.includes(equippedGear[slot]))equippedGear[slot]=null;
  state.level=Math.min(MAX_LEVEL,Math.max(1,d.level||1));state.exp=d.exp||0;state.maxExp=d.maxExp||180;state.overExp=Math.max(0,Number(d.overExp)||0);
  state.titleId=isTitleOwned(d.titleId)?d.titleId:"starter";
  state.maxHp=d.maxHp||150;state.hp=Math.min(state.maxHp,d.hp||state.maxHp);state.maxMp=d.maxMp||80;state.mp=Math.min(state.maxMp,d.mp||state.maxMp);
  state.atk=d.atk||26;state.def=Math.max(0,Number(d.def)||10);state.reflect=Math.min(0.65,Math.max(0,Number(d.reflect)||0));state.mesos=d.mesos||0;
  state.hpPotions=normalizePotions(d.hpPotions);state.mpPotions=normalizePotions(d.mpPotions);
  state.statUpgrades=normalizeUpgrades(d.statUpgrades);
  if(state.level<MAX_LEVEL&&state.overExp>0){state.exp+=state.overExp;state.overExp=0;while(state.level<MAX_LEVEL&&state.exp>=state.maxExp){state.exp-=state.maxExp;state.level++;const growth=state.level>120?1.045:1.11,step=state.level>120?18:24;state.maxExp=Math.round(state.maxExp*growth+state.level*step);state.maxHp+=55;state.hp=state.maxHp;state.maxMp+=12;state.mp=state.maxMp;state.atk+=18}if(state.level>=MAX_LEVEL){if(state.exp>state.maxExp)state.overExp+=state.exp-state.maxExp;state.exp=state.maxExp}}
  if(totalPotions(state.hpPotions)===0&&totalPotions(state.mpPotions)===0){state.hpPotions.s=5;state.mpPotions.s=5}
  vipUntil=d.vipUntil||0;vipTier=Math.max(0,Math.min(7,Number(d.vipTier)||(vipUntil>0?1:0)));trialVipGranted=Boolean(d.trialVipGranted);
  exp100Until=Number(d.exp100Until)||0;
  admin=!user.isAnonymous&&(user.email||"").toLowerCase()===ADMIN_EMAIL&&user.emailVerified===true;if(admin){try{await setDoc(doc(db,"users",user.uid),{isGM:true},{merge:true})}catch(e){console.warn("GM badge sync failed:",e?.code||e?.message||e)}}$("adminBtn").classList.toggle("hidden",!admin);
  if(!admin){godMode=false;exp100Mode=false;manualWarpMapId=""}syncGodButton();
  const savedMap=d.mapId||"henesys",targetMapId=initMapParam||savedMap;
  if(targetMapId===TOWN_MAP_ID){applyMap(TOWN_MAP_ID,true,true);if(typeof d.townX==="number")state.x=Math.max(120,Math.min(TOWN_WIDTH-120,d.townX));if(d.townFace===1||d.townFace===-1)state.face=d.townFace;if(typeof d.townOffsetY==="number")town.setSpawnOffsetY(d.townOffsetY)}  
  else if(initMapParam){applyMap(initMapParam,true,canGod())}
  else{const rec=getRecommendedMapForLevel(state.level);applyMap(canEnterMap(MAPS.find(x=>x.id===savedMap)||rec)?savedMap:rec.id,true)}
  const roleTag=admin?" [GM]":user.isAnonymous?" [Guest]":"";
  $("account").textContent=(playerNickname||user.email||"Guest")+roleTag;
  ui(true);startPresenceLoop();refreshPlayersRoster(true);
}

const bindHold=(id,k)=>{const el=$(id);el.onpointerdown=e=>{e.preventDefault();keys[k]=true};el.onpointerup=el.onpointercancel=el.onpointerleave=()=>{keys[k]=false}};
bindHold("left","left");bindHold("right","right");bindHold("down","down");bindHold("jump","jump");
if($("townInteract"))$("townInteract").onclick=()=>town.interact();
$("hit").onclick=()=>attack(false);$("skill").onclick=()=>attack(true);$("ulti").onclick=castUlti;$("heal").onclick=useHealPotion;
addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(k==="arrowleft"||k==="a")keys.left=true;if(k==="arrowright"||k==="d")keys.right=true;if(k==="arrowdown"||k==="s")keys.down=true;if(k===" "||k==="arrowup"||k==="w")keys.jump=true;if(k==="z"||k==="j")attack(false);if(k==="x"||k==="k")attack(true);if(k==="r"||k==="q")castUlti();if(k==="h"||k==="c")useHealPotion();if(k==="e"&&currentMap?.isTown)town.interact()});
addEventListener("keyup",e=>{const k=e.key.toLowerCase();if(k==="arrowleft"||k==="a")keys.left=false;if(k==="arrowright"||k==="d")keys.right=false;if(k==="arrowdown"||k==="s")keys.down=false;if(k===" "||k==="arrowup"||k==="w")keys.jump=false});

$("autoBtn").onclick=()=>{if(!hasVip()&&!canGod()){toast("Auto Farm สำหรับ VIP เท่านั้น");$("vipModal").classList.remove("hidden");return}auto=!auto;if(auto){requestWakeLock();toast("เปิด Auto Farm + เก็บของอัตโนมัติ + กันจอพักแล้ว")}else{if(!document.fullscreenElement)releaseWakeLock();toast("ปิด Auto Farm แล้ว")}ui(true)};
$("vipBtn").onclick=()=>{renderVipModalPerks();$("vipModal").classList.remove("hidden")};$("closeVip").onclick=()=>$("vipModal").classList.add("hidden");$("closeVipX").onclick=()=>$("vipModal").classList.add("hidden");
$("slipFile").onchange=e=>{const f=e.target.files?.[0],img=$("slipPreview");if(!f){slipHash="";img.classList.add("hidden");return}const r=new FileReader();r.onload=async()=>{const buf=await crypto.subtle.digest("SHA-256",r.result);slipHash=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");const blob=new Blob([r.result],{type:f.type||"image/jpeg"});img.src=URL.createObjectURL(blob);img.classList.remove("hidden")};r.readAsArrayBuffer(f)};
$("sendSlip").onclick=async()=>{
  if(!user)return;
  const slipRefValue=$("slipRef").value.trim();
  const currentTier=Math.max(0,Math.min(7,Number(vipTier)||0));
  const targetTier=currentTier+1;
  if(targetTier>7){$("slipStatus").textContent="คุณเป็น VIP ขั้นสูงสุดแล้ว";return}
  if(!slipHash&&!slipRefValue){$("slipStatus").textContent="กรุณาแนบรูปสลิปหรือกรอกเลขอ้างอิง";return}
  if(slipRefValue.length>80){$("slipStatus").textContent="เลขอ้างอิงต้องไม่เกิน 80 ตัวอักษร";return}
  const button=$("sendSlip");
  button.disabled=true;
  $("slipStatus").textContent="กำลังส่งคำขอ...";
  try{
    let submitted=false;
    try{
      await call("submitVipSlip")({slipHash,slipRef:slipRefValue,currentTier,targetTier,amount:49});
      submitted=true;
    }catch(error){
      console.warn("submitVipSlip fallback:",error?.message||error);
    }
    if(!submitted){
      await addDoc(collection(db,"vip_requests"),{
        uid:user.uid,status:"pending",amount:49,currentTier,targetTier,
        slipHash:slipHash||"",slipRef:slipRefValue,createdAt:serverTimestamp()
      });
    }
    $("slipStatus").textContent=`ส่งคำขอ VIP ขั้น ${targetTier} แล้ว รอ GM ตรวจสอบ`;
    toast("ส่งหลักฐานสลิปแล้ว");
    $("slipFile").value="";
    $("slipRef").value="";
    slipHash="";
    $("slipPreview").classList.add("hidden");
  }catch(error){
    $("slipStatus").textContent="ส่งไม่สำเร็จ: "+(error?.message||"กรุณาลองอีกครั้ง");
  }finally{
    button.disabled=false;
  }
};

function getShareUrl(){const u=new URL(location.origin+location.pathname);u.searchParams.set("map",currentMap.id);if(user)u.searchParams.set("ref",user.uid.slice(0,8));return u.toString()}
function randomShareCaption(){const fn=SHARE_CAPTIONS[Math.floor(Math.random()*SHARE_CAPTIONS.length)];return fn(currentMap,state.level)}
function openShareModal(){const url=getShareUrl(),caption=randomShareCaption();$("shareMapLabel").textContent=currentMap.name;$("shareBadge").textContent=`LV.${state.level}`;$("shareCaption").value=caption;$("shareUrlInput").value=url;$("shareStatus").textContent="";syncShareSocialLinks();$("shareModal").classList.remove("hidden")}
function syncShareSocialLinks(){const url=$("shareUrlInput").value||getShareUrl(),text=$("shareCaption").value||randomShareCaption();$("lineShareLink").href=`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;$("fbShareLink").href=`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`}
$("shareBtn").onclick=openShareModal;$("closeShareX").onclick=()=>$("shareModal").classList.add("hidden");$("regenCaptionBtn").onclick=()=>{$("shareCaption").value=randomShareCaption();syncShareSocialLinks()};$("shareCaption").oninput=syncShareSocialLinks;
$("copyShareBtn").onclick=async()=>{const payload=`${$("shareCaption").value}\n${$("shareUrlInput").value}`;try{await navigator.clipboard.writeText(payload);$("shareStatus").textContent="คัดลอกข้อความและลิงก์แล้ว";toast("คัดลอกลิงก์ชวนเพื่อนแล้ว")}catch(_){$("shareUrlInput").select();document.execCommand("copy");$("shareStatus").textContent="คัดลอกลิงก์แล้ว"}};
$("nativeShareBtn").onclick=async()=>{const url=$("shareUrlInput").value,text=$("shareCaption").value;if(navigator.share){try{await navigator.share({title:"MapleStory Mini",text,url});$("shareStatus").textContent="แชร์สำเร็จ"}catch(e){if(e?.name!=="AbortError")$("shareStatus").textContent="แชร์ไม่สำเร็จ ลองกดคัดลอกลิงก์"}}else{$("copyShareBtn").click()}};
$("downloadCardBtn").onclick=()=>{const c=buildShareCardCanvas(),a=document.createElement("a");a.download=`maple-mini-${currentMap.id}-lv${state.level}.png`;a.href=c.toDataURL("image/png");a.click();$("shareStatus").textContent="บันทึกรูปการ์ดชวนเพื่อนแล้ว"};

$("adminBtn").onclick=()=>{$("adminModal").classList.remove("hidden");syncGodButton();loadSlips()};$("closeAdmin").onclick=()=>$("adminModal").classList.add("hidden");
$("godBtn").onclick=()=>{if(!admin)return;godMode=!godMode;if(godMode){state.hp=state.maxHp;state.mp=state.maxMp}else{manualWarpMapId=""}syncGodButton();ui(true);toast(godMode?"เปิด God Mode แล้ว":"ปิด God Mode แล้ว")};
$("exp100Btn").onclick=()=>{if(!admin)return;exp100Mode=!exp100Mode;syncGodButton();ui(true);toast(exp100Mode?"เปิด EXP x100 แล้ว":"ปิด EXP x100 แล้ว")};
$("cheatMeso1m").onclick=async()=>{if(!admin)return;state.mesos+=1000000;ui(true);await save(true);toast("+1,000,000 Meso")};
$("cheatMeso50m").onclick=async()=>{if(!admin)return;state.mesos+=50000000;ui(true);await save(true);toast("+50,000,000 Meso")};
$("cheatExp100k").onclick=async()=>{if(!admin)return;state.overExp=(state.overExp||0)+100000;ui(true);await save(true);toast("+100,000 EXP ธนาคารสำหรับอัปเลเวล")};
$("cheatMaxLv").onclick=async()=>{if(!admin)return;state.level=MAX_LEVEL;state.exp=state.maxExp;state.maxHp=Math.max(state.maxHp,50000);state.maxMp=Math.max(state.maxMp,10000);state.hp=state.maxHp;state.mp=state.maxMp;state.atk=Math.max(state.atk,15000);ui(true);await save(true);toast(`MAX LV.${MAX_LEVEL} แล้ว`)};
$("cheatPots").onclick=async()=>{if(!admin)return;for(const k of ["s","m","l","xl"]){state.hpPotions[k]=(state.hpPotions[k]||0)+100;state.mpPotions[k]=(state.mpPotions[k]||0)+100}ui(true);await save(true);toast("เติมยา HP/MP ไซส์ S–XL อย่างละ 100")};
$("cheatSpawnBoss").onclick=()=>{if(!admin||currentMap?.isTown)return;mobs=mobs.filter(m=>m.rank!=="boss");const b=spawn("boss");mobs.push(b);showBossAlert(b);ui(true);toast("เสกบอสประจำแมพแล้ว")};
$("cheatAllGear15").onclick=async()=>{if(!admin)return;ownedGear=Object.keys(GEAR_ITEMS);for(const id of ownedGear)gearEnhance[id]=ENHANCE_MAX;equippedGear={weapon:"rgb_blade",back:"rgb_wings",aura:"rgb_halo"};enhanceShields=Math.max(enhanceShields,99);state.maxHp=Math.max(state.maxHp,30000);state.maxMp=Math.max(state.maxMp,8000);state.hp=state.maxHp;state.mp=state.maxMp;spawnRgbEquipBurst(GEAR_ITEMS.rgb_halo);ui(true);await save(true);toast("ปลดล็อกของครบ +15 และกันแตก x99")};
$("cheatAllTitles").onclick=async()=>{if(!admin)return;unlockedTitles=TITLES.map(t=>t.id);state.titleId="cosmos_creator";spawnRgbEquipBurst(TITLES[TITLES.length-1]);ui(true);await save(true);toast("ปลดล็อกฉายาทั้งหมดแล้ว")};
$("resetLevelBtn").onclick=async()=>{if(!admin)return;if(!confirm("ยืนยันรีเซตเลเวลกลับ LV.1 และล้าง EXP/สเตตัส/ฉายา?"))return;state.level=1;state.exp=0;state.maxExp=180;state.overExp=0;state.titleId="starter";unlockedTitles=["starter"];titleExpSpent=0;state.maxHp=150;state.hp=150;state.maxMp=80;state.mp=80;state.atk=26;state.def=10;state.reflect=0;state.statUpgrades={atk:0,hp:0,mp:0,def:0,reflect:0};manualWarpMapId="";applyMap("henesys",true,true);ui(true);await save(true);toast("รีเซตเลเวลกลับ LV.1 แล้ว")};
$("warpMapBtn").onclick=()=>{if(!admin)return;const targetId=$("mapSelect").value;if(!godMode&&targetId!==TOWN_MAP_ID){godMode=true;syncGodButton()}manualWarpMapId=targetId===TOWN_MAP_ID?"":targetId;applyMap(targetId,false,true);$("adminModal").classList.add("hidden")};
$("grantExpGiftBtn").onclick=async()=>{if(!admin)return;const uid=($("targetUid").value||user.uid).trim(),until=Date.now()+EXP100_GIFT_MS;try{await setDoc(doc(db,"users",uid),{exp100Until:until,exp100GiftAt:serverTimestamp()},{merge:true});if(uid===user.uid)exp100Until=Math.max(exp100Until,until);ui(true);$("adminStatus").textContent=`มอบ EXP x100 (24 ชม.) ให้ ${uid} แล้ว`}catch(e){$("adminStatus").textContent="มอบไม่สำเร็จ: "+(e?.message||e)}};
$("grantVip").onclick=async()=>{
  const uid=($("targetUid").value||user.uid).trim(),plan=$("vipPlan").value,tier=Math.max(1,Math.min(7,Number($("vipTierSelect").value)||1));
  const until=plan==="revoke"?0:plan==="lifetime"?LIFETIME_TS:Date.now()+Number(plan)*86400000;
  const nextTier=plan==="revoke"?0:tier;
  let ok=false;try{await call("adminGrantVip")({uid,plan,tier:nextTier});ok=true}catch(_){}
  if(!ok)await setDoc(doc(db,"users",uid),{vipTier:nextTier,vipUntil:until,vipPlan:plan,vipUpdatedAt:serverTimestamp()},{merge:true});
  if(uid===user.uid){vipTier=nextTier;vipUntil=until;if(nextTier>0)spawnRgbEquipBurst({name:`VIP ขั้น ${nextTier}`});ui(true)}
  $("adminStatus").textContent=`อัปเดต VIP ขั้น ${nextTier} (${plan}) ให้ ${uid} แล้ว`;
};
async function loadSlips(){
  const box=$("slipQueue");
  box.textContent="กำลังโหลด...";
  try{
    const snap=await getDocs(query(collection(db,"vip_requests"),orderBy("createdAt","desc"),limit(30)));
    box.replaceChildren();
    if(snap.empty){box.textContent="ไม่มีคำขอ";return}
    snap.forEach(d=>{
      const x=d.data()||{};
      const row=document.createElement("div");
      row.className="p-2 rounded bg-slate-900 border border-slate-700 space-y-2";
      const detail=document.createElement("div");
      detail.textContent=`ผู้เล่น ${(x.uid||"").slice(0,8)}... • VIP ${Number(x.currentTier)||0} → ${Number(x.targetTier)||0} • ${x.slipRef||"ไม่มีเลขอ้างอิง"} • ${x.status||"pending"}`;
      row.append(detail);
      if((x.status||"pending")==="pending"){
        const actions=document.createElement("div");
        actions.className="flex gap-2";
        const approve=document.createElement("button");
        approve.className="px-3 py-1 rounded bg-emerald-400 text-slate-950 font-bold";
        approve.textContent="อนุมัติ VIP 30 วัน";
        approve.onclick=async()=>{
          if(!admin)return;
          approve.disabled=true;
          try{
            const tier=Math.max(1,Math.min(7,Number(x.targetTier)||1));
            const plan="30";
            const until=Date.now()+30*86400000;
            let granted=false;
            try{await call("adminGrantVip")({uid:x.uid,plan,tier});granted=true}catch(error){console.warn("adminGrantVip fallback:",error?.message||error)}
            if(!granted)await setDoc(doc(db,"users",x.uid),{vipTier:tier,vipUntil:until,vipPlan:plan,vipUpdatedAt:serverTimestamp()},{merge:true});
            await updateDoc(doc(db,"vip_requests",d.id),{status:"approved",approvedAt:serverTimestamp()});
            $("adminStatus").textContent=`อนุมัติ VIP ขั้น ${tier} ให้ผู้เล่นแล้ว`;
            await loadSlips();
          }catch(error){
            $("adminStatus").textContent="อนุมัติไม่สำเร็จ: "+(error?.message||"เกิดข้อผิดพลาด");
            approve.disabled=false;
          }
        };
        const reject=document.createElement("button");
        reject.className="px-3 py-1 rounded bg-rose-500/20 text-rose-200 border border-rose-400/30 font-bold";
        reject.textContent="ปฏิเสธ";
        reject.onclick=async()=>{
          if(!admin)return;
          reject.disabled=true;
          try{
            await updateDoc(doc(db,"vip_requests",d.id),{status:"rejected",reviewedAt:serverTimestamp()});
            await loadSlips();
          }catch(error){
            $("adminStatus").textContent="ปฏิเสธไม่สำเร็จ: "+(error?.message||"เกิดข้อผิดพลาด");
            reject.disabled=false;
          }
        };
        actions.append(approve,reject);
        row.append(actions);
      }
      box.append(row);
    });
  }catch(error){
    box.textContent="อ่านคิวไม่ได้: "+(error?.message||"ตรวจสอบสิทธิ์ Firestore");
  }
}
$("refreshSlips").onclick=loadSlips;

function setRegChoice(kind,val){if(kind==="class"){regClass=val;document.querySelectorAll(".reg-class").forEach(b=>{const on=b.dataset.regClass===val;b.className="reg-class rounded-xl p-2 border font-bold "+(on?"border-amber-400 bg-amber-500/20 text-amber-200":"border-slate-700 bg-slate-900 text-white")})}else if(kind==="elem"){regElem=val;document.querySelectorAll(".reg-elem").forEach(b=>{const on=b.dataset.regElem===val;b.className="reg-elem rounded-xl p-2 border font-bold "+(on?"border-amber-400 bg-amber-500/20 text-amber-200":"border-slate-700 bg-slate-900 text-white")})}else{regGender=val;document.querySelectorAll(".reg-gender").forEach(b=>{const on=b.dataset.regGender===val;b.className="reg-gender rounded-xl p-2 border font-bold "+(on?"border-amber-400 bg-amber-500/20 text-amber-200":"border-slate-700 bg-slate-900 text-white")})}}
document.querySelectorAll(".reg-class").forEach(b=>b.onclick=()=>setRegChoice("class",b.dataset.regClass));
document.querySelectorAll(".reg-elem").forEach(b=>b.onclick=()=>setRegChoice("elem",b.dataset.regElem));
document.querySelectorAll(".reg-gender").forEach(b=>b.onclick=()=>setRegChoice("gender",b.dataset.regGender));
function openRegisterModal(){$("regError").textContent="";$("regEmail").value=$("email").value.trim();$("regPassword").value=$("password").value;$("regPasswordConfirm").value=$("password").value;setRegChoice("class",regClass);setRegChoice("elem",regElem);setRegChoice("gender",regGender);$("registerModal").classList.remove("hidden")}
$("register").onclick=openRegisterModal;$("closeRegisterModal").onclick=()=>$("registerModal").classList.add("hidden");$("backToLogin").onclick=()=>$("registerModal").classList.add("hidden");
$("submitRegister").onclick=async()=>{if(authBusy)return;const name=$("regName").value.trim(),email=$("regEmail").value.trim(),pw=$("regPassword").value,pw2=$("regPasswordConfirm").value;if(!email||!pw){$("regError").textContent="กรอกอีเมลและรหัสผ่านก่อน";return}if(pw.length<6){$("regError").textContent="รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";return}if(pw!==pw2){$("regError").textContent="รหัสผ่านทั้งสองช่องไม่ตรงกัน";return}setAuthBusy(true);$("regError").textContent="กำลังสมัครสมาชิก...";try{const cred=await createUserWithEmailAndPassword(auth,email,pw);const trialUntil=Date.now()+TRIAL_VIP_MS;const clsBonus=CLASSES[regClass]||CLASSES.warrior;await setDoc(doc(db,"users",cred.user.uid),{nickname:name||email.split("@")[0],gender:regGender,email,isAnonymous:false,classId:regClass,element:regElem,classLocked:true,elemLocked:true,classSwapTokens:0,elemSwapTokens:0,classSwapCount:0,elemSwapCount:0,titleId:"starter",unlockedTitles:["starter"],titleExpSpent:0,ownedGear:[],equippedGear:{weapon:null,back:null,aura:null},gearEnhance:{},enhanceShields:0,useEnhanceShield:true,level:1,exp:0,maxExp:180,overExp:0,hp:150+clsBonus.hpBonus,maxHp:150+clsBonus.hpBonus,mp:80+clsBonus.mpBonus,maxMp:80+clsBonus.mpBonus,atk:26+clsBonus.atkBonus,def:10,reflect:0,mesos:2500,hpPotions:{s:5,m:0,l:0,xl:0},mpPotions:{s:5,m:0,l:0,xl:0},statUpgrades:{atk:0,hp:0,mp:0,def:0,reflect:0},mapId:"henesys",townX:1450,townFace:1,townOffsetY:0,vipTier:1,vipUntil:trialUntil,trialVipGranted:true,exp100Until:0,online:true,lastSeen:serverTimestamp(),createdAt:serverTimestamp()},{merge:true});playerNickname=name||email.split("@")[0];playerGender=regGender;playerClass=regClass;playerElem=regElem;classLocked=true;elemLocked=true;$("registerModal").classList.add("hidden");setAuthBusy(false);toast("สมัครสมาชิกสำเร็จ! ได้รับ VIP ทดลอง 24 ชม.")}catch(e){setAuthBusy(false);$("regError").textContent=formatAuthError(e)}};

async function signInWithSocial(provider,label){if(authBusy)return;setAuthBusy(true,`กำลังเข้าสู่ระบบด้วย ${label}...`);try{await signInWithPopup(auth,provider)}catch(e){if(e?.code==="auth/popup-blocked"||e?.code==="auth/operation-not-supported-in-this-environment"){try{await signInWithRedirect(auth,provider);return}catch(e2){setAuthBusy(false,formatAuthError(e2))}}else{setAuthBusy(false,formatAuthError(e))}}}
$("google").onclick=()=>signInWithSocial(new GoogleAuthProvider(),"Google");
$("facebookLogin").onclick=()=>signInWithSocial(new FacebookAuthProvider(),"Facebook");
$("guestSignIn").onclick=async()=>{if(authBusy)return;setAuthBusy(true,"กำลังเข้าเล่นแบบ Guest...");try{await signInAnonymously(auth)}catch(e){setAuthBusy(false,formatAuthError(e))}};
$("signIn").onclick=async()=>{if(authBusy)return;const e=$("email").value.trim(),p=$("password").value;if(!e||!p){$("loginError").textContent="กรอกอีเมลและรหัสผ่านก่อน";return}setAuthBusy(true,"กำลังเข้าสู่ระบบ...");try{await signInWithEmailAndPassword(auth,e,p)}catch(err){setAuthBusy(false,formatAuthError(err))}};
$("logoutBtn").onclick=async()=>{stopPresenceLoop();town.stop(true);if(user)await touchPresence(false);auto=false;releaseWakeLock();await signOut(auth)};
getRedirectResult(auth).catch(e=>{if(e?.code)$("loginError").textContent=formatAuthError(e)});
onAuthStateChanged(auth,async u=>{
  user=u;setAuthBusy(false);
  if(!u){stopPresenceLoop();town.stop(true);knownPlayerIds.clear();firstRosterFetch=true;onlineCount=0;hideBossAlert();$("login").classList.remove("hidden");return}
  $("login").classList.add("hidden");$("registerModal").classList.add("hidden");$("loginError").textContent="";
  await loadUser();await claimPendingGifts();
  const boss=mobs.find(m=>m.rank==="boss");if(boss&&!currentMap?.isTown)showBossAlert(boss);
});
