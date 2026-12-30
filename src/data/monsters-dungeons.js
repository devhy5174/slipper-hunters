// ============================================================
// src/data/monsters-dungeons.js
// 몬스터·보스·던전 데이터 등록 파일.
// 새 몬스터는 MONSTER_TYPES에, 새 보스는 BOSS_DEFS에, 새 던전은 DUNGEONS에 항목을 추가하면
// 스폰·도감·던전 선택에 반영된다. 이미지 폴더는 src/assets/ 아래에 같은 규칙으로 넣는다.
// 프레임 이름 규칙(HERO_FRAMES 등)도 여기 있다.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 밸런스 별칭 (balance.ts가 원본)
var SKILLS = BALANCE.skills;
var TRANSFORM_LEVEL = BALANCE.transformLevel;
var TRANSFORM_DMG_MUL = BALANCE.transformDamageMul;
var HERO_MAX_HP = BALANCE.heroMaxHp;
var HERO_SPEED = BALANCE.heroSpeed;
var TOUCH_DAMAGE = BALANCE.touchDamage;
var SPIT_RANGE = BALANCE.spitRange;
var SPIT_COOLDOWN = BALANCE.spitCooldown;
var SPIT_ANIM_T = BALANCE.spitAnimT;
var SPIT_FIRE_AT = BALANCE.spitFireAt;
var SPIT_PROJ_SPEED = BALANCE.spitProjSpeed;
var SPITTER_CAP = BALANCE.spitterCap;
var QUEEN_RANGE = BALANCE.queenRange;
var QUEEN_THROW_CD = BALANCE.queenThrowCd;
var QUEEN_THROW_T = BALANCE.queenThrowT;
var QUEEN_THROW_FIRE_AT = BALANCE.queenThrowFireAt;
var QUEEN_BLOB_SPEED = BALANCE.queenBlobSpeed;
var QUEEN_SUMMON_CD = BALANCE.queenSummonCd;
var QUEEN_SUMMON_T = BALANCE.queenSummonT;
var QUEEN_SUMMON_FIRE_AT = BALANCE.queenSummonFireAt;

// ---------- sprites (existing processed frames, used exactly as-is) ----------
var HERO_FRAMES = {
  idle: ["idle-1", "idle-2"],
  walk: ["walk-1", "walk-2", "walk-3", "walk-4"],
  attack: ["attack-1", "attack-2", "attack-3", "attack-4"],
  hit: ["hit-1", "hit-2"],
  wave: ["wave-1", "wave-2"],
  kick: ["kick-1", "kick-2", "kick-3", "kick-4"],
  cast: ["cast-1", "cast-2", "cast-3", "cast-4"],
  spin: ["spin-1", "spin-2", "spin-3", "spin-4", "spin-5"]
};
var MON_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"]
};
var BOSS_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  jump: ["jump-1", "jump-2", "jump-3"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"]
};
var QUEEN_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  throw: ["throw-1", "throw-2", "throw-3"],
  summon: ["summon-1", "summon-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"]
};
var NEW_MON_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  special: ["special-1", "special-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"]
};
// 신발장 슬리퍼 몬스터: 3줄째가 사망 연출 4프레임이다
// (맞기 -> 끈 떨어지기/털 터지기/굽 부러지기 -> 어지러움 -> 반짝이며 사라짐).
// hit-1/death-1은 같은 "맞기" 그림을 쓴다.
var SLIPPER_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  special: ["special-1", "special-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2", "death-3", "death-4"]
};
// 왕슬리퍼 보스: special-1 높이 점프, special-2 내려찍기,
// move-3 회전, move-4 착지. 평소 이동은 move-1/2 + 통통(idle-2) + 착지.
var KINGSLIPPER_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "idle-2", "move-4"],
  special: ["special-1", "special-2"],
  spin: ["move-3"],
  land: ["move-4"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2", "death-3", "death-4"]
};
var SPIT_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  spit: ["spit-1", "spit-2", "spit-3"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"]
};
// Jelly types. The uploaded sheets were used exactly as drawn: only the
// magenta background was keyed out, then frames were cropped and aligned
// by body centre + ground baseline (anchorX / baseline in canvas px).
// drawW is the full canvas width on screen; body size differs per type.
var MONSTER_TYPES = {
  normal: { name: "보라 젤리", dir: "src/assets/monster", frames: MON_FRAMES,
    canvasW: 340, canvasH: 285, anchorX: 170, baseline: 278, drawW: 86,
    centerOff: 30, touchR: 48, sepR: 52, hpBarW: 46, hpColor: "#a06bff",
    ring: "rgba(196,166,255,.9)", floater: "#c4a6ff",
    burst: ["#ffffff", "#d8c2ff", "#c9a7ff", "#fff3b0"],
    hpMul: 1, speedMul: 1, knockMul: 1, stunMul: 1,
    deathSfx: "monsterDeath", flipRight: true, hopRate: 1 },
  fast: { name: "빠른 젤리", dir: "src/assets/monster-fast", frames: MON_FRAMES,
    canvasW: 352, canvasH: 242, anchorX: 176, baseline: 234, drawW: 70,
    centerOff: 20, touchR: 40, sepR: 44, hpBarW: 38, hpColor: "#2ee6a8",
    ring: "rgba(94,234,212,.9)", floater: "#5eead4",
    burst: ["#ffffff", "#a7f3d0", "#2ee6a8", "#fff3b0"],
    hpMul: 0.65, speedMul: 1.7, knockMul: 1.15, stunMul: 1.1,
    deathSfx: "fastDeath", flipRight: true, hopRate: 1.45 },
  tank: { name: "단단 젤리", dir: "src/assets/monster-tank", frames: MON_FRAMES,
    canvasW: 346, canvasH: 291, anchorX: 173, baseline: 283, drawW: 95,
    centerOff: 32, touchR: 56, sepR: 68, hpBarW: 58, hpColor: "#38bdf8",
    ring: "rgba(125,211,252,.9)", floater: "#7dd3fc",
    burst: ["#ffffff", "#bae6fd", "#38bdf8", "#fff3b0"],
    hpMul: 2.6, speedMul: 0.55, knockMul: 0.35, stunMul: 0.45,
    deathSfx: "tankDeath", flipRight: true, hopRate: 0.62 },
  spit: { name: "뱉는 젤리", dir: "src/assets/monster-spit", frames: SPIT_FRAMES,
    canvasW: 464, canvasH: 250, anchorX: 177, baseline: 242, drawW: 113,
    centerOff: 28, touchR: 44, sepR: 50, hpBarW: 46, hpColor: "#ff6bb5",
    ring: "rgba(255,158,199,.9)", floater: "#ff9ec7",
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 1.15, speedMul: 0.85, knockMul: 0.9, stunMul: 0.9,
    deathSfx: "spitDeath", flipRight: false, hopRate: 0.9 },
  gold: { name: "황금 젤리", dir: "src/assets/monster-gold", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 88,
    centerOff: 30, touchR: 42, sepR: 46, hpBarW: 44, hpColor: "#ffd23e",
    ring: "rgba(255,210,62,.95)", floater: "#ffd23e",
    burst: ["#ffffff", "#fff3b0", "#ffd23e", "#ffb703"],
    hpMul: 0.9, speedMul: 1.55, knockMul: 1.1, stunMul: 1,
    deathSfx: "fastDeath", flipRight: true, hopRate: 1.5 },
  split: { name: "분열 젤리", dir: "src/assets/monster-split", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 90,
    centerOff: 30, touchR: 46, sepR: 50, hpBarW: 46, hpColor: "#c084fc",
    ring: "rgba(192,132,252,.9)", floater: "#d8b4fe",
    burst: ["#ffffff", "#e9d5ff", "#c084fc", "#fff3b0"],
    hpMul: 1.35, speedMul: 0.95, knockMul: 0.9, stunMul: 0.9,
    deathSfx: "monsterDeath", flipRight: true, hopRate: 1 },
  splitMini: { name: "작은 분열 젤리", dir: "src/assets/monster-split", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 54,
    centerOff: 18, touchR: 34, sepR: 38, hpBarW: 32, hpColor: "#c084fc",
    ring: "rgba(192,132,252,.9)", floater: "#d8b4fe",
    burst: ["#ffffff", "#e9d5ff", "#c084fc", "#fff3b0"],
    hpMul: 0.4, speedMul: 1.35, knockMul: 1.2, stunMul: 1.1,
    deathSfx: "fastDeath", flipRight: true, hopRate: 1.4 },
  boom: { name: "자폭 젤리", dir: "src/assets/monster-boom", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 90,
    centerOff: 30, touchR: 46, sepR: 50, hpBarW: 46, hpColor: "#ff4d6d",
    ring: "rgba(255,77,109,.95)", floater: "#ff8fab",
    burst: ["#ffffff", "#ffd9ec", "#ff4d6d", "#ffb703"],
    hpMul: 1.1, speedMul: 1.05, knockMul: 0.9, stunMul: 0.9,
    deathSfx: "spitDeath", flipRight: true, hopRate: 1.1 },
  bigtank: { name: "탱크 젤리", dir: "src/assets/monster-bigtank", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 118,
    centerOff: 40, touchR: 62, sepR: 76, hpBarW: 64, hpColor: "#94a3b8",
    ring: "rgba(148,163,184,.95)", floater: "#cbd5e1",
    burst: ["#ffffff", "#e2e8f0", "#94a3b8", "#fff3b0"],
    hpMul: 4.2, speedMul: 0.42, knockMul: 0.22, stunMul: 0.35,
    deathSfx: "tankDeath", flipRight: true, hopRate: 0.55 },
  zombie: { name: "좀비 젤리", dir: "src/assets/monster-zombie", frames: NEW_MON_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 92,
    centerOff: 30, touchR: 48, sepR: 52, hpBarW: 48, hpColor: "#84cc16",
    ring: "rgba(132,204,22,.9)", floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#84cc16", "#fff3b0"],
    hpMul: 2.2, speedMul: 0.62, knockMul: 0.55, stunMul: 0.6,
    deathSfx: "tankDeath", flipRight: true, hopRate: 0.7 },
  // ----- 신발장 슬리퍼 몬스터 (시트 그대로, 마젠타 제거+4x3 자르기+바닥선 정렬) -----
  slipper: { name: "슬리퍼 몬스터", dir: "src/assets/monster-slipper", frames: SLIPPER_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 92,
    centerOff: 26, touchR: 48, sepR: 54, hpBarW: 46, hpColor: "#84cc16",
    ring: "rgba(185,230,46,.9)", floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#b9e62e", "#fff3b0"],
    hpMul: 1, speedMul: 1, knockMul: 1, stunMul: 1,
    deathSfx: "monsterDeath", flipRight: true, hopRate: 1.1, deathSeq: true },
  flip: { name: "쪼리 몬스터", dir: "src/assets/monster-flip", frames: SLIPPER_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 84,
    centerOff: 24, touchR: 42, sepR: 46, hpBarW: 40, hpColor: "#ff6bb5",
    ring: "rgba(255,107,181,.9)", floater: "#ff9ec7",
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 0.65, speedMul: 1.65, knockMul: 1.15, stunMul: 1.1,
    deathSfx: "fastDeath", flipRight: true, hopRate: 1.5, deathSeq: true },
  ugg: { name: "어그 슬리퍼 몬스터", dir: "src/assets/monster-ugg", frames: SLIPPER_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 106,
    centerOff: 30, touchR: 58, sepR: 72, hpBarW: 60, hpColor: "#d6a35c",
    ring: "rgba(214,163,92,.95)", floater: "#f2cf9b",
    burst: ["#ffffff", "#fff7e6", "#e8c48f", "#fff3b0"],
    hpMul: 3.2, speedMul: 0.5, knockMul: 0.3, stunMul: 0.4,
    deathSfx: "tankDeath", flipRight: true, hopRate: 0.6, deathSeq: true },
  heel: { name: "하이힐 몬스터", dir: "src/assets/monster-heel", frames: SLIPPER_FRAMES,
    canvasW: 360, canvasH: 320, anchorX: 180, baseline: 308, drawW: 88,
    centerOff: 34, touchR: 46, sepR: 50, hpBarW: 44, hpColor: "#ff4d6d",
    ring: "rgba(255,77,109,.95)", floater: "#ff8fab",
    burst: ["#ffffff", "#ffd9ec", "#ff4d6d", "#ffd23e"],
    hpMul: 1.25, speedMul: 0.95, knockMul: 0.9, stunMul: 0.9,
    deathSfx: "spitDeath", flipRight: true, hopRate: 1.05, deathSeq: true }
};
// Bosses render ~1.3x larger than the first sizing (drawW / centerOff /
// touchR / sepR below already include that factor; HP, speed and pattern
// timings are untouched). bossCapScale() caps the on-screen body width
// at 40% of the arena width so a narrow screen is never covered.
// Two bosses alternate every minute: the king leaps onto a telegraphed
// ring, the queen keeps her distance, throws a 3-blob spread and
// summons small jellies. Her sheet was used exactly as drawn too —
// magenta keyed out, frames cropped/aligned by body centre + baseline.
// Her canvas is wider because throw-2 carries the blob beside her.
var BOSS_DEFS = {
  king: { name: "젤리왕", dir: "src/assets/boss", frames: BOSS_FRAMES,
    canvasW: 380, canvasH: 330, anchorX: 190, baseline: 321, drawW: 202,
    centerOff: 68, touchR: 91, sepR: 114, hpBarW: 0, hpColor: "#ff4d6d",
    ring: "rgba(255,210,62,.95)", floater: "#ffd23e",
    burst: ["#ffffff", "#d8c2ff", "#c9a7ff", "#fff3b0"],
    hpMul: 1, speedMul: 1, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: true, hopRate: 0.8 },
  queen: { name: "젤리 여왕", dir: "src/assets/boss-queen", frames: QUEEN_FRAMES,
    canvasW: 470, canvasH: 312, anchorX: 185, baseline: 300, drawW: 293,
    centerOff: 62, touchR: 91, sepR: 114, hpBarW: 0, hpColor: "#ff6bb5",
    ring: "rgba(255,158,199,.95)", floater: "#ff9ec7", bodyFrac: 0.46,
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 1, speedMul: 1, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: false, hopRate: 0.8 },
  dragon: { name: "용 젤리", dir: "src/assets/boss-dragon", frames: NEW_MON_FRAMES,
    canvasW: 440, canvasH: 370, anchorX: 220, baseline: 358, drawW: 218,
    centerOff: 73, touchR: 94, sepR: 117, hpBarW: 0, hpColor: "#22c55e",
    ring: "rgba(255,122,26,.95)", floater: "#ffb703",
    burst: ["#ffffff", "#ffedd5", "#ff7a1a", "#22c55e"],
    hpMul: 1, speedMul: 0.92, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: true, hopRate: 0.8 },
  pirate: { name: "해적 젤리", dir: "src/assets/boss-pirate", frames: NEW_MON_FRAMES,
    canvasW: 440, canvasH: 370, anchorX: 220, baseline: 358, drawW: 218,
    centerOff: 73, touchR: 94, sepR: 117, hpBarW: 0, hpColor: "#38bdf8",
    ring: "rgba(56,189,248,.95)", floater: "#7dd3fc",
    burst: ["#ffffff", "#e0f2fe", "#38bdf8", "#ffd23e"],
    hpMul: 1, speedMul: 0.95, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: true, hopRate: 0.8 },
  zombieking: { name: "좀비왕 젤리", dir: "src/assets/boss-zombieking", frames: NEW_MON_FRAMES,
    canvasW: 440, canvasH: 370, anchorX: 220, baseline: 358, drawW: 218,
    centerOff: 73, touchR: 94, sepR: 117, hpBarW: 0, hpColor: "#84cc16",
    ring: "rgba(132,204,22,.95)", floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#84cc16", "#c084fc"],
    hpMul: 1, speedMul: 0.88, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: true, hopRate: 0.75 },
  kingslipper: { name: "왕슬리퍼", dir: "src/assets/boss-kingslipper", frames: KINGSLIPPER_FRAMES,
    canvasW: 440, canvasH: 370, anchorX: 220, baseline: 358, drawW: 229,
    centerOff: 70, touchR: 94, sepR: 117, hpBarW: 0, hpColor: "#ffd23e",
    ring: "rgba(255,210,62,.95)", floater: "#ffd23e",
    burst: ["#ffffff", "#fff3b0", "#ffd23e", "#ff6bb5"],
    hpMul: 1, speedMul: 1, knockMul: 0.16, stunMul: 0.3,
    deathSfx: "bossDeath", flipRight: true, hopRate: 0.8, deathSeq: true }
};
// 던전 5개: 몬스터 구성이 한 번에 다 나오지 않게 나눈다.
// 황금 젤리는 모든 던전 보너스. bg = 배경 테마 색.
// 전부 처음부터 열려 있다 (차례로 깨서 여는 방식 아님).
// signature = 그 던전을 골랐다는 게 시작하자마자 보이게 첫 스폰에 섞는 대표 젤리.
// 배경은 폰에서도 한눈에 구분되게 색을 확실히 벌렸다 (보라/파랑/초록/빨강).
var DUNGEONS = {
  field: { name: "라임 들판", monsters: ["normal", "fast", "tank", "spit"],
    bosses: ["king", "queen"], signature: null,
    bg: { top: "#463a75", mid: "#2e2650", bot: "#211a3d", pool: "rgba(124,58,237,.30)", pool2: "rgba(185,230,46,.16)", ring: "rgba(185,230,46,.38)" } },
  pirate: { name: "해적 바다", monsters: ["normal", "fast", "split", "boom", "spit"],
    bosses: ["pirate"], signature: "split",
    bg: { top: "#14507a", mid: "#0d3554", bot: "#082238", pool: "rgba(56,189,248,.36)", pool2: "rgba(255,210,62,.14)", ring: "rgba(56,189,248,.48)" } },
  zombie: { name: "좀비 묘지", monsters: ["normal", "fast", "zombie", "tank", "bigtank"],
    bosses: ["zombieking"], signature: "zombie",
    bg: { top: "#33512c", mid: "#223a20", bot: "#152615", pool: "rgba(132,204,22,.32)", pool2: "rgba(192,132,252,.16)", ring: "rgba(132,204,22,.45)" } },
  volcano: { name: "용의 화산", monsters: ["normal", "fast", "boom", "bigtank", "spit"],
    bosses: ["dragon"], signature: "boom",
    bg: { top: "#6e2b1e", mid: "#4a1e16", bot: "#2e130e", pool: "rgba(255,122,26,.38)", pool2: "rgba(255,210,62,.16)", ring: "rgba(255,122,26,.50)" } },
  // 신발장: 기본 젤리 없이 슬리퍼 몬스터만 (황금 젤리 보너스는 공통 유지).
  // 배경은 따뜻한 나무 신발장 + 금빛 테마.
  shoe: { name: "신발장", monsters: ["slipper", "flip", "ugg", "heel"],
    bosses: ["kingslipper"], signature: "flip",
    bg: { top: "#5a3d22", mid: "#3d2817", bot: "#281809", pool: "rgba(255,210,62,.34)", pool2: "rgba(255,107,181,.15)", ring: "rgba(255,210,62,.48)" } }
};
var DUNGEON_STORAGE_KEY = "hy-slipper-hunters-dungeon";
var currentDungeon = "field";
try {
  var savedDungeon = window.localStorage.getItem(DUNGEON_STORAGE_KEY);
  if (savedDungeon && DUNGEONS[savedDungeon]) currentDungeon = savedDungeon;
} catch (err) { /* storage unavailable: keep the field */ }
function dungeonDef() { return DUNGEONS[currentDungeon]; }
var BOSS_DEF = BOSS_DEFS.king;
function monDef(m) {
  return m.isBoss ? BOSS_DEFS[m.bossKind || "king"] : MONSTER_TYPES[m.type || "normal"];
}
// Screen-size cap for the enlarged bosses: the body (not the full
// sprite canvas, which carries empty margin / the queen's blob) may
// take at most 40% of the arena width. At phone width (390) the full
// 1.3x size fits under the cap; only narrower arenas scale the boss
// back down, and every size-derived value (draw, centre, touch and
// separation radii) goes through this factor so they stay in sync.
// W / SF are declared with the canvas sizing below; this only runs
// during play, after resize() has set them.
function bossCapScale(m) {
  if (!m || !m.isBoss || !W || !SF) return 1;
  var def = monDef(m);
  var bodyW = def.drawW * SF * (def.bodyFrac || 0.72);
  var capW = W * 0.40;
  return bodyW > capW ? capW / bodyW : 1;
}
// Four selectable heroes: identical stats/skills/cooldowns, only the
// sprite set and effect colors differ. The silver ponytail and blonde
// long-hair frames use a wider canvas (264 vs 226) so hair and motion
// marks are never clipped; height, baseline and in-game scale match
// hero 1 exactly.
var PALETTES = {
  brown: {
    star: "#ffd23e", starLight: "#ffe98a", starPale: "#fff3b0", starDeep: "#ffb703",
    starRing: "rgba(255,210,62,.95)", starFlash: "rgba(255,210,62,.85)",
    light: "#b9e62e", lightLight: "#dcf78a", lightPale: "#eaffb0", lightDeep: "#7fb80e",
    lightRing: "rgba(185,230,46,.9)", lightFlash: "rgba(185,230,46,.8)",
    impactAlt: "#ffd23e", impactFlash: "rgba(255,243,176,.85)"
  },
  silver: {
    star: "#c9a7ff", starLight: "#e6dcff", starPale: "#f4efff", starDeep: "#8b5cf6",
    starRing: "rgba(201,167,255,.95)", starFlash: "rgba(201,167,255,.85)",
    light: "#2ee6a8", lightLight: "#a7f3d0", lightPale: "#d1fae5", lightDeep: "#0ea47a",
    lightRing: "rgba(94,234,212,.92)", lightFlash: "rgba(46,230,168,.8)",
    impactAlt: "#c9a7ff", impactFlash: "rgba(230,220,255,.85)"
  },
  boy: {
    star: "#4da3ff", starLight: "#a5d8ff", starPale: "#e0f2fe", starDeep: "#2563eb",
    starRing: "rgba(77,163,255,.95)", starFlash: "rgba(77,163,255,.85)",
    light: "#3ddc84", lightLight: "#a7f3c9", lightPale: "#dcfce7", lightDeep: "#16a34a",
    lightRing: "rgba(61,220,132,.92)", lightFlash: "rgba(61,220,132,.8)",
    impactAlt: "#4da3ff", impactFlash: "rgba(224,242,254,.85)"
  },
  blonde: {
    star: "#ff6bb5", starLight: "#ffb3d9", starPale: "#ffd9ec", starDeep: "#e84393",
    starRing: "rgba(255,107,181,.95)", starFlash: "rgba(255,107,181,.85)",
    light: "#ffab5e", lightLight: "#ffd9a8", lightPale: "#fff0d6", lightDeep: "#e07b2a",
    lightRing: "rgba(255,171,94,.92)", lightFlash: "rgba(255,171,94,.8)",
    impactAlt: "#ff6bb5", impactFlash: "rgba(255,217,236,.85)"
  }
};
var QUEEN_BURST_PALETTE = {
  star: "#ff6bb5", starLight: "#ffb3d9", starPale: "#ffd9ec", starDeep: "#e84393",
  starRing: "rgba(255,107,181,.95)", light: "#ffd23e"
};
function bossBurstPalette(m) {
  return m.bossKind === "queen" ? QUEEN_BURST_PALETTE : PALETTES.brown;
}
