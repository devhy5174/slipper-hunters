// ============================================================
// src/game/sprites.js
// 이미지 캐시와 직업 포즈 시트 접근, 손 위치·무기 앵커 좌표.
// 스프라이트는 제작자가 준 그림 그대로 쓴다(배경 제거·자르기만, 다시 그리지 않는다).
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

var imgCache = {};
function loadImg(path) {
  if (!imgCache[path]) { var im = new Image(); im.src = path; imgCache[path] = im; }
  return imgCache[path];
}
Object.keys(CHARACTERS).forEach(function (cid) {
  Object.keys(HERO_FRAMES).forEach(function (k) {
    HERO_FRAMES[k].forEach(function (f) { loadImg(CHARACTERS[cid].dir + "/" + f + ".webp"); });
  });
});
Object.keys(MONSTER_TYPES).forEach(function (tid) {
  var def = MONSTER_TYPES[tid];
  Object.keys(def.frames).forEach(function (k) {
    def.frames[k].forEach(function (f) { loadImg(def.dir + "/" + f + ".webp"); });
  });
});
Object.keys(BOSS_DEFS).forEach(function (kind) {
  var bdef = BOSS_DEFS[kind];
  Object.keys(bdef.frames).forEach(function (k) {
    bdef.frames[k].forEach(function (f) { loadImg(bdef.dir + "/" + f + ".webp"); });
  });
});
loadImg("src/assets/monster-spit/blob.webp"); // the spitter's jelly blob, cropped from its sheet
loadImg("src/assets/boss-queen/blob.webp");   // the queen's thrown blob, from her sheet
// Transform/ult wings: the uploaded wing sheet used exactly as
// drawn — magenta keyed out only, cropped into up/down flap frames on a
// shared 580x380 canvas whose attach point (back centre, star line) is
// (290, 226) in both frames, so flapping never shifts the anchor.
loadImg("src/assets/wings/wing-up.webp");
loadImg("src/assets/wings/wing-down.webp");
// 슬리퍼 디자인 4종 미리 불러오기 (상점 신발 무기 그림과 같은 파일)
Object.keys(SLIPPER_DESIGNS).forEach(function (id) {
  loadImg(SLIPPER_DESIGNS[id].img);
});
COSMETICS.forEach(function (c) { if (c.img) loadImg(c.img); if (c.icon) loadImg(c.icon); });
// 궁수 포즈 시트: 무기 없는 새 시트(활·화살 없음)를 사용자가 만든
// 그림 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로
// 잘라 바닥선·키를 기존 프레임과 맞춘 320x276 공통 캔버스
// (assets/archer/<캐릭터>-<1..8>.png). 발사 때 쓰는 조준·당기기·
// 발사 프레임(3~6)만 미리 불러온다. 활은 코드 빛 활로만 그린다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [3, 4, 5, 6].forEach(function (n) { loadImg("src/assets/archer/" + cid + "-" + n + ".webp"); });
});
function archerImg(frame) { return imgCache["src/assets/archer/" + currentChar + "-" + frame + ".webp"]; }
// 코드 빛 활을 붙일 자리: 포즈 캔버스(320x276) 기준 앞손(활 잡은
// 주먹) 중심(gripX, cy)과 프레임별 시위 당김 깊이(활 끝 기준).
// 조준(3)은 시위 그대로, 당기기(4)→꽉 당기기(5)는 턱 옆 뒷손까지,
// 발사(6)는 시위가 앞으로 튕긴다.
var ARCHER_BOW_GRIP_X = { brown: 206, silver: 204, boy: 198, blonde: 203 };
var ARCHER_BOW_CY = { brown: 145, silver: 143, boy: 141, blonde: 144 };
var ARCHER_BOW_PULL = { 3: 0, 4: -38, 5: -58, 6: 8 };
// 전사 포즈 시트: 무기 없는 시트(두 손 동작만)를 사용자가 만든 그림
// 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로 잘라
// 바닥선·키·몸 중심을 궁수 프레임에 맞춘 320x292 공통 캔버스
// (assets/warrior/<캐릭터>-<1..8>.png, 머리 위로 들어올리는 프레임
// 때문에 궁수보다 16px 높다). 휘두르기 때 쓰는 잡기·들어올리기·
// 내려찍기·마무리 프레임(2~5)만 미리 불러온다. 큰 슬리퍼는 코드로
// 그린 금빛 왕슬리퍼(고른 디자인 확대+금빛 글로우)를 손에 붙인다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [2, 3, 4, 5].forEach(function (n) { loadImg("src/assets/warrior/" + cid + "-" + n + ".webp"); });
});
function warriorImg(frame) { return imgCache["src/assets/warrior/" + currentChar + "-" + frame + ".webp"]; }
// 금빛 왕슬리퍼를 붙일 자리: 포즈 캔버스(320x292) 기준 두 손 중심
// (hx, hy)과 슬리퍼 기울기(rot, 발가락이 앞쪽). 잡기(2)는 몸 앞
// 아래, 들어올리기(3)는 머리 위, 내려찍기(4)는 앞발 쪽 땅, 마무리
// (5)는 앞으로 뻗은 손끝에 맞췄다. 슬리퍼는 캐릭터 앞 레이어에
// 그리므로, 뒤꿈치가 얼굴을 완전히 가리지 않게 손 기준점을 앞쪽
// (들어올리기는 앞+위쪽)으로 살짝 밀어 뒀다.
var WARRIOR_HAND = {
  // carry: 평소(서 있기·이동)에도 왕슬리퍼를 들고 있다. 잡기(2)와
  // 같은 손 x·기울기라 공격 포즈로 넘어갈 때 하나로 이어지고,
  // 발가락 끝이 땅에 닿게 손만 살짝 위로 올렸다.
  carry: { hx: 196, hy: 188, rot: 0.55 },
  2: { hx: 196, hy: 202, rot: 0.55 },
  3: { hx: 208, hy: 40, rot: -0.2 },
  4: { hx: 202, hy: 252, rot: 0.95 },
  5: { hx: 246, hy: 160, rot: 0.3 }
};
// 마법사·폭탄술사 포즈 시트: 무기 없는 시트(동작만)를 사용자가 만든
// 그림 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로 잘라
// 바닥선·키·몸 중심을 궁수 프레임에 맞춘 320x276 공통 캔버스
// (assets/mage/<캐릭터>-<1..8>.png, assets/bomber/<캐릭터>-<1..8>.png).
// 공격 때 쓰는 프레임(2~5)만 미리 불러온다. 마법사는 코드로 그린
// 보랏빛 별을, 폭탄술사는 주황빛 폭탄슬리퍼를 손에 붙인다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [2, 3, 4, 5].forEach(function (n) {
    loadImg("src/assets/mage/" + cid + "-" + n + ".webp");
    loadImg("src/assets/bomber/" + cid + "-" + n + ".webp");
  });
});
function mageImg(frame) { return imgCache["src/assets/mage/" + currentChar + "-" + frame + ".webp"]; }
function bomberImg(frame) { return imgCache["src/assets/bomber/" + currentChar + "-" + frame + ".webp"]; }
// 캐릭터별 몸 중심 차이만큼 무기 앵커를 옮긴다 (갈색 단발 기준).
var POSE_CHAR_DX = { brown: 0, silver: -8, boy: -14, blonde: -6 };
// 보랏빛 별을 붙일 자리: 포즈 캔버스(320x276) 기준 별 중심.
// 두 손 모으기(2)는 가슴 앞, 손 들어 올리기(3)는 앞손 끝,
// 하늘로 손 뻗기(4)는 뻗은 손 위, 마법 시전(5)은 두 손끝 앞.
// carry는 평소(서 있기·이동)에도 별을 들고 있는 자리다.
var MAGE_STAR = {
  carry: { hx: 222, hy: 152 },
  2: { hx: 168, hy: 142 },
  3: { hx: 238, hy: 100 },
  4: { hx: 246, hy: 54 },
  5: { hx: 254, hy: 132 }
};
// 작은 폭탄슬리퍼를 잡은 손 자리: 포즈 캔버스 기준 주먹 중심(hx, hy)과
// 슬리퍼 기울기(rot). 잡기(2)는 앞손, 팔 뒤로 젖히기(3)는 뒤로 뻗은
// 손(발가락이 뒤쪽)이다. 힘껏 던지기(4)·던진 뒤(5)에는 손의 슬리퍼가
// 이미 투사체로 날아가 손이 비어 있고, carry는 평소 들고 있는 자리다.
var BOMBER_HAND = {
  carry: { hx: 190, hy: 155, rot: 0.5, flip: true },
  2: { hx: 212, hy: 140, rot: 0.45, flip: true },
  3: { hx: 58, hy: 132, rot: -0.45, flip: false },
  4: { hx: 252, hy: 138, rot: 0.15, flip: true },
  5: { hx: 202, hy: 188, rot: 0.6, flip: true, scale: 0.85 }
};
// 폭탄술사 손 상태: 들고 있다가 던지는 순간 손이 비고(투사체가 그
// 슬리퍼다), 잠시 뒤 다음 던지기 전에 작은 팝과 함께 손에 다시
// 나타난다. 전사처럼 계속 들고 휘두르는 모습이 되지 않게 하는 연출.
var BOMBER_POP_DUR = 0.18; // 손에 다시 나타나는 팝 시간
function throwBomberHand(emptyDur) {
  if (!hero || currentJob !== "bomber") return;
  hero.bomberEmptyT = Math.max(hero.bomberEmptyT || 0, emptyDur);
  hero.bomberEmptyTotal = hero.bomberEmptyT;
  hero.bomberPopT = 0;
}
function restoreBomberHand() {
  if (!hero || currentJob !== "bomber" || !(hero.bomberEmptyT > 0)) return;
  hero.bomberEmptyT = 0;
  hero.bomberPopT = BOMBER_POP_DUR;
}
function updateBomberHand(dt) {
  if (!hero || currentJob !== "bomber") return;
  if (hero.bomberEmptyT > 0) {
    hero.bomberEmptyT -= dt;
    var emptiedFor = (hero.bomberEmptyTotal || 0) - hero.bomberEmptyT;
    // 다음 기본 던지기 준비 동작(쿨타임 0.3초 전)이 오기 전에 손에
    // 돌아오게, 쿨타임이 가까우면 빈손 시간을 조금 앞당겨 끝낸다.
    if (hero.bomberEmptyT <= 0 ||
        (emptiedFor >= 0.34 && basicCd > 0 && basicCd <= 0.48)) {
      hero.bomberEmptyT = 0;
      hero.bomberPopT = BOMBER_POP_DUR;
    }
  } else if (hero.bomberPopT > 0) {
    hero.bomberPopT = Math.max(0, hero.bomberPopT - dt);
  }
}
// 손 슬리퍼 크기 배율: 빈손이면 0(안 그림), 다시 나타날 때는 작게
// 튀어나와 살짝 커졌다가 제 크기로 앉는다.
function bomberHandScale() {
  if (!hero || currentJob !== "bomber" || hero.bomberEmptyT > 0) return 0;
  if (!hero.bomberPopT || hero.bomberPopT <= 0) return 1;
  var t = 1 - hero.bomberPopT / BOMBER_POP_DUR;
  if (reduced) return 0.82 + 0.18 * t;
  return 0.3 + 0.7 * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI) * 0.12;
}
function heroImg(name) { return imgCache[heroDef().dir + "/" + name + ".webp"]; }
function monImg(m, name) { return imgCache[monDef(m).dir + "/" + name + ".webp"]; }

// ---------- balance: src/data/balance.ts ----------
// Per-character ultimate visuals. A new hero only needs a new entry
// here (e.g. { kind: "heart-rain", name: "분홍 하트비!" }) plus a matching
// branch in ultSkyFx / ultHitFx — damage and cooldown stay shared.
var ULT_STYLES = {
  brown:  { kind: "star-rain",    name: "황금 별비!" },
  silver: { kind: "comet-shower", name: "달빛 혜성!" },
  boy:    { kind: "lightning",    name: "파란 번개!" },
  blonde: { kind: "heart-rain",   name: "분홍 하트비!" }
};
function ultStyle() { return ULT_STYLES[currentChar] || ULT_STYLES.brown; }

// ---------- DOM ----------
