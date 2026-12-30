// ============================================================
// src/game/state.js
// 게임 상태 변수, 화면 크기(resize), 코인·최고기록 저장(localStorage),
// 판 강화 합산(mods), 쿨타임, 입력 상태. 코인은 벌 때마다 바로 저장된다.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// 랭킹 기록(Ranking, 내 기록만 localStorage 저장)과 닉네임 저장도 여기 있다.
// ============================================================

var W = 390, H = 700, SF = 1;
function resize() {
  var rect = arena.getBoundingClientRect();
  W = Math.max(280, rect.width);
  H = Math.max(420, rect.height);
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SF = Math.max(0.85, Math.min(1.12, Math.min(W / 430, H / 660)));
  if (hero && state === "ready") { hero.x = W / 2; hero.y = H * 0.55; }
  clampToArena(hero);
  monsters.forEach(clampToArena);
}
function clampToArena(e) {
  if (!e) return;
  if (e.isBoss) {
    var mx = Math.min(W * 0.30, 84);
    var minY = Math.min(H * 0.30, 188);
    e.x = Math.max(mx, Math.min(W - mx, e.x));
    e.y = Math.max(minY, Math.min(H - 40, e.y));
  } else {
    var mx = (e.type === "tank" || e.type === "ugg") ? 50 : 36;
    e.x = Math.max(mx, Math.min(W - mx, e.x));
    e.y = Math.max(118, Math.min(H - 34, e.y));
  }
}

// background stars (normalized positions, stable across resizes)
var bgStars = [];
(function () {
  var seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var i = 0; i < 46; i++) {
    bgStars.push({ x: rnd(), y: rnd(), r: 0.8 + rnd() * 1.6, lime: rnd() < 0.16, tw: rnd() * 6.28 });
  }
})();

// ---------- game state ----------
var state = "ready"; // ready | playing | levelup | ending | over
var hero = null;
var monsters = [];
var projectiles = [];
var slippers = []; // 발차기 slipper boomerangs (out -> hit -> return -> bounce)
var basicProjectiles = []; // 직업 기본 공격 투사체 (궁수 화살 / 폭탄술사 폭탄)
var pendingBlasts = []; // 예정된 폭발·낙하 (마법사 별비 / 폭탄 연쇄)
var basicCd = 0; // 직업 기본 공격 쿨타임 남은 시간
var enemyProjectiles = [];
var particles = [];
var floaters = [];
var pickups = []; // 경험치 구슬 · 코인 · 하트 · 폭탄 (자석으로 끌려온다)
var elapsed = 0, kills = 0, level = 1, exp = 0, wave = 1;
var spawnTimer = 0, shake = 0, flashRed = 0, timeNow = 0;
var bossRef = null, spawnPause = 0, bannerTimeout = null;
var bossSpawned = false; // 이번 판 보스가 이미 나왔는가 (판마다 한 번, 2:20)
var nextBossKind = "king"; // 판마다 젤리왕 -> 젤리 여왕 번갈아
var eventIndex = 0; // 다음에 터질 30초 이벤트 번호
var pendingChoices = 0; // 레벨업으로 쌓인 3택 선택 횟수
var currentChoices = []; // 지금 카드에 떠 있는 선택지 id 3개
var upgrades = {}; // 선택지별 보유 개수 { id: count }
var mods = null; // 이번 판 강화 합산 (resetMods에서 초기화)
var runCoins = 0; // 이번 판 획득 코인 (코인 배율 적용 전후 소수 누적)
var runCoinsBanked = 0; // 이번 판 코인 중 이미 보유 코인에 적립한 몫
var combo = 0, comboTimer = 0, maxCombo = 0;
var hitStop = 0; // 히트스톱 남은 시간(실시간 기준)
var endingT = 0, runEnded = false, endClear = false;
var endless = false; // 클리어 후 무한 성장 구간인가
var clearCounted = false; // 이번 판 클리어를 기록에 이미 셌는가
var bossCount = 0; // 이번 판 등장한 보스 수 (왕/여왕 번갈아)
var runBossKills = 0; // 이번 판 처치한 보스 수 (랭킹 보너스용)
var nextBossAt = Infinity; // 무한 구간 다음 보스 등장 시각(초)
var goldTimer = 26; // 황금 젤리 보너스 등장 타이머
var nextEndlessEventAt = Infinity, endlessEventCycle = 0;
var endReason = null; // "hp" | "time"
var recordsBefore = null; // 판 시작 시점 최고기록 (신기록 판정 기준)
var recordsCommitted = false, lastRecordResult = null;
var timeScale = 1; // 테스트 훅 전용 시간 가속 (기본 1)
var COIN_STORAGE_KEY = "hy-slipper-hunters-coins";
var RUN_STORAGE_KEY = "hy-slipper-hunters-runs";
function loadTotalCoins() {
  try { return Math.max(0, parseInt(window.localStorage.getItem(COIN_STORAGE_KEY), 10) || 0); }
  catch (err) { return 0; }
}
function saveTotalCoins(n) {
  try { window.localStorage.setItem(COIN_STORAGE_KEY, String(n)); } catch (err) { /* ignore */ }
}
// 이번 판 코인은 벌 때마다 바로 보유 코인에 적립한다. 자동사냥으로
// 안 죽은 채 메인으로 나가거나 앱을 닫아도 번 코인이 사라지지 않는다.
// 아직 적립 안 된 몫만 더하므로 몇 번 불러도 중복 적립되지 않는다.
function bankRunCoins() {
  var earned = Math.floor(runCoins);
  var delta = earned - runCoinsBanked;
  if (delta > 0) {
    saveTotalCoins(loadTotalCoins() + delta);
    runCoinsBanked = earned;
  }
  return loadTotalCoins();
}

// ---------- 최고기록 ----------
// 기록은 이 모듈 한곳에서만 읽고 쓴다. 저장 형태는
// { version, bestLevel, bestKills, bestTimeSec, clears, updatedAt }
// 하나로 모아뒀다. 나중에 서버 랭킹을 붙일 때는 이 객체를 그대로
// 서버로 보내고, load/save만 서버 응답으로 바꾸면 된다.
var Records = (function () {
  var KEY = "hy-slipper-hunters-records-v1";
  function empty() {
    return { version: 1, bestLevel: 0, bestKills: 0, bestTimeSec: 0, clears: 0, updatedAt: null };
  }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return empty();
      var d = JSON.parse(raw), r = empty();
      ["bestLevel", "bestKills", "bestTimeSec", "clears"].forEach(function (k) {
        r[k] = Math.max(0, Math.floor(Number(d && d[k]) || 0));
      });
      r.updatedAt = d && typeof d.updatedAt === "string" ? d.updatedAt : null;
      return r;
    } catch (err) { return empty(); }
  }
  function save(r) {
    r.updatedAt = new Date().toISOString();
    try { window.localStorage.setItem(KEY, JSON.stringify(r)); } catch (err) { /* ignore */ }
    return r;
  }
  // 클리어는 보스를 잡은 순간 바로 센다 (무한 구간에서 메인으로 나가도 유지)
  function addClear() {
    var r = load();
    r.clears += 1;
    return save(r);
  }
  // 한 판 결과를 최고기록에 반영하고, 판 시작 전 기록과 비교해 신기록 여부를 돌려준다
  function commitRun(run, before) {
    var r = load();
    var flags = {
      level: run.level > before.bestLevel,
      kills: run.kills > before.bestKills,
      time: run.timeSec > before.bestTimeSec
    };
    r.bestLevel = Math.max(r.bestLevel, run.level);
    r.bestKills = Math.max(r.bestKills, run.kills);
    r.bestTimeSec = Math.max(r.bestTimeSec, run.timeSec);
    save(r);
    return { records: r, newRecords: flags };
  }
  return { load: load, addClear: addClear, commitRun: commitRun, KEY: KEY };
})();
// ---------- 랭킹 ----------
// 종합 점수 = 처치 1마리 10점 + 생존 1초 5점 + 보스 처치 1회 500점.
// 지금은 이 기기에 내 최고 한 판만 저장한다. 저장 형태는 나중에 서버
// 랭킹(Supabase 등)에 그대로 올릴 행 모양으로 맞춰뒀다:
//   { version, nickname, best: { score, level, kills, timeSec,
//     bossKills, dungeon, job, character, updatedAt }, updatedAt }
// 서버를 붙일 때는 commitRun에서 best를 닉네임+기기 번호와 함께
// 보내고, 목록은 서버 응답 배열을 renderRanking에 넘기면 된다.
var RANK_SCORE = { kill: 10, second: 5, boss: 500 };
function rankScoreOf(run) {
  return run.kills * RANK_SCORE.kill
    + run.timeSec * RANK_SCORE.second
    + run.bossKills * RANK_SCORE.boss;
}
var Ranking = (function () {
  var KEY = "hy-slipper-hunters-ranking-v1";
  function empty() {
    return { version: 1, nickname: "", best: null, updatedAt: null };
  }
  function cleanEntry(d) {
    if (!d || typeof d !== "object") return null;
    var e = {
      level: Math.max(0, Math.floor(Number(d.level) || 0)),
      kills: Math.max(0, Math.floor(Number(d.kills) || 0)),
      timeSec: Math.max(0, Math.floor(Number(d.timeSec) || 0)),
      bossKills: Math.max(0, Math.floor(Number(d.bossKills) || 0)),
      dungeon: typeof d.dungeon === "string" ? d.dungeon : "",
      job: typeof d.job === "string" ? d.job : "",
      character: CHARACTERS[d.character] ? d.character : "",
      legacy: d.legacy === true, // 랭킹 도입 전 최고기록 합산 표시용
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : null
    };
    e.score = rankScoreOf(e); // 점수는 항상 항목에서 다시 계산한다
    return e.score > 0 ? e : null;
  }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return empty();
      var d = JSON.parse(raw), r = empty();
      r.nickname = typeof (d && d.nickname) === "string"
        ? d.nickname.slice(0, 12) : "";
      r.best = cleanEntry(d && d.best);
      r.updatedAt = d && typeof d.updatedAt === "string" ? d.updatedAt : null;
      return r;
    } catch (err) { return empty(); }
  }
  function save(r) {
    r.updatedAt = new Date().toISOString();
    try { window.localStorage.setItem(KEY, JSON.stringify(r)); } catch (err) { /* ignore */ }
    return r;
  }
  // 랭킹이 생기기 전 최고기록은 실제 한 판이 아니므로, 항목별
  // 최고값을 합친 '이전 기록'으로 구분해 표시한다. 보스 처치 횟수는
  // 따로 저장한 적이 없어 클리어했으면 최소 1회만 인정한다.
  // 다음 판을 마치면 점수와 상관없이 그 판 기록으로 교체된다.
  function seedFromRecords(r) {
    if (r.best) return r;
    var rec = Records.load();
    if (!rec.bestLevel && !rec.bestKills && !rec.bestTimeSec) return r;
    r.best = cleanEntry({
      level: rec.bestLevel, kills: rec.bestKills, timeSec: rec.bestTimeSec,
      bossKills: rec.clears > 0 ? 1 : 0, dungeon: "", job: "",
      character: currentChar, legacy: true, updatedAt: rec.updatedAt
    });
    if (r.best) save(r);
    return r;
  }
  function loadSeeded() { return seedFromRecords(load()); }
  function setNickname(name) {
    var r = loadSeeded();
    r.nickname = String(name || "").slice(0, 12);
    return save(r);
  }
  // 한 판 결과를 반영한다. 기존 최고보다 점수가 높을 때만 교체한다.
  function commitRun(run) {
    var r = loadSeeded();
    var entry = cleanEntry({
      level: run.level, kills: run.kills, timeSec: run.timeSec,
      bossKills: run.bossKills, dungeon: run.dungeon, job: run.job,
      character: run.character, updatedAt: new Date().toISOString()
    });
    if (entry && (!r.best || r.best.legacy || entry.score > r.best.score)) {
      r.best = entry;
      save(r);
      return { ranking: r, isNewBest: true };
    }
    return { ranking: r, isNewBest: false };
  }
  return { load: loadSeeded, setNickname: setNickname,
           commitRun: commitRun, KEY: KEY };
})();
function commitRunRecords() {
  if (!recordsBefore || recordsCommitted) return lastRecordResult;
  recordsCommitted = true;
  var run = { level: level, kills: kills, timeSec: Math.floor(elapsed),
              bossKills: runBossKills, character: currentChar,
              dungeon: dungeonDef().name, job: jobDef().name };
  lastRecordResult = Records.commitRun(run, recordsBefore);
  Ranking.commitRun(run); // 랭킹 최고 한 판도 같은 시점에 확정한다
  return lastRecordResult;
}
function renderStartRecords() {
  var el = document.getElementById("startRecords");
  if (!el) return;
  var r = Records.load();
  if (!r.bestLevel && !r.bestKills && !r.clears) {
    el.innerHTML = '<span class="records-title">최고기록</span><span>아직 기록이 없어 · 첫 도전!</span>';
    return;
  }
  el.innerHTML = '<span class="records-title">최고기록</span>'
    + '<span>최고 <b>Lv.' + r.bestLevel + '</b></span>'
    + '<span>처치 <b>' + r.bestKills + '</b></span>'
    + '<span>생존 <b>' + fmtTime(r.bestTimeSec) + '</b></span>'
    + '<span>클리어 <b>' + r.clears + '회</b></span>';
}
function renderResultRecords(result, cleared) {
  if (!result) return;
  var r = result.records, flags = result.newRecords;
  document.getElementById("recBestLevel").textContent = "Lv." + r.bestLevel;
  document.getElementById("recBestKills").textContent = String(r.bestKills);
  document.getElementById("recBestTime").textContent = fmtTime(r.bestTimeSec);
  document.getElementById("recClears").textContent = r.clears + "회";
  document.getElementById("recBestLevelNew").classList.toggle("show", !!flags.level);
  document.getElementById("recBestKillsNew").classList.toggle("show", !!flags.kills);
  document.getElementById("recBestTimeNew").classList.toggle("show", !!flags.time);
  document.getElementById("recClearsNew").classList.toggle("show", !!cleared);
  var anyNew = flags.level || flags.kills || flags.time;
  var banner = document.getElementById("newRecordBanner");
  var firstEver = recordsBefore && !recordsBefore.bestLevel && !recordsBefore.bestKills;
  banner.textContent = firstEver ? "첫 기록!" : "신기록!";
  banner.classList.toggle("show", !!anyNew);
}
function resetMods() {
  mods = {
    dmgMul: 1, skillMul: { job: 1, kick: 1, star: 1, lime: 1, spin: 1, ult: 1 },
    speedMul: 1, maxHpBonus: 0, magnetBonus: 0, cdMul: 1,
    critChance: 0, expMul: 1, coinMul: 1, invulnBonus: 0, shield: 0,
    // 직업 기본 공격 강화 (전용 카드로 쌓인다)
    job: { dmgMul: 1, cdMul: 1, sizeMul: 1, knockMul: 1, extra: 0,
           rangeMul: 1, barrageExtra: 0 } // rangeMul·barrageExtra는 궁수 전용
  };
}
resetMods();
// 전사 휘두르기 범위 상한: '왕슬리퍼 더 크게' 카드가 겹칠수록 범위만
// 무한히 커지면(Lv.30쯤 1.2배씩 쌓여 화면 폭을 넘는다) 피해 범위가
// 화면을 다 덮어 버린다. 범위는 1.7배(기본 132 -> 약 224)에서 멈추고,
// 그 뒤 카드는 피해 +10%만 쌓인다. 손에 든 왕슬리퍼도 범위만큼 같이
// 커진다(drawWarriorSlipper).
var WARRIOR_SIZE_CAP = 1.7;
function warriorSizeMul() {
  return Math.min(mods.job.sizeMul, WARRIOR_SIZE_CAP);
}
// 마법사 별비 범위 상한: 별비는 범위 안 젤리를 전부 때리는 광역이라
// '별비 범위 확대'가 겹칠수록(+24%씩 복리) 몇 장만으로 화면을 다 덮는다.
// 한 장당 +16%로 줄이고 범위는 1.7배(기본 반경 122 -> 약 207)에서
// 멈춘다. 상한 뒤 카드는 범위 대신 기본 공격 피해 +12%가 쌓인다.
var MAGE_SIZE_CAP = 1.7;
// 궁수 화살 거리 상한: 처음부터 화면 끝까지 날아가면 거리 감각이
// 없어서 기본 사거리를 340으로 줄이고, '화살 더 멀리' 카드(+16%)로
// 길어지게 했다. 1.7배(기본 578 / 스킬 646, 예전 시작 거리 수준)에서
// 멈추고, 상한 뒤 카드는 기본 공격 피해 +25%로 전환된다.
var ARCHER_RANGE_CAP = 1.7;
function archerRangeMul() {
  return Math.min(mods.job.rangeMul || 1, ARCHER_RANGE_CAP);
}
// 궁수 빛화살 난사 발수: 3발로 시작해 '빛화살 난사 강화' 카드마다
// +1발, 최대 7발(예전 시작 발수)에서 멈춘다. 상한 뒤 카드는 피해만 오른다.
var ARCHER_BARRAGE_BASE = 3;
var ARCHER_BARRAGE_CAP = 7;
function barrageCount() {
  return Math.min(ARCHER_BARRAGE_CAP,
                  ARCHER_BARRAGE_BASE + (mods.job.barrageExtra || 0));
}
// 화살이 날아가는 최대 거리(px): 영웅 중심에서 사거리만큼만 가고
// 그 지점에서 사라진다. 생성 오프셋(34~36*SF)도 이 거리 안에 포함해
// 투사체별 이동 거리(traveled) 누적으로 재므로, 사거리 끝을 넘지
// 않는다. '화살 더 멀리' 카드로 archerRangeMul()이 오르면 소멸
// 지점도 같은 비율로 함께 멀어진다.
function archerArrowRange(range) {
  return range * archerRangeMul() * SF;
}
function heroMaxHp() {
  // 상점 영구 강화(체력)도 최대 체력에 포함된다
  return HERO_MAX_HP + jobBalance().hpBonus + mods.maxHpBonus + permHpBonus();
}
function magnetRadius() {
  // 무한 구간에서는 자석이 조금 넓어져 원거리 직업도 구슬을 덜 놓친다.
  // 상점 영구 강화(자석 범위)도 포함된다.
  return BALANCE.magnetRadius + mods.magnetBonus + permMagnetBonus() + (endless ? 40 : 0);
}
function skillDef(kind) {
  var def = kind === "job" ? jobBalance().skill : SKILLS[kind];
  // 땅찍기·필살기 동작: 네 직업 모두 직업 포즈 시트(pose 함수가 그림을
  // 교체한다). 프레임 이름은 포즈 이미지가 없을 때의 대체 동작이다.
  // 피해·쿨타임·지속시간은 SKILLS 원본 그대로다.
  if ((kind === "spin" || kind === "ult") && currentJob !== "mage") {
    var copy = {};
    Object.keys(def).forEach(function (k) { copy[k] = def[k]; });
    copy.frames = currentJob === "bomber" ? "cast" : "attack";
    return copy;
  }
  // 별 마법(3번) 대체 스킬도 마법사가 아니면 공격 동작으로 시전한다.
  // 전사 회전 베기는 발동 뒤 0.9초 동안 캐릭터와 왕슬리퍼가 함께
  // 도는 연출이라 동작 시간만 그만큼 늘린다. 피해·쿨타임·범위와
  // 세 번 베는 타이밍은 기존과 같다.
  if (kind === "star" && currentJob !== "mage") {
    var copy2 = {};
    Object.keys(def).forEach(function (k) { copy2[k] = def[k]; });
    copy2.frames = "attack";
    if (currentJob === "warrior") copy2.dur = copy2.fireAt + 0.9;
    return copy2;
  }
  return def;
}
function effectiveCooldown(kind) { return skillDef(kind).cooldown * mods.cdMul; }
var cooldowns = { job: 0, kick: 0, star: 0, lime: 0, spin: 0, ult: 0 };
var transformed = false;   // Lv.5 reached: ult unlocked + damage up (quiet, no show)
var transformT = 99;       // seconds since the ult transform moment (burst anim)
var ultWingT = 99;         // seconds since wings unfolded (ult cast only)
var ULT_WING_DUR = 1.5;    // ult wings stay out this long, then fold away
var TRANSFORM_WING_DUR = 2.2; // ult transform wings linger with the banner
var wingDur = ULT_WING_DUR;   // duration of the current wing unfold
var auraSparkT = 0;        // rising-sparkle spawn timer
var screenFlash = 0;       // soft white/gold flash (ult)
var ultTint = 0;           // coloured ult wash (silver purple / boy dark blue)
var ultTintRgb = "139,92,246", ultTintDecay = 1;
var ultHits = [];          // scheduled spin/ult impacts [{m, t, kind, fromX, fromY}]
var scheduledFx = [];      // timed impact moments [{t, fn}] (폭발·착탄 연출)
var keys = {};
var joy = { active: false, id: null, x: 0, y: 0 };

function rand(min, max) { return min + Math.random() * (max - min); }
function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
function heroCenterY() { return hero.y - 40 * SF; }
function monCenterY(m) {
  return m.y - monDef(m).centerOff * SF * bossCapScale(m) -
    (m.isBoss ? (m.airH || 0) : 0);
}
function targetBonus(m) {
  if (m.isBoss) return 47 * SF * bossCapScale(m);
  if (m.type === "tank" || m.type === "ugg") return 14 * SF;
  if (m.type === "fast") return -4 * SF;
  return 0;
}
