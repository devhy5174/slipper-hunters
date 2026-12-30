// ============================================================
// src/game/levelup.js
// 레벨업 카드 데이터(UPGRADES)와 3택 추첨·적용·추천 뱃지 판정, 경험치 획득, 30초 이벤트.
// 새 카드는 UPGRADES 배열에 항목을 추가하고 applyUpgrade에 효과를 연결한다.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// 궁수 '화살 더 멀리'·마법사 별비 범위 카드의 상한(1.7배) 판정도 여기 있다.
// ============================================================

var UPGRADES = [
  { id: "jobUp", name: "직업 스킬 강화", icon: "✜", color: "#ffd23e", desc: "직업 스킬 피해 +25%", weight: 10 },
  { id: "kickUp", name: "슬리퍼 강화", icon: "➤", color: "#b9e62e", desc: "발차기 슬리퍼 피해 +25%", weight: 10 },
  { id: "starUp", name: "별 마법 강화", icon: "★", color: "#ffe98a", desc: "별 마법 피해 +25%", weight: 10 },
  { id: "limeUp", name: "빛 마법 강화", icon: "◆", color: "#dcf78a", desc: "빛 마법 피해 +25%", weight: 10 },
  { id: "spinUp", name: "회전 땅찍기 강화", icon: "◎", color: "#c4a6ff", desc: "회전 땅찍기 피해 +30%", weight: 8 },
  { id: "ultUp", name: "필살기 강화", icon: "✦", color: "#ffd9ec", desc: "필살기 피해 +30%", weight: 7, needsTransform: true },
  { id: "atkUp", name: "공격력 UP", icon: "▲", color: "#ffb3d9", desc: "모든 공격 피해 +12%", weight: 10 },
  { id: "speedUp", name: "이동속도 UP", icon: "»", color: "#a5d8ff", desc: "이동속도 +10%", weight: 8 },
  { id: "maxHpUp", name: "최대 체력 UP", icon: "♥", color: "#ff8fab", desc: "하트 +1개, 그만큼 회복", weight: 7 },
  { id: "magnetUp", name: "자석 범위 UP", icon: "◉", color: "#5eead4", desc: "구슬·코인 자석 범위 +45", weight: 8 },
  { id: "cdUp", name: "쿨타임 감소", icon: "◐", color: "#e6dcff", desc: "스킬 쿨타임 -8%", weight: 8 },
  { id: "critUp", name: "치명타", icon: "✸", color: "#ffd23e", desc: "치명타 확률 +10% (피해 1.8배)", weight: 8 },
  { id: "expUp", name: "경험치 UP", icon: "↗", color: "#b9e62e", desc: "경험치 획득 +15%", weight: 7 },
  { id: "coinUp", name: "코인 UP", icon: "●", color: "#ffd23e", desc: "코인 획득 +25%", weight: 6 },
  { id: "shieldUp", name: "보호막", icon: "⬢", color: "#a5d8ff", desc: "다음 피해 1회를 막아줘", weight: 6 },
  { id: "toughUp", name: "튼튼함", icon: "⬣", color: "#cfc8e8", desc: "맞은 뒤 무적 시간 +0.4초", weight: 6 },
  { id: "healNow", name: "하트 회복", icon: "✚", color: "#ff8fab", desc: "지금 하트 2개 회복", weight: 7, instant: true },
  { id: "bombNow", name: "젤리 폭탄", icon: "✺", color: "#ffab5e", desc: "지금 화면 전체 젤리에게 피해", weight: 5, instant: true },
  { id: "magnetNow", name: "자석 폭발", icon: "✧", color: "#5eead4", desc: "지금 모든 구슬·코인을 끌어와", weight: 5, instant: true },
  // 전사 전용
  { id: "kingBigger", job: "warrior", name: "왕슬리퍼 더 크게", icon: "♛", color: "#b9e62e", desc: "휘두르기 범위 +20%, 피해 +10%", weight: 14 },
  { id: "kingFaster", job: "warrior", name: "연속 휘두르기", icon: "↻", color: "#dcf78a", desc: "기본 공격 쿨타임 -16%", weight: 13 },
  { id: "kingShock", job: "warrior", name: "왕슬리퍼 충격파", icon: "✺", color: "#ffd23e", desc: "기본 공격 피해 +18%, 넉백 +60%", weight: 13 },
  // 궁수 전용
  { id: "arrowSplit", job: "archer", name: "화살 두 갈래", icon: "➶", color: "#2ee6a8", desc: "슬리퍼 화살 +1갈래", weight: 14 },
  { id: "arrowPierce", job: "archer", name: "화살 더 멀리", icon: "➤", color: "#a7f3d0", desc: "화살 거리 +16%, 피해 +10% (최대 1.7배)", weight: 13 },
  { id: "arrowWind", job: "archer", name: "바람 걸음", icon: "»", color: "#5eead4", desc: "기본 공격 쿨타임 -14%, 이동 +6%", weight: 13 },
  // 마법사 전용
  { id: "starWider", job: "mage", name: "별비 범위 확대", icon: "★", color: "#c9a7ff", desc: "별비 범위 +16% (최대 1.7배)", weight: 14 },
  { id: "starTwin", job: "mage", name: "쌍별 낙하", icon: "✦", color: "#e6dcff", desc: "별비가 한 곳 더 떨어져 (피해 75%)", weight: 13 },
  { id: "starFaster", job: "mage", name: "별빛 가속", icon: "◐", color: "#a78bfa", desc: "기본 공격 쿨타임 -18%", weight: 13 },
  // 폭탄술사 전용
  { id: "bombChain", job: "bomber", name: "폭탄 연쇄 폭발", icon: "✸", color: "#ffab5e", desc: "폭발이 옆 젤리에게 한 번 더 펑! (피해 70%)", weight: 14 },
  { id: "bombBigger", job: "bomber", name: "폭탄 더 크게", icon: "●", color: "#ffc98a", desc: "폭발 범위 +22%, 피해 +10%", weight: 13 },
  { id: "bombFaster", job: "bomber", name: "빠른 투척", icon: "↻", color: "#ff9ec7", desc: "기본 공격 쿨타임 -16%", weight: 13 }
];
function upgradeDef(id) {
  for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) return UPGRADES[i];
  return null;
}
// 직업 스킬 강화 카드는 고른 직업의 스킬 이름·아이콘·색으로 보여준다
function upgradeDisplay(def) {
  if (!def) return def;
  var jd = jobDef();
  if (def.id === "jobUp") {
    return { id: def.id, name: jd.cardName, icon: jd.cardIcon, color: jd.cardColor,
             desc: jd.skillName + " 피해 +25%", weight: def.weight };
  }
  if (def.id === "starUp") {
    // 궁수는 이 카드가 난사 발수도 늘린다 (최대 7발, 그 뒤엔 피해만)
    var starDesc = currentJob !== "archer" ? jd.starName + " 피해 +25%"
      : barrageCount() >= ARCHER_BARRAGE_CAP
        ? "빛화살 난사 최대 " + ARCHER_BARRAGE_CAP + "발! 피해 +25%"
        : "빛화살 난사 +1발, 피해 +25% (최대 " + ARCHER_BARRAGE_CAP + "발)";
    return { id: def.id, name: jd.starName + " 강화", icon: jd.starIcon,
             color: jd.cardColor, desc: starDesc, weight: def.weight };
  }
  if (def.id === "spinUp") {
    return { id: def.id, name: jd.spinName + " 강화", icon: jd.spinIcon,
             color: jd.cardColor, desc: jd.spinName + " 피해 +30%", weight: def.weight };
  }
  if (def.id === "kingBigger" && mods.job.sizeMul >= WARRIOR_SIZE_CAP) {
    // 범위가 상한에 닿은 뒤에는 피해만 오른다고 카드에 그대로 적는다
    return { id: def.id, name: def.name, icon: def.icon, color: def.color,
             desc: "휘두르기 범위 최대! 피해 +10%", weight: def.weight,
             job: def.job };
  }
  if (def.id === "arrowPierce" && archerRangeMul() >= ARCHER_RANGE_CAP) {
    // 거리가 상한에 닿은 뒤에는 피해로 전환된다고 카드에 그대로 적는다
    return { id: def.id, name: def.name, icon: def.icon, color: def.color,
             desc: "화살 거리 최대! 피해 +25%", weight: def.weight,
             job: def.job };
  }
  if (def.id === "starWider" && mods.job.sizeMul >= MAGE_SIZE_CAP) {
    return { id: def.id, name: def.name, icon: def.icon, color: def.color,
             desc: "별비 범위 최대! 피해 +12%", weight: def.weight,
             job: def.job };
  }
  if (def.id === "ultUp") {
    return { id: def.id,
             name: currentJob === "mage" ? "필살기 강화" : jd.ultName + " 강화",
             icon: jd.ultIcon, color: jd.cardColor,
             desc: (currentJob === "mage" ? "필살기" : jd.ultName) + " 피해 +30%",
             weight: def.weight };
  }
  return def;
}
function rollChoices() {
  var pool = UPGRADES.filter(function (u) {
    if (u.job && u.job !== currentJob) return false; // 직업 전용은 고른 직업만
    if (u.needsTransform && !transformed) return false;
    if (u.id === "healNow" && hero.hp >= heroMaxHp()) return false;
    if (u.id === "magnetNow" && pickups.length < 3) return false;
    if (u.id === "bombNow" && aliveMonsters().length < 2) return false;
    return true;
  });
  var picks = [];
  while (picks.length < 3 && pool.length) {
    var totalW = 0;
    pool.forEach(function (u) {
      var w = u.weight;
      if (u.id === "healNow" && hero.hp <= TOUCH_DAMAGE * 2) w *= 2.4; // 아플 땐 회복이 자주
      totalW += w;
    });
    var roll = Math.random() * totalW;
    var idx = 0;
    for (var i = 0; i < pool.length; i++) {
      var w2 = pool[i].weight;
      if (pool[i].id === "healNow" && hero.hp <= TOUCH_DAMAGE * 2) w2 *= 2.4;
      roll -= w2;
      if (roll <= 0) { idx = i; break; }
    }
    picks.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return picks;
}
function applyUpgrade(id) {
  upgrades[id] = (upgrades[id] || 0) + 1;
  if (id === "jobUp") mods.skillMul.job *= 1.25;
  else if (id === "kickUp") mods.skillMul.kick *= 1.25;
  else if (id === "starUp") {
    mods.skillMul.star *= 1.25;
    // 궁수 빛화살 난사는 이 카드로 발수가 는다 (3발 시작, 최대 7발)
    if (currentJob === "archer") {
      mods.job.barrageExtra = Math.min(
        ARCHER_BARRAGE_CAP - ARCHER_BARRAGE_BASE,
        (mods.job.barrageExtra || 0) + 1);
    }
  }
  else if (id === "limeUp") mods.skillMul.lime *= 1.25;
  else if (id === "spinUp") mods.skillMul.spin *= 1.3;
  else if (id === "ultUp") mods.skillMul.ult *= 1.3;
  else if (id === "atkUp") mods.dmgMul *= 1.12;
  else if (id === "speedUp") mods.speedMul *= 1.1;
  else if (id === "maxHpUp") {
    mods.maxHpBonus += TOUCH_DAMAGE;
    hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE);
    renderHeartSlots(Math.round(heroMaxHp() / TOUCH_DAMAGE));
  }
  else if (id === "magnetUp") mods.magnetBonus += 45;
  else if (id === "cdUp") mods.cdMul = Math.max(0.45, mods.cdMul * 0.92);
  else if (id === "critUp") mods.critChance = Math.min(0.6, mods.critChance + 0.1);
  else if (id === "expUp") mods.expMul *= 1.15;
  else if (id === "coinUp") mods.coinMul *= 1.25;
  else if (id === "shieldUp") mods.shield += 1;
  else if (id === "toughUp") mods.invulnBonus += 0.4;
  else if (id === "healNow") {
    hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE * 2);
    addFloater("+2 ♥", hero.x, hero.y - 110 * SF, 30, "#ff8fab");
  }
  else if (id === "magnetNow") {
    pickups.forEach(function (pk) {
      var dx = hero.x - pk.x, dy = heroCenterY() - pk.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      pk.vx = dx / d * 540; pk.vy = dy / d * 540;
    });
    ringFx(hero.x, hero.y - 6, pal().lightRing);
  }
  else if (id === "kingBigger") {
    // 범위는 상한(WARRIOR_SIZE_CAP)에서 멈추고 피해만 계속 쌓인다
    mods.job.sizeMul = Math.min(WARRIOR_SIZE_CAP, mods.job.sizeMul * 1.2);
    mods.job.dmgMul *= 1.1;
  }
  else if (id === "kingFaster") mods.job.cdMul *= 0.84;
  else if (id === "kingShock") { mods.job.dmgMul *= 1.18; mods.job.knockMul *= 1.6; }
  else if (id === "arrowSplit") mods.job.extra += 1;
  else if (id === "arrowPierce") {
    // 거리는 상한(ARCHER_RANGE_CAP)에서 멈추고, 그 뒤엔 피해 +25%로 전환
    if (archerRangeMul() >= ARCHER_RANGE_CAP) mods.job.dmgMul *= 1.25;
    else {
      mods.job.rangeMul = Math.min(ARCHER_RANGE_CAP,
                                   (mods.job.rangeMul || 1) * 1.16);
      mods.job.dmgMul *= 1.1;
    }
  }
  else if (id === "arrowWind") { mods.job.cdMul *= 0.86; mods.speedMul *= 1.06; }
  else if (id === "starWider") {
    // 범위는 상한(MAGE_SIZE_CAP)에서 멈추고, 그 뒤엔 피해만 쌓인다
    if (mods.job.sizeMul >= MAGE_SIZE_CAP) mods.job.dmgMul *= 1.12;
    else mods.job.sizeMul = Math.min(MAGE_SIZE_CAP, mods.job.sizeMul * 1.16);
  }
  else if (id === "starTwin") mods.job.extra += 1;
  else if (id === "starFaster") mods.job.cdMul *= 0.82;
  else if (id === "bombChain") mods.job.extra += 1;
  else if (id === "bombBigger") { mods.job.sizeMul *= 1.22; mods.job.dmgMul *= 1.1; }
  else if (id === "bombFaster") mods.job.cdMul *= 0.84;
  // bombNow는 게임 재개 직후 chooseUpgrade에서 터뜨린다
}
// 추천 뱃지: 3장 중 지금 상황에서 가장 좋은 1장만 고른다.
// 규칙은 단순하게 — 체력이 낮으면(하트 2개 이하) 회복 계열 먼저,
// 그다음 직업 전용 카드, 그다음 공격·직업 강화 계열 순이다.
function recommendScore(id) {
  var def = upgradeDef(id);
  if (!def) return -1;
  var hearts = hero.hp / TOUCH_DAMAGE;
  var hpRatio = hero.hp / Math.max(1, heroMaxHp());
  if (hearts <= 2 || hpRatio <= 0.35) {
    if (id === "healNow") return 100;
    if (id === "maxHpUp") return 96;
    if (id === "shieldUp") return 92;
  }
  if (def.job) {
    var s = 80 + (def.weight || 0);
    // 갈래·추가 타격이 늘어나는 전용 카드는 체감이 커서 한 단계 위로
    if (id === "arrowSplit" || id === "starTwin" || id === "bombChain") s += 4;
    // 휘두르기 범위가 상한에 닿은 뒤에는 피해만 오르니 순위를 낮춘다
    if (id === "kingBigger" && mods.job.sizeMul >= WARRIOR_SIZE_CAP) s -= 6;
    if (id === "starWider" && mods.job.sizeMul >= MAGE_SIZE_CAP) s -= 6;
    // 화살 거리가 상한에 닿은 뒤에는 피해만 오르니 순위를 낮춘다
    if (id === "arrowPierce" && archerRangeMul() >= ARCHER_RANGE_CAP) s -= 6;
    return s;
  }
  // 궁수 난사 발수가 늘어나는 동안은 전용 카드 바로 아래로 추천한다
  if (id === "starUp" && currentJob === "archer" &&
      barrageCount() < ARCHER_BARRAGE_CAP) return 90;
  switch (id) {
    case "jobUp": return 78;
    case "atkUp": return 76;
    case "ultUp": return 74;
    case "bombNow": return (bossAlive() || aliveMonsters().length >= 10) ? 72 : 52;
    case "healNow": return hearts <= 3 ? 72 : 40;
    case "critUp": return 70;
    case "cdUp": return 68;
    case "kickUp": case "starUp": case "limeUp": return 66;
    case "spinUp": return 64;
    case "maxHpUp": return 60;
    case "magnetNow": return pickups.length >= 12 ? 58 : 44;
    case "shieldUp": return 56;
    case "speedUp": return 54;
    case "expUp": return 50;
    case "magnetUp": return 46;
    case "toughUp": return 42;
    case "coinUp": return 38;
    default: return 30;
  }
}
function recommendedChoice(choices) {
  var best = -1, bestScore = -Infinity;
  choices.forEach(function (id, i) {
    var s = recommendScore(id);
    if (s > bestScore) { bestScore = s; best = i; }
  });
  return best;
}
function openLevelChoice() {
  state = "levelup";
  currentChoices = rollChoices();
  var recommended = recommendedChoice(currentChoices);
  levelUpLevelEl.textContent = "Lv." + level;
  levelHintEl.textContent = pendingChoices > 1
    ? "선택이 " + pendingChoices + "번 쌓였어. 하나씩 골라봐!"
    : "같은 카드를 또 고르면 계속 쌓여.";
  upgradeCardsEl.innerHTML = "";
  currentChoices.forEach(function (id, i) {
    var def = upgradeDisplay(upgradeDef(id));
    var owned = upgrades[id] || 0;
    var btn = document.createElement("button");
    btn.type = "button";
    var isRecommended = i === recommended;
    btn.className = "upgrade-card" + (def.job ? " job-card-up" : "") + (isRecommended ? " recommended" : "");
    if (def.job) btn.style.setProperty("--job", JOB_DEFS[def.job].color);
    btn.setAttribute("data-upgrade", id);
    btn.setAttribute("aria-label", (isRecommended ? "추천, " : "") + (def.job ? JOB_DEFS[def.job].name + " 전용, " : "") + def.name + ", " + def.desc + (owned ? ", 보유 " + owned + "개" : ", 새 카드"));
    btn.innerHTML =
      (def.job ? '<span class="upgrade-job">' + JOB_DEFS[def.job].name + ' 전용</span>' : "") +
      (isRecommended ? '<span class="upgrade-recommend">★ 추천</span>' : "") +
      '<span class="upgrade-icon" style="background:' + def.color + '" aria-hidden="true">' + def.icon + "</span>" +
      '<span class="upgrade-name">' + def.name + "</span>" +
      '<span class="upgrade-desc">' + def.desc + "</span>" +
      '<span class="upgrade-owned' + (owned ? "" : " new") + '">' +
        (owned ? "보유 ×" + owned + " → ×" + (owned + 1) : "NEW") + "</span>";
    btn.addEventListener("click", function () { chooseUpgrade(i); });
    upgradeCardsEl.appendChild(btn);
  });
  levelOverlay.classList.remove("hidden");
  playSfx("levelUp");
  levelUpFx(hero.x, heroCenterY());
  updateHud(true);
}
function chooseUpgrade(index) {
  if (state !== "levelup" || !currentChoices[index]) return;
  var id = currentChoices[index];
  applyUpgrade(id);
  playSfx("upgradePick");
  pendingChoices = Math.max(0, pendingChoices - 1);
  currentChoices = [];
  if (pendingChoices > 0) {
    openLevelChoice(); // 쌓인 선택이 있으면 다음 카드로
    return;
  }
  levelOverlay.classList.add("hidden");
  state = "playing";
  startBgm();
  if (id === "bombNow") jellyBomb();
  checkTransform(0); // Lv.5면 조용히 해금만, 표시는 다른 레벨과 똑같이
  addFloater("Lv." + level + "!", hero.x, hero.y - 122 * SF, 34, pal().light,
             upgradeDisplay(upgradeDef(id)).name);
  hero.invuln = Math.max(hero.invuln, 0.6); // 재개 직후 억울한 피격 방지
  updateHud(true);
  updateSkillButtons(true);
}
function gainExp(amount) {
  if (state !== "playing" && state !== "levelup") return;
  exp += amount;
  var leveled = false;
  while (exp >= expNeed(level)) {
    exp -= expNeed(level);
    level += 1;
    pendingChoices += 1;
    leveled = true;
  }
  if (leveled && state === "playing" && !runEnded) openLevelChoice();
  updateHud(true);
}

// ---------- 30초 이벤트 ----------
function fireEvent(ev) {
  playSfx("eventWarn");
  // 신발장에서는 이벤트도 슬리퍼 몬스터만 (기본 젤리 없음)
  var shoe = currentDungeon === "shoe";
  if (shoe && ev.kind === "rush") showBanner("쪼리 러시!", "쪼리 몬스터가 한쪽에서 몰려와!", false);
  else if (shoe && (ev.kind === "ring" || ev.kind === "ringRush"))
    showBanner(ev.title, "슬리퍼들이 빙 둘러쌌어. 한쪽을 뚫어!", false);
  else showBanner(ev.title, ev.sub, false);
  // 무한 구간에서는 이벤트 인원이 분마다 조금씩 늘어난다 (최대 +6)
  var eventBonus = endless
    ? Math.min(6, Math.floor(Math.max(0, elapsed - BALANCE.stageDuration) / 120)) : 0;
  if (ev.kind === "rush") {
    // 한쪽 변에서 빠른 젤리 줄이 몰려온다
    var side = Math.floor(Math.random() * 4);
    var rushN = BALANCE.rushCount + eventBonus;
    for (var i = 0; i < rushN; i++) {
      var t = (i + 0.5) / rushN;
      var x, y;
      if (side === 0) { x = 50 + t * (W - 100); y = 128; }
      else if (side === 1) { x = 50 + t * (W - 100); y = H - 48; }
      else if (side === 2) { x = 46; y = 150 + t * (H - 230); }
      else { x = W - 46; y = 150 + t * (H - 230); }
      var rm = createMonster(shoe ? (i % 3 === 2 ? "slipper" : "flip")
                                  : (i % 3 === 2 ? "normal" : "fast"), x, y);
      rm.pauseT = 0.5; // 등장 직후 짧은 유예
    }
  } else if (ev.kind === "ring" || ev.kind === "ringRush") {
    // 이미 아레나가 붐비면 링 인원을 줄여 이벤트가 겹쳐 죽지 않게 한다
    var baseCount = (ev.kind === "ring" ? BALANCE.ringCount : BALANCE.ringRushCount) + eventBonus;
    var count = Math.max(6, baseCount - Math.floor(aliveMonsters().length / 2));
    var radius = Math.min(W, H) * 0.42;
    for (var k = 0; k < count; k++) {
      var a = (k / count) * Math.PI * 2 + rand(-0.08, 0.08);
      var rx = Math.max(44, Math.min(W - 44, hero.x + Math.cos(a) * radius));
      var ry = Math.max(128, Math.min(H - 44, hero.y + Math.sin(a) * radius * 0.82));
      var type = shoe
        ? (ev.kind === "ringRush" && k % 4 === 3 ? "ugg" : k % 3 === 2 ? "flip" : "slipper")
        : (ev.kind === "ringRush" && k % 4 === 3 ? "tank"
           : k % 3 === 2 ? "fast" : "normal");
      var gm = createMonster(type, rx, ry);
      gm.pauseT = 0.7; // 링이 닫히기 전 빠져나갈 유예
    }
  } else if (ev.kind === "drop") {
    // 하트 · 코인 주머니 · 폭탄이 아레나에 떨어진다
    dropPickup("heart", W * rand(0.25, 0.75), H * rand(0.32, 0.55), 1);
    dropPickup("coin", W * rand(0.2, 0.8), H * rand(0.35, 0.6), 10);
    dropPickup("bomb", W * rand(0.25, 0.75), H * rand(0.4, 0.65), 1);
    ringFx(W / 2, H * 0.45, "rgba(255,210,62,.95)");
  }
}

// ---------- combat ----------
