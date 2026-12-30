// ============================================================
// src/data/characters-jobs-shop.js
// 캐릭터·직업·신발 디자인·상점 아이템 데이터 등록 파일.
// 새 캐릭터는 CHARACTERS에, 새 직업은 JOB_DEFS(+balance.js의 BALANCE.jobs)에,
// 새 신발/지비츠/발자국 아이템은 COSMETICS 배열에 항목을 추가하면 상점·마이페이지에 반영된다.
// 영구 강화는 PERM_UPGRADES, 상점 저장 상태 처리도 여기 있다.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

var CHARACTERS = {
  // 던지는 슬리퍼 그림은 캐릭터가 아니라 고른 디자인(SLIPPER_DESIGNS)을 쓴다
  brown:  { dir: "src/assets/frames",  canvasW: 226, palette: PALETTES.brown },
  silver: { dir: "src/assets/frames2", canvasW: 264, palette: PALETTES.silver },
  // boy frames: basic sheet is side-view, skill sheet more front-facing,
  // kept exactly as supplied (magenta keyed out only), same height/baseline
  boy:    { dir: "src/assets/frames3", canvasW: 280, palette: PALETTES.boy },
  // blonde frames: long wavy hair on the wider 264 canvas, magenta keyed
  // out only, same height/baseline as the other heroes
  blonde: { dir: "src/assets/frames4", canvasW: 264, palette: PALETTES.blonde }
};
var CHAR_STORAGE_KEY = "hy-mini-hunt-character";
var currentChar = "brown";
try {
  var savedChar = window.localStorage.getItem(CHAR_STORAGE_KEY);
  if (savedChar && CHARACTERS[savedChar]) currentChar = savedChar;
} catch (err) { /* storage unavailable: keep the default hero */ }
// 직업 표시 정보 (수치는 BALANCE.jobs). 직업감은 이름·아이콘·기본 공격
// 이펙트·능력치·전용 카드로 낸다. 네 직업 모두 포즈 시트가 따로 있다.
// color/ring = 직업 빛 색. 무기는 빛(궤적·글로우)으로 구분하고,
// 날아가는 슬리퍼 그림은 아래 SLIPPER_DESIGNS에서 고른 디자인을 쓴다.
// skillName/skillLabel = 1번 버튼 직업 스킬 이름(버튼/접근성),
// starName/starLabel/starIcon = 3번 버튼(별 마법 대체) 이름·아이콘,
// cardName/cardIcon = 레벨업 직업 스킬 강화 카드 표시.
var JOB_DEFS = {
  warrior: { name: "전사", weapon: "왕슬리퍼", color: "#ffd23e", ring: "rgba(255,210,62,.95)",
             skillName: "왕슬리퍼 내려찍기", skillLabel: "내려찍기",
             starName: "왕슬리퍼 회전 베기", starLabel: "회전<br />베기", starIcon: "↻",
             spinName: "왕슬리퍼 땅찍기", spinLabel: "왕슬리퍼<br />땅찍기", spinIcon: "♛",
             ultName: "거대 왕슬리퍼", ultLabel: "거대<br />왕슬리퍼", ultIcon: "♛",
             cardName: "내려찍기 강화", cardIcon: "♛", cardColor: "#ffd23e" },   // 금빛
  archer:  { name: "궁수", weapon: "슬리퍼 화살", color: "#2ee6a8", ring: "rgba(46,230,168,.95)",
             skillName: "관통 화살", skillLabel: "관통화살",
             starName: "빛화살 난사", starLabel: "빛화살<br />난사", starIcon: "➹",
             spinName: "슬리퍼 화살비", spinLabel: "슬리퍼<br />화살비", spinIcon: "➶",
             ultName: "민트 빛 화살 폭풍", ultLabel: "빛 화살<br />폭풍", ultIcon: "➶",
             cardName: "관통 화살 강화", cardIcon: "➶", cardColor: "#2ee6a8" }, // 민트빛
  mage:    { name: "마법사", weapon: "별슬리퍼", color: "#a78bfa", ring: "rgba(167,139,250,.95)",
             skillName: "강화 별비", skillLabel: "강화별비",
             starName: "별 마법", starLabel: "별 마법", starIcon: "★",
             spinName: "회전 땅찍기", spinLabel: "회전<br />땅찍기", spinIcon: "◎",
             ultName: "필살기", ultLabel: "필살기", ultIcon: "✦",
             cardName: "별비 스킬 강화", cardIcon: "★", cardColor: "#c9a7ff" }, // 보랏빛
  bomber:  { name: "폭탄술사", weapon: "폭탄슬리퍼", color: "#ff9d3c", ring: "rgba(255,157,60,.95)",
             skillName: "폭탄슬리퍼 3연속", skillLabel: "폭탄3개",
             starName: "폭탄 뿌리기", starLabel: "폭탄<br />뿌리기", starIcon: "✸",
             spinName: "폭탄슬리퍼 대폭발", spinLabel: "폭탄<br />대폭발", spinIcon: "✸",
             ultName: "연쇄 대폭발", ultLabel: "연쇄<br />대폭발", ultIcon: "✸",
             cardName: "폭탄 스킬 강화", cardIcon: "✸", cardColor: "#ffab5e" } // 주황빛
};
// 슬리퍼 디자인 4종: 사용자가 가져온 시트(마젠타 배경 2x2)를 배경만
// 지우고 네 장으로 자른 그림 그대로. 옆모습 시트는 날아가는 투사체
// (432x236 공통 캔버스), 대각선 시트는 선택 카드 아이콘(icon-*.png).
// 신발 선택은 코인 상점으로 합쳐졌다: 기본 슬리퍼는 처음부터 장착된
// 기본값이고, 어그·클로그·쪼리는 상점 기본 신발로 산다. 옛 직업 화면
// 선택 저장값(SLIPPER_STORAGE_KEY)은 상점 보유·장착으로 이어받는다.
var SLIPPER_DESIGNS = {
  basic: { name: "기본 슬리퍼", img: "src/assets/slipper-design/basic.webp" },
  ugg:   { name: "어그 슬리퍼", img: "src/assets/slipper-design/ugg.webp" },
  clog:  { name: "클로그", img: "src/assets/slipper-design/clog.webp" },
  flip:  { name: "쪼리", img: "src/assets/slipper-design/flip.webp" }
};
var SLIPPER_STORAGE_KEY = "hy-slipper-hunters-slipper-design";
var currentSlipper = "basic";
try {
  var savedSlipper = window.localStorage.getItem(SLIPPER_STORAGE_KEY);
  if (savedSlipper && SLIPPER_DESIGNS[savedSlipper]) currentSlipper = savedSlipper;
} catch (err) { /* storage unavailable: keep the basic slipper */ }
function slipperDesignImg(id) {
  var def = SLIPPER_DESIGNS[id] || SLIPPER_DESIGNS.basic;
  var img = imgCache[def.img];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// ---------- 코인 상점 데이터 (꾸미기 + 영구 강화) ----------
// 꾸미기는 능력치가 없다. 지비츠·신발은 사용자가 만든 이미지 시트
// 두 장을 마젠타 배경만 지우고 잘라낸 그림(assets/shop/) 그대로 쓴다.
// 슬롯마다 하나씩 장착: 지비츠 1개 + 신발 1개(기본/클로그/화려한
// 신발 중 하나) + 발자국 효과 1개. 장착한 신발·지비츠는 날아가는
// 무기 그림과 상점·마이페이지 미리보기에 그대로 반영된다.
var COSMETICS = [
  // 지비츠 4종 (시트1 1행)
  { id: "jibbit-pearl-flower", slot: "jibbit", group: "jibbit", name: "진주 꽃 지비츠", price: 120,
    desc: "진주 꽃잎이 동글동글한 지비츠", img: "src/assets/shop/jibbit-pearl-flower.webp" },
  { id: "jibbit-ribbon", slot: "jibbit", group: "jibbit", name: "리본 지비츠", price: 150,
    desc: "진주 단추가 달린 하얀 리본 지비츠", img: "src/assets/shop/jibbit-ribbon.webp" },
  { id: "jibbit-heart-jewel", slot: "jibbit", group: "jibbit", name: "하트 보석 지비츠", price: 220,
    desc: "분홍 하트 보석이 반짝이는 지비츠", img: "src/assets/shop/jibbit-heart-jewel.webp" },
  { id: "jibbit-pearl-rose", slot: "jibbit", group: "jibbit", name: "진주 장미 지비츠", price: 280,
    desc: "분홍 장미에 진주가 달린 지비츠", img: "src/assets/shop/jibbit-pearl-rose.webp" },
  // 기본 슬리퍼 + 옛 직업 화면 슬리퍼 3종 — 기본 슬리퍼는 처음부터
  // 장착된 기본값(free), 나머지는 기본 신발 가격대로 산다.
  // img는 날아가는 무기 그림(옆모습), icon은 상점·마이페이지 미리보기.
  { id: "shoe-basic-slipper", slot: "shoe", group: "basic", name: "기본 슬리퍼", price: 0, color: "#b9e62e",
    desc: "처음부터 장착된 기본 슬리퍼", img: "src/assets/slipper-design/basic.webp",
    icon: "src/assets/slipper-design/icon-basic.webp", design: "basic", free: true },
  { id: "shoe-ugg", slot: "shoe", group: "basic", name: "어그 슬리퍼", price: 150, color: "#e8c39a",
    desc: "복슬복슬 따뜻한 어그 슬리퍼", img: "src/assets/slipper-design/ugg.webp",
    icon: "src/assets/slipper-design/icon-ugg.webp", design: "ugg" },
  { id: "shoe-clog", slot: "shoe", group: "basic", name: "클로그", price: 120, color: "#ffd23e",
    desc: "동글동글 귀여운 기본 클로그", img: "src/assets/slipper-design/clog.webp",
    icon: "src/assets/slipper-design/icon-clog.webp", design: "clog" },
  { id: "shoe-flip", slot: "shoe", group: "basic", name: "쪼리", price: 100, color: "#ff8fab",
    desc: "가볍게 톡 던지는 쪼리", img: "src/assets/slipper-design/flip.webp",
    icon: "src/assets/slipper-design/icon-flip.webp", design: "flip" },
  // 기본 신발 4종 (시트2 1행) — 저렴하게
  { id: "shoe-basic-dress", slot: "shoe", group: "basic", name: "검은 구두", price: 100, color: "#9aa3b2",
    desc: "반짝반짝 닦은 검은 구두", img: "src/assets/shop/shoe-basic-dress.webp" },
  { id: "shoe-basic-white-flat", slot: "shoe", group: "basic", name: "하얀 고무신", price: 100, color: "#e9e4ff",
    desc: "깨끗한 하얀 고무신", img: "src/assets/shop/shoe-basic-white-flat.webp" },
  { id: "shoe-basic-black-flat", slot: "shoe", group: "basic", name: "검정 고무신", price: 120, color: "#9aa3b2",
    desc: "단정한 검정 고무신", img: "src/assets/shop/shoe-basic-black-flat.webp" },
  { id: "shoe-basic-black-sneaker", slot: "shoe", group: "basic", name: "검은 운동화", price: 150, color: "#cfd6e4",
    desc: "어디든 잘 어울리는 검은 운동화", img: "src/assets/shop/shoe-basic-black-sneaker.webp" },
  // 화려한 클로그 4종 (시트1 2행)
  { id: "clog-pearl-white", slot: "shoe", group: "clog", name: "하얀 진주 클로그", price: 500, color: "#ffe9b8",
    desc: "진주 체인과 꽃 장식이 달린 하얀 클로그", img: "src/assets/shop/clog-pearl-white.webp" },
  { id: "clog-ribbon-pink", slot: "shoe", group: "clog", name: "분홍 리본 클로그", price: 600, color: "#ff8fab",
    desc: "큰 리본과 하트 보석이 달린 분홍 클로그", img: "src/assets/shop/clog-ribbon-pink.webp" },
  { id: "clog-jewel-black", slot: "shoe", group: "clog", name: "검은 보석 클로그", price: 700, color: "#ffd23e",
    desc: "금빛 보석이 박힌 검은 클로그", img: "src/assets/shop/clog-jewel-black.webp" },
  { id: "clog-jewel-lime", slot: "shoe", group: "clog", name: "라임 보석 클로그", price: 800, color: "#b9e62e",
    desc: "무지개 보석과 별 참이 달린 라임 클로그", img: "src/assets/shop/clog-jewel-lime.webp" },
  // 화려한 신발 4종 (시트2 2행) — 비싸게
  { id: "shoe-sparkle", slot: "shoe", group: "fancy", name: "반짝이 운동화", price: 550, color: "#c9a7ff",
    desc: "별 장식이 반짝이는 은빛 운동화", img: "src/assets/shop/shoe-sparkle.webp" },
  { id: "shoe-rainbow", slot: "shoe", group: "fancy", name: "무지개 쪼리", price: 650, color: "#5eead4",
    desc: "무지개 색에 별과 조개가 달린 쪼리", img: "src/assets/shop/shoe-rainbow.webp" },
  { id: "shoe-goldugg", slot: "shoe", group: "fancy", name: "황금 어그", price: 800, color: "#ffb703",
    desc: "복슬복슬 털에 별 참이 달린 황금 어그", img: "src/assets/shop/shoe-goldugg.webp" },
  { id: "shoe-jewel-heel", slot: "shoe", group: "fancy", name: "보석 하이힐", price: 1000, color: "#ff6bb5",
    desc: "보석과 진주가 박힌 분홍 하이힐", img: "src/assets/shop/shoe-jewel-heel.webp" },
  // 발자국 효과 (기존 유지)
  { id: "foot-star", slot: "footprint", group: "footprint", name: "별 발자국", price: 150,
    desc: "걸을 때 금빛 별이 떨어져", shape: "star", color: "#ffd23e", img: null },
  { id: "foot-heart", slot: "footprint", group: "footprint", name: "하트 발자국", price: 150,
    desc: "걸을 때 분홍 하트가 터져", shape: "heart", color: "#ff6bb5", img: null }
];
var COSMETIC_SLOTS = { jibbit: "지비츠", shoe: "신발", footprint: "발자국 효과" };
// 영구 강화: 단계마다 가격이 점진 상승하고, 모든 판에 실제 적용된다.
var PERM_UPGRADES = [
  { id: "atk", name: "공격력 강화", icon: "✦", color: "#ffd23e", max: 10,
    base: 70, growth: 1.6, per: "공격력 +4%",
    effect: function (s) { return "공격력 +" + s * 4 + "%"; } },
  { id: "hp", name: "체력 강화", icon: "♥", color: "#ff8fab", max: 5,
    base: 120, growth: 1.8, per: "하트 +1개",
    effect: function (s) { return "하트 +" + s + "개"; } },
  { id: "speed", name: "이동속도 강화", icon: "➤", color: "#5eead4", max: 10,
    base: 60, growth: 1.55, per: "이동속도 +3%",
    effect: function (s) { return "이동속도 +" + s * 3 + "%"; } },
  { id: "magnet", name: "자석 범위 강화", icon: "◉", color: "#a7f3d0", max: 10,
    base: 50, growth: 1.5, per: "자석 범위 +12",
    effect: function (s) { return "자석 범위 +" + s * 12; } }
];
var SHOP_STORAGE_KEY = "hy-slipper-hunters-shop-v1";
var BASIC_SHOE_ID = "shoe-basic-slipper";
function emptyShopState() {
  var owned = {};
  owned[BASIC_SHOE_ID] = true; // 기본 슬리퍼는 처음부터 보유·장착
  return { owned: owned,
           equipped: { jibbit: null, shoe: BASIC_SHOE_ID, footprint: null },
           upgrades: { atk: 0, hp: 0, speed: 0, magnet: 0 } };
}
function cosmeticById(id) {
  for (var i = 0; i < COSMETICS.length; i++) if (COSMETICS[i].id === id) return COSMETICS[i];
  return null;
}
function permUpgradeById(id) {
  for (var i = 0; i < PERM_UPGRADES.length; i++) if (PERM_UPGRADES[i].id === id) return PERM_UPGRADES[i];
  return null;
}
var shopState = emptyShopState();
try {
  var savedShop = JSON.parse(window.localStorage.getItem(SHOP_STORAGE_KEY) || "null");
  if (savedShop && typeof savedShop === "object") {
    // 코드 장식이던 옛 지비츠는 새 이미지 지비츠로 이어받는다
    var LEGACY_JIBBITS = { "jibbit-star": "jibbit-pearl-flower",
      "jibbit-heart": "jibbit-heart-jewel", "jibbit-jelly": "jibbit-ribbon",
      "jibbit-crown": "jibbit-pearl-rose" };
    COSMETICS.forEach(function (c) {
      if (savedShop.owned && savedShop.owned[c.id]) shopState.owned[c.id] = true;
    });
    Object.keys(LEGACY_JIBBITS).forEach(function (oldId) {
      if (savedShop.owned && savedShop.owned[oldId]) {
        shopState.owned[LEGACY_JIBBITS[oldId]] = true;
      }
    });
    Object.keys(COSMETIC_SLOTS).forEach(function (slot) {
      var eq = savedShop.equipped && savedShop.equipped[slot];
      if (eq && LEGACY_JIBBITS[eq]) eq = LEGACY_JIBBITS[eq];
      var def = eq && cosmeticById(eq);
      if (def && def.slot === slot && shopState.owned[eq]) shopState.equipped[slot] = eq;
    });
    PERM_UPGRADES.forEach(function (u) {
      var s = savedShop.upgrades ? Math.floor(Number(savedShop.upgrades[u.id]) || 0) : 0;
      shopState.upgrades[u.id] = Math.max(0, Math.min(u.max, s));
    });
  }
} catch (err) { /* storage unavailable: start with an empty shop */ }
// 옛 직업 화면 슬리퍼 선택 이어받기: 골랐던 어그·클로그·쪼리는 보유로
// 인정하고, 상점 신발을 장착한 적이 없으면 그 디자인을 장착한 채 시작한다.
// 신발 슬롯은 비지 않는다 — 장착이 없으면 기본 슬리퍼가 기본값이다.
var LEGACY_DESIGN_SHOES = { ugg: "shoe-ugg", clog: "shoe-clog", flip: "shoe-flip" };
shopState.owned[BASIC_SHOE_ID] = true;
if (LEGACY_DESIGN_SHOES[currentSlipper]) {
  shopState.owned[LEGACY_DESIGN_SHOES[currentSlipper]] = true;
}
if (!shopState.equipped.shoe) {
  shopState.equipped.shoe = LEGACY_DESIGN_SHOES[currentSlipper] || BASIC_SHOE_ID;
}
// currentSlipper는 장착 신발의 디자인으로 맞춘다 (무기 그림 폴백·옛 저장 호환)
function syncCurrentSlipper() {
  var shoe = equippedCosmetic("shoe");
  currentSlipper = shoe && shoe.design ? shoe.design : "basic";
  try { window.localStorage.setItem(SLIPPER_STORAGE_KEY, currentSlipper); }
  catch (err) { /* ignore */ }
}
function saveShopState() {
  try { window.localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(shopState)); }
  catch (err) { /* ignore */ }
}
function equippedCosmetic(slot) {
  var id = shopState.equipped[slot];
  return id ? cosmeticById(id) : null;
}
syncCurrentSlipper();
saveShopState(); // 이어받은 보유·장착을 상점 저장에 확정
function permStage(id) { return shopState.upgrades[id] || 0; }
function permDmgMul() { return 1 + permStage("atk") * 0.04; }
function permHpBonus() { return permStage("hp") * 20; } // 하트 1개 = 20
function permSpeedMul() { return 1 + permStage("speed") * 0.03; }
function permMagnetBonus() { return permStage("magnet") * 12; }
function permUpgradePrice(def) {
  var stage = permStage(def.id);
  if (stage >= def.max) return null;
  return Math.round(def.base * Math.pow(def.growth, stage) / 10) * 10;
}
// 상점 꾸미기 이미지(지비츠·신발) 로드 상태 확인
function cosmeticImg(def) {
  if (!def || !def.img) return null;
  var img = imgCache[def.img];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// 고른 슬리퍼 디자인을 중심 기준 회전시켜 그리고, 직업 빛 글로우를 입힌다.
// flipX면 발가락이 오른쪽(앞쪽)을 향하게 뒤집는다(손에 잡은 왕슬리퍼용).
function drawSlipperDesign(x, y, w, rot, designId, glow, squash, flipX) {
  var h = w * 236 / 432;
  var shoe = equippedCosmetic("shoe");
  var shoeImg = cosmeticImg(shoe);
  var img = shoeImg || slipperDesignImg(designId);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale((flipX ? -1 : 1) * (squash || 1), squash ? 1 / squash : 1);
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16 * SF; }
  if (img) {
    var dw = w, dh = h;
    if (shoeImg) {
      // 장착한 신발 그림을 원래 비율 그대로, 무기 크기 상자 안에 맞춘다
      var boxH = w * 0.62;
      var sc = Math.min(w / img.naturalWidth, boxH / img.naturalHeight);
      dw = img.naturalWidth * sc;
      dh = img.naturalHeight * sc;
    }
    if (!shoeImg || (shoe && shoe.design)) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.imageSmoothingEnabled = true;
    // 지비츠: 신발 윗부분에 이미지 장식을 단다
    var jibbitImg = cosmeticImg(equippedCosmetic("jibbit"));
    if (jibbitImg) {
      var jw = Math.max(14, w * 0.34);
      var jh = jw * jibbitImg.naturalHeight / jibbitImg.naturalWidth;
      ctx.shadowBlur = 0;
      ctx.drawImage(jibbitImg, w * 0.04 - jw / 2, -dh * 0.42 - jh / 2, jw, jh);
    }
  } else {
    ctx.fillStyle = "#b9e62e";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
var JOB_STORAGE_KEY = "hy-slipper-hunters-job";
var currentJob = "warrior";
try {
  var savedJob = window.localStorage.getItem(JOB_STORAGE_KEY);
  if (savedJob && JOB_DEFS[savedJob]) currentJob = savedJob;
} catch (err) { /* storage unavailable: keep the default job */ }
function jobDef() { return JOB_DEFS[currentJob]; }
function jobBalance() { return BALANCE.jobs[currentJob]; }
function heroDef() { return CHARACTERS[currentChar]; }
function pal() { return heroDef().palette; }
function skillColor(kind) {
  var P = pal();
  if (kind === "kick") return jobDef().color; // 던진 슬리퍼 빛 = 직업 빛 색
  if (kind === "lime") return P.light;
  if (kind === "star") return currentJob === "mage" ? P.star : jobDef().color;
  if (kind === "spin" || kind === "ult") return currentJob === "mage" ? P.star : jobDef().color;
  if (kind === "bomb") return "#ffd23e";
  if (kind === "basic" || kind === "job") return jobDef().color;
  return "#ffffff";
}
