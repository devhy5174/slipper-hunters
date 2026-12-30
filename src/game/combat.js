// ============================================================
// src/game/combat.js
// 전투: 피해·처치, 스킬 시전(직업 스킬/발차기/별 마법/땅찍기/필살기),
// 직업 기본 공격과 투사체·폭발 처리.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

function damageMonster(m, kind, fromX, fromY, dmgScale) {
  if (m.dead || m.dying > 0) return;
  var skill = kind === "bomb"
    ? { dmgMin: BALANCE.bombDamage, dmgMax: BALANCE.bombDamage, knock: 520 }
    : kind === "basic" ? jobBalance().basic
    : kind === "job" ? jobBalance().skill
    : SKILLS[kind];
  var crit = kind !== "bomb" && Math.random() < mods.critChance;
  var dmg = Math.round(rand(skill.dmgMin, skill.dmgMax) *
                       (1 + (level - 1) * BALANCE.levelDamageStep) *
                       (transformed ? TRANSFORM_DMG_MUL : 1) *
                       mods.dmgMul * permDmgMul() * (mods.skillMul[kind] || 1) *
                       (kind === "basic" ? mods.job.dmgMul : 1) *
                       (dmgScale || 1) *
                       (crit ? 1.8 : 1));
  m.hp -= dmg;
  m.hitT = 0.42;
  var def = monDef(m);
  if (m.isBoss) m.stun = Math.max(m.stun, 0.1);
  else m.stun = Math.max(m.stun, (kind === "spin" ? 0.65 : kind === "kick" ? 0.5 : 0.34) * def.stunMul);
  // hitting a spitter mid-puff interrupts the spit (before the blob leaves)
  if (m.type === "spit" && m.spitT > 0 && !m.spitFired) {
    m.spitT = 0;
    m.spitCd = Math.max(m.spitCd, 1.3);
  }
  // same for the queen mid-puff: the spread is cancelled, briefly delayed
  if (m.bossKind === "queen" && m.mode === "throw" && !m.throwFired) {
    m.mode = "chase";
    m.modeT = 0;
    m.throwCd = Math.max(m.throwCd, 1.6);
  }
  var dx = m.x - fromX, dy = monCenterY(m) - fromY;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  var knockScale = def.knockMul; // boss and tank barely budge, fast jelly flies
  var knockPow = skill.knock * (kind === "basic" ? mods.job.knockMul : 1);
  m.kx += (dx / len) * knockPow * knockScale;
  m.ky += (dy / len) * knockPow * 0.7 * knockScale;
  if (m.isBoss) updateBossBar();
  m.face = hero.x >= m.x ? 1 : -1;
  hitFx(kind, m.x, monCenterY(m));
  // 기본 공격 소리는 직업별 발동/폭발 소리가 대신한다 (겹쳐 시끄럽지 않게)
  if (m.hp > 0 && kind !== "bomb" && kind !== "basic") playSfx(kind === "spin" ? "spinHit" : kind + "Hit");
  addFloater(crit ? dmg + "!" : String(dmg), m.x + rand(-8, 8), monCenterY(m) - 34 * SF,
             crit ? 40 : 30, crit ? "#ffd23e" : skillColor(kind));
  if (!reduced) shake = Math.max(shake, kind === "ult" ? (currentJob === "mage" ? 7 : 9)
    : kind === "spin" ? (currentJob === "mage" ? 8 : 10)
    : kind === "kick" ? 5 : kind === "job" ? 4.5 : kind === "basic" ? 2.5 : 3);
  if (!reduced && currentJob !== "mage" && (kind === "spin" || kind === "ult") &&
      (m.isBoss || m.type === "tank" || m.type === "ugg") && hitStop <= 0) {
    hitStop = Math.max(hitStop, 0.04); // 큰 적을 때릴 때 묵직하게 멈칫
  }
  if (m.hp <= 0) killMonster(m);
}

function killMonster(m) {
  m.hp = 0;
  kills += 1;
  // 콤보: 처치가 이어질수록 팝 소리 피치가 오른다
  combo += 1;
  comboTimer = BALANCE.comboWindow;
  if (combo > maxCombo) maxCombo = combo;
  if (!reduced) {
    hitStop = Math.max(hitStop, m.isBoss ? BALANCE.hitStopBoss
      : (m.type === "tank" || m.type === "ugg") ? BALANCE.hitStopTank : BALANCE.hitStopKill);
  }
  if (canPlay()) {
    var pitch = 600 + Math.min(combo, 24) * 34;
    pop(pitch, pitch * 0.42, 0.11, 0.055, 0);
    if (combo > 0 && combo % 10 === 0) twinkle([1568, 2093, 2637], 0.02, 0.05, 0.05);
  }
  if (combo > 0 && combo % 10 === 0) {
    addFloater(combo + " COMBO!", W / 2, H * 0.2, 38, pal().light);
  }
  if (m.isBoss) {
    runBossKills += 1; // 랭킹 보스 보너스 (무한 구간 재처치도 센다)
    m.dying = monDef(m).deathSeq ? 1.7 : 1.35;
    m.dyingTotal = m.dying;
    m.mode = "dying";
    m.airH = 0;
    runCoins += BALANCE.bossCoinDrop * mods.coinMul;
    bankRunCoins(); // 보스 코인도 즉시 저장
    playSfx("bossDeath");
    spinBurstFx(m.x, monCenterY(m), bossBurstPalette(m)); // rich stardust, boss-coloured
    jellyBurst(m.x, monCenterY(m), monDef(m).burst);
    if (!reduced) shake = Math.max(shake, 8);
    // 보스 경험치 구슬 (재등장 보스일수록 크게)
    dropPickup("exp", m.x, monCenterY(m),
      Math.round(BALANCE.bossExp * bossScaleAt(elapsed, level)));
    nextBossAt = elapsed + BALANCE.endlessBossEvery;
    if (!endless) {
      // 첫 보스 처치 = 클리어. 끝나지 않고 무한 성장 구간으로 이어진다
      endless = true;
      endClear = true;
      if (!clearCounted) { clearCounted = true; Records.addClear(); }
      runCoins += BALANCE.clearCoinBonus;
      bankRunCoins(); // 클리어 보너스도 즉시 저장
      nextEndlessEventAt = elapsed + BALANCE.endlessEventEvery;
      hero.invuln = Math.max(hero.invuln, 1.0); // 축하 연출 동안 안전하게
      playSfx("stageClear", 0.25);
      showBanner(monDef(m).name + " 처치!",
        "클리어! 이제 무한 성장 · 보너스 +" + BALANCE.clearCoinBonus + " 코인");
      if (!reduced) {
        for (var bi = 0; bi < 3; bi++) {
          spinBurstFx(W * (0.28 + bi * 0.22), H * 0.34, pal());
        }
      }
    } else {
      showBanner(monDef(m).name + " 처치!", "다음 보스는 더 강해져서 와!");
    }
    updateBossBar();
    updateHud(true);
    syncMusic(); // 처치 순간 던전 곡으로 복귀
    return;
  }
  m.dying = monDef(m).deathSeq ? 1.2 : 0.95;
  m.dyingTotal = m.dying;
  var def = monDef(m);
  playSfx(def.deathSfx);
  // 경험치 구슬 + 코인/하트 드롭 (자석으로 끌어온다)
  var expGain = expValueAt(BALANCE.expByType[m.type] || 12, elapsed, level);
  dropPickup("exp", m.x, monCenterY(m), expGain);
  if (Math.random() < (BALANCE.coinChanceByType[m.type] || 0)) {
    dropPickup("coin", m.x, monCenterY(m), BALANCE.coinValueByType[m.type] || 1);
  }
  if (hero.hp < heroMaxHp() && Math.random() < (BALANCE.heartChanceByType[m.type] || 0)) {
    dropPickup("heart", m.x, monCenterY(m), 1);
  }
  addFloater(m.type === "gold" ? "황금 젤리 잡았다!" : "처치!",
             m.x, monCenterY(m) - 52 * SF, 30, def.floater,
             "+" + expGain + " EXP" + (m.type === "gold" ? " · 코인 +" + BALANCE.coinValueByType.gold : ""));
  if (m.type === "split") {
    // 분열: 작은 젤리 3마리가 튀어나온다 (더 쪼개지지는 않는다)
    for (var si = 0; si < 3; si++) {
      var sa = (si / 3) * Math.PI * 2 + rand(-0.4, 0.4);
      var mini = createMonster("splitMini",
        Math.max(44, Math.min(W - 44, m.x + Math.cos(sa) * 34 * SF)),
        Math.max(140, Math.min(H - 44, m.y + Math.sin(sa) * 24 * SF)));
      mini.pauseT = 0.35;
      mini.kx = Math.cos(sa) * 190; mini.ky = Math.sin(sa) * 130;
    }
    ringFx(m.x, monCenterY(m), def.ring);
  }
  updateHud(true);
}

function heroTakeDamage(fromMonster, fromProjectile) {
  if (hero.invuln > 0 || state !== "playing") return;
  if (hero.action && (hero.action.kind === "spin" || hero.action.kind === "ult")) return; // invulnerable while spinning / casting ult
  if (mods.shield > 0) {
    mods.shield -= 1;
    playSfx("heartPickup");
    hero.invuln = 1.2 + mods.invulnBonus;
    ringFx(hero.x, hero.y - 6, "rgba(165,216,255,.95)");
    addFloater("보호막!", hero.x, hero.y - 110 * SF, 28, "#a5d8ff");
    updateHud(true);
    return;
  }
  hero.hp -= TOUCH_DAMAGE;
  playSfx("heroHurt");
  hero.invuln = BALANCE.heroInvuln + mods.invulnBonus;
  hero.hitT = 0.45;
  hero.action = null;
  flashRed = 1;
  if (!reduced) shake = Math.max(shake, 7);
  addFloater("-1 ♥", hero.x, hero.y - 104 * SF, 26, "#ff4d6d");
  // shove the monster back so one touch costs exactly one heart.
  // The boss is too heavy to shove, so the hero bounces off it instead —
  // otherwise the boss would stand on the hero and chain-interrupt casts.
  if (fromProjectile) {
    // a jelly blob splats: the spitter stays put at its range
  } else if (fromMonster.isBoss) {
    fromMonster.touchCd = 2.2; // escape window before the next boss touch
    var bx = hero.x - fromMonster.x, by = hero.y - fromMonster.y;
    var bl = Math.sqrt(bx * bx + by * by);
    if (bl < 8) { bx = hero.face; by = 0.35; bl = Math.sqrt(bx * bx + by * by); }
    hero.x += (bx / bl) * 96 * SF;
    hero.y += (by / bl) * 96 * SF;
    clampToArena(hero);
  } else {
    var dx = fromMonster.x - hero.x, dy = fromMonster.y - hero.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var shove = monDef(fromMonster).knockMul;
    fromMonster.kx += (dx / len) * 330 * shove;
    fromMonster.ky += (dy / len) * 230 * shove;
    fromMonster.pauseT = (fromMonster.type === "tank" || fromMonster.type === "ugg") ? 0.55 : 0.9;
  }
  updateHud(true);
  if (hero.hp <= 0) endRun("hp");
}

function castSkill(kind) {
  if (state !== "playing" || hero.action || hero.hitT > 0) return;
  if (cooldowns[kind] > 0) return;
  if (kind === "ult") {
    if (!transformed) {
      playSfx("blip");
      addFloater("Lv." + TRANSFORM_LEVEL + " 되면 열려!", hero.x, hero.y - 118 * SF, 26, pal().star);
      return;
    }
    if (!aliveMonsters().length) {
      playSfx("blip");
      addFloater("몬스터가 없어!", hero.x, hero.y - 118 * SF, 26, pal().star);
      return;
    }
  }
  var skill = skillDef(kind);
  cooldowns[kind] = effectiveCooldown(kind);
  // 직업 스킬 목표: 사거리 안 가장 가까운 젤리 (궁수는 카드로 늘어난
  // 현재 화살 거리 기준이라, 거리 밖 젤리를 노려 화살이 못 닿지 않는다)
  var jobTargetRange = currentJob === "archer"
    ? skill.range * archerRangeMul() * SF + 48 : skill.range + 48;
  var target = (kind === "star" || kind === "lime") ? nearestMonster()
             : kind === "spin" ? (currentJob === "archer" ? nearestMonster() : null)
             : kind === "kick" ? nearestMonster(SKILLS.kick.range + 48)
             : nearestMonster(jobTargetRange);
  if (target) hero.face = target.x >= hero.x ? 1 : -1;
  // 폭탄술사 던지기 스킬은 준비 동작 동안 손에 슬리퍼가 돌아와 있어야
  // 던지는 순간 손에서 날아가는 모습이 된다.
  if (currentJob === "bomber" &&
      (kind === "job" || kind === "star" || kind === "spin" || kind === "ult")) {
    restoreBomberHand();
  }
  hero.action = { kind: kind, t: 0, fired: false, target: target, trailT: 0,
                  face: hero.face,
                  ang: target ? Math.atan2(monCenterY(target) - heroCenterY(), target.x - hero.x)
                              : (hero.face > 0 ? 0 : Math.PI) };
  playSfx(kind + "Cast");
  updateSkillButtons(true);
}

function fireSkill(kind, target) {
  var skill = skillDef(kind);
  if (kind === "kick") {
    // 발차기: at the extension frame a slipper spins off the foot toward
    // the nearest monster in front (single target, as the melee kick was),
    // then boomerangs back. A whiff still throws — and still comes back.
    var kx = hero.x + hero.face * 40 * SF;
    var ky = hero.y - 20 * SF;
    var slipTarget = null;
    var slipBestD = Infinity;
    aliveMonsters().forEach(function (m) {
      var dx = m.x - hero.x, dy = monCenterY(m) - heroCenterY();
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > skill.range * SF + 26 + targetBonus(m)) return;
      var dot = d === 0 ? 1 : (dx / d) * hero.face;
      if (dot < skill.arcDot) return;
      if (d < slipBestD) { slipBestD = d; slipTarget = m; }
    });
    var tx = slipTarget ? slipTarget.x : kx + hero.face * skill.range * SF;
    var ty = slipTarget ? monCenterY(slipTarget) : ky - 14 * SF;
    var adx = tx - kx, ady = ty - ky;
    var alen = Math.sqrt(adx * adx + ady * ady) || 1;
    slippers.push({
      x: kx, y: ky,
      vx: (adx / alen) * skill.projSpeed, vy: (ady / alen) * skill.projSpeed,
      speed: skill.projSpeed, target: slipTarget, phase: "out",
      life: 0, phaseT: 0, trailT: 0, face: hero.face,
      rot: hero.face > 0 ? -0.4 : 0.4,
      vr: (reduced ? 5 : 13.5) * hero.face,
      design: currentSlipper, color: currentSlipper
    });
    playSfx("slipperThrow");
  } else if (kind === "job") {
    fireJobSkill(target);
  } else if (kind === "star" && currentJob !== "mage") {
    // 별 마법 대체 직업 스킬 (마법사는 아래 기존 유도 별 그대로)
    fireStarJobSkill(target);
  } else if (kind === "spin") {
    // 땅찍기(5번): 직업마다 다르다. 피해·쿨타임은 SKILLS.spin 공통.
    // 전사 금빛 충격파 / 궁수 부채꼴 화살비 / 폭탄술사 대폭발 /
    // 마법사 회전 땅찍기. 네 직업 모두 포즈 시트로 시전한다.
    var radius = Math.min(320, Math.max(150, W * 0.42));
    var cy = heroCenterY();
    hero.invuln = Math.max(hero.invuln, 0.55); // cover the return stance + a grace beat
    if (currentJob === "mage") {
      playSfx("spinSlam");
      shockwaveFx(hero.x, hero.y - 4, radius, [pal().starRing, pal().lightRing]);
      spinBurstFx(hero.x, cy);
      var dustN = reduced ? 12 : 26;
      for (var di = 0; di < dustN; di++) {
        var da = (di / dustN) * Math.PI * 2 + rand(-0.15, 0.15);
        var dr = radius * rand(0.3, 0.95);
        addParticle({
          type: di % 2 === 0 ? "star" : "dot",
          x: hero.x + Math.cos(da) * dr, y: hero.y - 4 + Math.sin(da) * dr * 0.72,
          vx: Math.cos(da) * rand(60, 170), vy: rand(-130, -30),
          size: di % 2 === 0 ? rand(10, 17) : rand(3, 6),
          rot: rand(0, 6.28), vr: rand(-8, 8),
          life: -rand(0, 0.1), maxLife: rand(0.6, 1.0),
          color: di % 3 === 0 ? pal().light : pal().star
        });
      }
      addFloater("회전 땅찍기!", hero.x, hero.y - 118 * SF, 32, pal().star);
      if (!reduced) shake = Math.max(shake, 9);
      aliveMonsters().forEach(function (m) {
        if (dist(hero.x, cy, m.x, monCenterY(m)) <= radius + targetBonus(m)) {
          damageMonster(m, "spin", hero.x, cy);
        }
      });
    } else if (currentJob === "warrior") {
      // 왕슬리퍼를 크게 내려찍어 금빛 충격파 링이 퍼지며 주변을 밀어낸다
      // (전사 포즈는 warriorPose가 재생, 슬리퍼도 더 크게 붙는다)
      playSfx("spinSlam");
      goldSlamFx(hero.x, hero.y - 4, radius, 0, 1.15);
      addFloater("왕슬리퍼 땅찍기!", hero.x, hero.y - 124 * SF, 33, "#ffd23e");
      if (!reduced) { shake = Math.max(shake, 11); hitStop = Math.max(hitStop, 0.05); }
      screenFlash = Math.max(screenFlash, reduced ? 0.1 : 0.22);
      aliveMonsters().slice().forEach(function (m) {
        if (dist(hero.x, cy, m.x, monCenterY(m)) <= radius + targetBonus(m)) {
          damageMonster(m, "spin", hero.x, cy); // knock 560으로 확 밀려난다
        }
      });
    } else if (currentJob === "archer") {
      // 하늘에서 슬리퍼 화살비가 조준 방향 부채꼴로 쏟아진다
      // (궁수 포즈는 archerPose가 재생)
      var actA = hero.action;
      var fanAng = (actA && actA.target && !actA.target.dead && actA.target.dying <= 0)
        ? Math.atan2(monCenterY(actA.target) - cy, actA.target.x - hero.x)
        : actA && actA.ang != null ? actA.ang : (hero.face > 0 ? 0 : Math.PI);
      hero.face = Math.cos(fanAng) >= 0 ? 1 : -1;
      playSfx("spinSlam");
      var fanRange = radius * 1.3;
      var arrowN = reduced ? 15 : 30;
      var points = [];
      for (var ai2 = 0; ai2 < arrowN; ai2++) {
        var fa = fanAng + rand(-0.85, 0.85);
        var fr = rand(42 * SF, fanRange);
        points.push({
          x: Math.max(28, Math.min(W - 28, hero.x + Math.cos(fa) * fr)),
          y: Math.max(124, Math.min(H - 38, cy + Math.sin(fa) * fr * 0.85)),
          delay: rand(0, 0.34)
        });
      }
      arrowRainFx(points, false);
      // 부채꼴 경계 민트 빛 궤적
      [-0.88, 0.88].forEach(function (off) {
        addParticle({ type: "arc", x: hero.x + Math.cos(fanAng + off) * fanRange * 0.52,
          y: cy + Math.sin(fanAng + off) * fanRange * 0.52 * 0.85,
          vx: 0, vy: 0, size: fanRange * 0.95, w: 2.4, rot: fanAng + off, vr: 0,
          life: 0, maxLife: 0.42, color: "#5eead4",
          pts: arcPoints(fanRange * 0.95) });
      });
      addFloater("슬리퍼 화살비!", hero.x, hero.y - 124 * SF, 33, "#2ee6a8");
      if (!reduced) shake = Math.max(shake, 7);
      aliveMonsters().slice().forEach(function (m) {
        var dx = m.x - hero.x, dy = monCenterY(m) - cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > fanRange + targetBonus(m)) return;
        var diff = Math.atan2(dy, dx) - fanAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 0.9 || d < 80 * SF) {
          // 화살이 닿는 타이밍에 맞춰 피해 (가까울수록 먼저)
          scheduleSkillHit("spin", m, 0.3 + (d / fanRange) * 0.32, hero.x, cy - 160 * SF);
        }
      });
      scheduleFx(0.62, function () {
        if (!reduced) { shake = Math.max(shake, 6); hitStop = Math.max(hitStop, 0.035); }
      });
    } else { // bomber: 큰 폭탄슬리퍼가 떨어져 대폭발, 주변 젤리를 날려버린다
      throwBomberHand(0.72); // 던진 순간 손이 빈다
      var bx = Math.max(52, Math.min(W - 52, hero.x + hero.face * 46 * SF));
      var by = hero.y - 10 * SF;
      bombDropFx(bx, by, 0, 0.22, 124 * SF);
      addFloater("폭탄슬리퍼 대폭발!", hero.x, hero.y - 124 * SF, 33, "#ff9d3c");
      (function (ex, ey, er) {
        scheduleFx(0.22, function () {
          playSfx("spinSlam");
          explosionFx(ex, ey - 14 * SF, er * 1.05, 0, 1.3);
          screenFlash = Math.max(screenFlash, reduced ? 0.12 : 0.3);
          if (!reduced) { shake = Math.max(shake, 12); hitStop = Math.max(hitStop, 0.06); }
        });
      })(bx, by, radius);
      aliveMonsters().slice().forEach(function (m) {
        if (dist(bx, by - 14 * SF, m.x, monCenterY(m)) <= radius + targetBonus(m)) {
          scheduleSkillHit("spin", m, 0.22, bx, by - 14 * SF);
        }
      });
    }
  } else if (kind === "ult") {
    // 필살기(6번): 화면 전체, 피해·쿨타임은 SKILLS.ult 공통.
    // 전사 거대 왕슬리퍼 / 궁수 민트 빛 화살 폭풍 / 폭탄술사 연쇄
    // 대폭발 / 마법사는 캐릭터별 기존 필살기 그대로.
    hero.invuln = Math.max(hero.invuln, 0.9);
    // 변신 연출은 필살기 순간에만: 날개가 확 펼쳐지고(drawWings가
    // ultWingT로 연출) 변신 이펙트·오라가 함께 터진다. '변신!' 같은
    // 문구 배너는 띄우지 않는다 (필살기 이름은 머리 위 이름표가 보여준다).
    // 펼쳐지는 순간 직업 빛 색 가루가 등 뒤에서 터진다.
    ultWingT = 0;
    transformT = 0;
    wingDur = TRANSFORM_WING_DUR;
    playSfx("transform");
    transformFx();
    var wingGlow = currentJob === "mage" ? pal().star : jobDef().color;
    jobBurstFx(hero.x - hero.face * 10 * SF, hero.y - 44 * SF,
               ["#ffffff", wingGlow, wingGlow], 18, 230 * SF, 12 * SF, 0);
    if (currentJob === "mage") {
      var P = pal(), style = ultStyle();
      playSfx("ultSlam", 0.12);
      screenFlash = reduced ? 0.16 : 0.48;
      if (!reduced) shake = Math.max(shake, style.kind === "lightning" ? 12 :
                                    style.kind === "comet-shower" ? 7 : 10);
      addFloater(style.name, hero.x, hero.y - 146 * SF, 42, P.star, "필살기!");
      ultSkyFx();
      shockwaveFx(hero.x, hero.y - 4, 170 * SF, [P.starRing, P.lightRing]);
      if (style.kind === "lightning" || style.kind === "comet-shower") {
        // a second, wider ring rolls out from the hero a beat later
        addParticle({ type: "shockwave", x: hero.x, y: hero.y - 4, vx: 0, vy: 0,
          size: (style.kind === "lightning" ? 255 : 220) * SF, rot: 0, vr: 0,
          life: -0.16, maxLife: 0.72,
          color: style.kind === "lightning" ? P.starRing : P.lightRing });
      }
      aliveMonsters().forEach(function (m, i) {
        var delay = Math.min(0.42, i * 0.055);
        if (style.kind === "lightning") {
          // main bolt on the monster plus thinner side strikes around it
          var bh = monCenterY(m) + 60 * SF;
          addBolt(m.x, m.y, bh, m.isBoss ? 6.4 : 4.8, P.star, delay, 0.46, 2);
          var sideN = reduced ? 1 : (m.isBoss ? 3 : 2);
          for (var sb = 0; sb < sideN; sb++) {
            var soff = (sb % 2 === 0 ? -1 : 1) * rand(34, 58) * SF;
            addBolt(m.x + soff, m.y + rand(-4, 10) * SF, bh * rand(0.8, 0.96),
                    rand(2.2, 3), sb % 2 ? P.light : P.starLight,
                    delay + rand(0.03, 0.13), rand(0.32, 0.44), 1);
          }
          if (m.isBoss) addBolt(m.x, m.y, bh, 5, P.starLight, delay + 0.16, 0.42, 2);
        } else {
          addParticle({ type: "pillar", x: m.x, y: m.y, vx: 0, vy: 0,
            size: (m.isBoss ? 260 : 205) * SF, w: (m.isBoss ? 62 : 42) * SF,
            rot: 0, vr: 0, life: -delay, maxLife: 0.78, color: P.starRing,
            glitter: style.kind === "comet-shower" });
          if (style.kind === "comet-shower") {
            // a big comet streaks diagonally onto each monster, timed to
            // land exactly when its hit does
            var cdur = delay + 0.1;
            addParticle({ type: "comet",
              x: m.x + 345 * cdur, y: monCenterY(m) - 460 * cdur,
              vx: -345, vy: 460, size: (m.isBoss ? 19 : 15) * SF,
              rot: rand(0, 6.28), vr: rand(-5, 5), life: 0,
              maxLife: cdur + 0.16, trail: 0.52,
              color: m.isBoss ? "#ffffff" : P.starLight, grav: 0 });
          }
          if (style.kind === "heart-rain") {
            // a big heart drops onto each monster as its hit lands
            addParticle({ type: "heart", x: m.x, y: monCenterY(m) - 128 * SF,
              vx: 0, vy: 980 * SF, size: (m.isBoss ? 31 : 23) * SF,
              rot: 0, vr: 0, phase: rand(0, 6.28), life: -delay,
              maxLife: 0.42, color: P.star, grav: 0.1 });
          }
        }
        ultHits.push({ m: m, t: delay + 0.1 });
      });
    } else if (currentJob === "warrior") {
      // 거대한 금빛 왕슬리퍼가 화면 위에서 내려찍어 전체 충격파
      var gx = W / 2, gy = H * 0.56;
      addParticle({ type: "giantslipper", x: gx, y: gy, vx: 0, vy: 0,
        size: Math.min(W * 0.96, 540 * SF), rot: hero.face * -0.1, vr: 0,
        life: 0, maxLife: 1.05, color: "#ffd23e",
        design: currentSlipper, face: hero.face });
      // 소환 빛줄기 + 금빛 가루가 하늘에서 모인다
      jobBurstFx(gx, gy - 120 * SF, ["#ffffff", "#fff3b0", "#ffd23e"],
                 22, 190 * SF, 13 * SF, 0);
      addFloater("거대 왕슬리퍼!", hero.x, hero.y - 146 * SF, 42, "#ffd23e", "필살기!");
      screenFlash = Math.max(screenFlash, reduced ? 0.14 : 0.34);
      (function (ix, iy) {
        scheduleFx(0.38, function () {
          playSfx("ultSlam");
          goldSlamFx(ix, iy, Math.max(W, H) * 0.72, 0, 1.7);
          screenFlash = Math.max(screenFlash, reduced ? 0.18 : 0.55);
          if (!reduced) { shake = Math.max(shake, 15); hitStop = Math.max(hitStop, 0.075); }
        });
        scheduleFx(0.58, function () {
          addParticle({ type: "shockwave", x: ix, y: iy, vx: 0, vy: 0,
            size: Math.max(W, H) * 0.9, rot: 0, vr: 0, life: 0, maxLife: 0.7,
            color: "rgba(255,240,170,.9)" });
          if (!reduced) shake = Math.max(shake, 8);
        });
      })(gx, gy);
      aliveMonsters().slice().forEach(function (m) {
        var d = dist(gx, gy, m.x, monCenterY(m));
        scheduleSkillHit("ult", m, 0.38 + Math.min(0.34, d * 0.00055), gx, gy);
      });
    } else if (currentJob === "archer") {
      // 민트빛 빛 화살 폭풍이 화면 전체에 쏟아진다
      playSfx("ultSlam");
      var stormN = reduced ? 24 : 50;
      var storm = [];
      for (var si2 = 0; si2 < stormN; si2++) {
        storm.push({ x: rand(24, W - 24), y: rand(126, H - 36), delay: rand(0, 0.55) });
      }
      // 몬스터 자리에도 정확히 꽂히는 화살을 섞는다
      aliveMonsters().forEach(function (m, mi) {
        storm.push({ x: m.x, y: monCenterY(m), delay: 0.08 + mi * 0.05 });
      });
      arrowRainFx(storm, true);
      addParticle({ type: "shockwave", x: hero.x, y: hero.y - 4, vx: 0, vy: 0,
        size: 230 * SF, rot: 0, vr: 0, life: 0, maxLife: 0.65,
        color: "rgba(46,230,168,.95)" });
      jobBurstFx(hero.x, heroCenterY(), ["#ffffff", "#a7f3d0", "#5eead4", "#2ee6a8"],
                 24, 260 * SF, 13 * SF, 0);
      addFloater("민트 빛 화살 폭풍!", hero.x, hero.y - 146 * SF, 40, "#2ee6a8", "필살기!");
      screenFlash = Math.max(screenFlash, reduced ? 0.12 : 0.3);
      if (!reduced) shake = Math.max(shake, 8);
      aliveMonsters().slice().forEach(function (m, mi2) {
        scheduleSkillHit("ult", m, 0.3 + mi2 * 0.055, hero.x, heroCenterY() - 180 * SF);
      });
      scheduleFx(0.45, function () {
        playSfx("ultHit");
        if (!reduced) { shake = Math.max(shake, 7); hitStop = Math.max(hitStop, 0.045); }
      });
    } else { // bomber: 화면 곳곳에서 연쇄 대폭발이 차례로 터진다
      throwBomberHand(0.78); // 던진 순간 손이 빈다
      playSfx("ultSlam");
      var spots = [];
      var cols = 3, rows = 3;
      for (var ry = 0; ry < rows; ry++) {
        for (var rx = 0; rx < cols; rx++) {
          spots.push({
            x: W * (0.2 + rx * 0.3) + rand(-34, 34),
            y: H * (0.3 + ry * 0.24) + rand(-26, 26)
          });
        }
      }
      // 몬스터가 몰린 곳에도 한 방 더
      var cluster = clusterCenter(null);
      if (cluster) spots.push({ x: cluster.x, y: cluster.y });
      spots.push({ x: hero.x + hero.face * 60 * SF, y: hero.y - 20 * SF });
      // 섞어서 차례로 터지게 (연쇄 느낌)
      spots.sort(function () { return Math.random() - 0.5; });
      spots.forEach(function (spot, idx) {
        var delay = idx * 0.085;
        var sx2 = Math.max(44, Math.min(W - 44, spot.x));
        var sy2 = Math.max(132, Math.min(H - 44, spot.y));
        bombDropFx(sx2, sy2, delay, 0.18, 92 * SF);
        (function (ex, ey, dl, last) {
          scheduleFx(dl + 0.18, function () {
            if (!last) playSfx("basicBomb");
            explosionFx(ex, ey - 10 * SF, 150 * SF, 0, 0.95);
            if (!reduced) shake = Math.max(shake, last ? 13 : 8);
            if (last) {
              screenFlash = Math.max(screenFlash, reduced ? 0.16 : 0.45);
              if (!reduced) hitStop = Math.max(hitStop, 0.06);
            }
          });
        })(sx2, sy2, delay, idx === spots.length - 1);
      });
      addFloater("연쇄 대폭발!", hero.x, hero.y - 146 * SF, 42, "#ff9d3c", "필살기!");
      screenFlash = Math.max(screenFlash, reduced ? 0.12 : 0.28);
      if (!reduced) shake = Math.max(shake, 9);
      aliveMonsters().slice().forEach(function (m, mi3) {
        scheduleSkillHit("ult", m, 0.24 + mi3 * 0.06, hero.x, heroCenterY());
      });
    }
  } else {
    var sx = hero.x + hero.face * 34 * SF;
    var sy = hero.y - 52 * SF;
    var tx, ty;
    if (target && !target.dead && target.dying <= 0) { tx = target.x; ty = monCenterY(target); }
    else { tx = sx + hero.face * 320; ty = sy; }
    var dx2 = tx - sx, dy2 = ty - sy;
    var len = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1;
    playSfx(kind === "star" ? "starLaunch" : "limeLaunch");
    projectiles.push({
      kind: kind, x: sx, y: sy,
      vx: (dx2 / len) * skill.projSpeed, vy: (dy2 / len) * skill.projSpeed,
      speed: skill.projSpeed, target: target || null, life: 0, trailT: 0
    });
  }
}

// 발차기 slipper boomerang: spins out to its one locked target, pops it
// (impact marks / damage / knockback via damageMonster "kick"), then
// wobbles back to the hero's foot and does a tiny bounce before vanishing.
function slipperFoot() {
  return { x: hero.x + hero.face * 16 * SF, y: hero.y - 9 * SF };
}
function updateSlippers(dt) {
  slippers.forEach(function (p) {
    p.life += dt;
    p.phaseT += dt;
    p.rot += p.vr * dt;
    if (p.phase === "bounce") {
      // tiny hop beside the foot, settling upright, then gone
      var foot = slipperFoot();
      var bt = Math.min(1, p.phaseT / 0.26);
      p.x = foot.x + p.face * 8 * SF;
      p.y = foot.y - Math.sin(bt * Math.PI) * (reduced ? 5 : 15) * SF;
      var upright = Math.round(p.rot / (Math.PI * 2)) * Math.PI * 2;
      p.rot += (upright - p.rot) * Math.min(1, dt * 16);
      return;
    }
    var steerTo = null, speed = p.speed;
    if (p.phase === "out") {
      if (p.target && !p.target.dead && p.target.dying <= 0) {
        steerTo = { x: p.target.x, y: monCenterY(p.target) };
      } else if (p.target) {
        p.phase = "return"; p.phaseT = 0; // target already gone: come home
      } else if (p.phaseT > 0.42) {
        p.phase = "return"; p.phaseT = 0; // whiff: full stretch, then back
      }
      if (p.phaseT > 0.85) { p.phase = "return"; p.phaseT = 0; } // safety
    }
    if (p.phase === "return") {
      steerTo = slipperFoot();
      speed = 660;
      if (dist(p.x, p.y, steerTo.x, steerTo.y) < 26 * SF || p.phaseT > 1.4) {
        p.phase = "bounce"; p.phaseT = 0;
        playSfx("slipperReturn");
        if (!reduced) {
          for (var i = 0; i < 3; i++) {
            addParticle({ type: "spark", x: p.x + rand(-10, 10), y: p.y - 4,
              vx: rand(-36, 36), vy: rand(-72, -34), size: rand(4.5, 7),
              rot: rand(0, 6.28), vr: rand(-6, 6), life: 0,
              maxLife: rand(0.28, 0.42), color: i % 2 ? "#ffffff" : jobDef().color });
          }
        }
        return;
      }
    }
    if (steerTo) {
      var dx = steerTo.x - p.x, dy = steerTo.y - p.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var steer = p.phase === "return" ? 9 : 6.5;
      p.vx += ((dx / d) * speed - p.vx) * Math.min(1, steer * dt);
      p.vy += ((dy / d) * speed - p.vy) * Math.min(1, steer * dt);
      var vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
      p.vx = (p.vx / vl) * speed;
      p.vy = (p.vy / vl) * speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // 직업 빛 궤적: 던진 슬리퍼 뒤로 직업 색 빛가루가 짧게 남는다
    p.trailT -= dt;
    if (!reduced && p.trailT <= 0) {
      p.trailT = 0.045;
      addParticle({
        type: Math.random() < 0.45 ? "spark" : "dot",
        x: p.x + rand(-7, 7), y: p.y + rand(-5, 7),
        vx: -p.vx * 0.06 + rand(-14, 14), vy: rand(8, 34),
        size: rand(4, 7.5), rot: rand(0, 6.28), vr: rand(-6, 6),
        life: 0, maxLife: rand(0.22, 0.38),
        color: Math.random() < 0.35 ? "#ffffff" : jobDef().color
      });
    }
    // only the locked target can be hit — strictly single-target
    if (p.phase === "out" && p.target && !p.target.dead && p.target.dying <= 0 &&
        dist(p.x, p.y, p.target.x, monCenterY(p.target)) < 40 * SF + targetBonus(p.target)) {
      var hitTarget = p.target;
      var fromX = p.x - p.vx * 0.08, fromY = p.y - p.vy * 0.08;
      p.phase = "return"; p.phaseT = 0;
      p.vx = -p.vx * 0.3; p.vy = -p.vy * 0.3 - 60; // cute bounce-off
      damageMonster(hitTarget, "kick", fromX, fromY);
    }
  });
  slippers = slippers.filter(function (p) {
    return !(p.phase === "bounce" && p.phaseT >= 0.26) && p.life < 3.5;
  });
}

// ---------- 직업 기본 공격 (자동 발동) ----------
// 기존 스킬 버튼 5종은 그대로 두고, 직업 기본 공격이 그 위에 얹힌다.
// 전사 부채꼴 휘두르기 / 궁수 관통 화살 / 마법사 무리 중심 별비 /
// 폭탄술사 투척 폭발(+연쇄 카드). 수치는 BALANCE.jobs, 강화는 mods.job.
function basicCooldown() {
  return jobBalance().basic.cooldown * mods.job.cdMul * mods.cdMul;
}
function clusterCenter(excludeNear) {
  // 젤리가 가장 몰린 곳의 중심 (마법사 별비가 떨어질 자리)
  var alive = aliveMonsters();
  var radius = jobBalance().basic.radius * mods.job.sizeMul * SF;
  var best = null, bestScore = -1;
  alive.forEach(function (m) {
    if (excludeNear && dist(m.x, monCenterY(m), excludeNear.x, excludeNear.y) < radius * 1.1) return;
    var score = 0;
    alive.forEach(function (o) {
      if (dist(m.x, monCenterY(m), o.x, monCenterY(o)) <= radius) score += o.isBoss ? 3 : 1;
    });
    if (score > bestScore) { bestScore = score; best = m; }
  });
  if (!best) return null;
  var sx = 0, sy = 0, n = 0;
  alive.forEach(function (o) {
    if (dist(best.x, monCenterY(best), o.x, monCenterY(o)) <= radius) {
      sx += o.x; sy += monCenterY(o); n += 1;
    }
  });
  return { x: sx / n, y: sy / n, count: bestScore };
}
function scheduleBlast(kind, x, y, delay, scale, chain, extra) {
  var blast = { kind: kind, x: x, y: y, t: delay, scale: scale, chain: chain || 0 };
  if (extra) Object.keys(extra).forEach(function (k) { blast[k] = extra[k]; });
  pendingBlasts.push(blast);
  if (kind === "mage" || kind === "jobMage") {
    var radius = kind === "jobMage" ? blast.radius
               : jobBalance().basic.radius * mods.job.sizeMul * SF;
    // 강화 별비는 링 5개가 겹치므로 표시를 옅게(soft) 그린다
    addParticle({ type: "telegraph", x: x, y: y + 14 * SF, vx: 0, vy: 0,
      size: radius, rot: 0, vr: 0, life: 0, maxLife: delay, color: jobDef().ring,
      soft: kind === "jobMage" });
    addParticle({ type: "starfall", x: x, y: y, vx: 0, vy: 0,
      size: (kind === "jobMage" ? 42 : 34) * SF * Math.sqrt(scale),
      rot: rand(0, 6.28), vr: reduced ? 0 : 7,
      life: 0, maxLife: delay, color: jobDef().color });
  }
}
function explodeBlast(b) {
  var basic = jobBalance().basic;
  var isJobBlast = b.kind === "jobMage" || b.kind === "jobBomber" || b.kind === "starBomber";
  var radius = isJobBlast ? b.radius
             : basic.radius * mods.job.sizeMul * SF * (b.kind === "chain" ? 0.82 : 1);
  var hitAny = false;
  aliveMonsters().slice().forEach(function (m) {
    if (dist(b.x, b.y, m.x, monCenterY(m)) <= radius + targetBonus(m)) {
      // 강화 별비는 별 5개가 겹쳐도 한 마리는 한 번만 맞는다
      if (b.hitSet) {
        if (b.hitSet.indexOf(m) >= 0) return;
        b.hitSet.push(m);
      }
      hitAny = true;
      damageMonster(m, b.kind === "starBomber" ? "star" : isJobBlast ? "job" : "basic",
                    b.x, b.y, b.scale);
    }
  });
  if (b.kind === "mage" || b.kind === "jobMage") {
    playSfx("basicMageHit");
    shockwaveFx(b.x, b.y + 10 * SF, radius,
                b.kind === "jobMage" ? ["rgba(167,139,250,.95)", "rgba(201,167,255,.9)"]
                                     : [jobDef().ring, pal().starRing]);
    if (b.kind === "jobMage") violetStarBurstFx(b.x, b.y);
    else starBurstFx(b.x, b.y);
    var n = reduced ? 6 : 14;
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), rr = rand(0.15, 0.95) * radius;
      addParticle({ type: i % 3 === 0 ? "star" : "dot",
        x: b.x + Math.cos(a) * rr, y: b.y + Math.sin(a) * rr * 0.72,
        vx: rand(-26, 26), vy: rand(-120, -40),
        size: i % 3 === 0 ? rand(8, 14) : rand(2.5, 5),
        rot: rand(0, 6.28), vr: rand(-7, 7),
        life: -rand(0, 0.12), maxLife: rand(0.45, 0.8),
        color: i % 4 === 0 ? "#ffffff" : jobDef().color });
    }
    if (!reduced) shake = Math.max(shake, 5);
  } else { // bomber / chain
    playSfx("basicBomb");
    shockwaveFx(b.x, b.y + 8 * SF, radius, ["rgba(255,157,60,.95)", "rgba(255,210,62,.9)"]);
    addParticle({ type: "flash", x: b.x, y: b.y, vx: 0, vy: 0,
      size: 44 * SF, rot: 0, vr: 0, life: 0, maxLife: 0.24,
      color: "rgba(255,157,60,.85)" });
    var bn = reduced ? 8 : 20;
    var bcolors = ["#ffffff", "#ffd23e", "#ff9d3c", "#ff6bb5"];
    for (var bi = 0; bi < bn; bi++) {
      var ba = (bi / bn) * Math.PI * 2 + rand(-0.25, 0.25);
      var bsp = rand(90, 280);
      addParticle({ type: bi % 4 === 0 ? "star" : "spark",
        x: b.x, y: b.y, vx: Math.cos(ba) * bsp, vy: Math.sin(ba) * bsp * 0.75 - 70,
        size: bi % 4 === 0 ? rand(9, 15) : rand(6, 11),
        rot: rand(0, 6.28), vr: rand(-9, 9),
        life: 0, maxLife: rand(0.35, 0.65), color: bcolors[bi % bcolors.length] });
    }
    if (!reduced) {
      shake = Math.max(shake, hitAny ? 7 : 5);
      if (hitAny) hitStop = Math.max(hitStop, 0.03);
    }
    // 연쇄 폭발 카드: 폭발 가장자리/바깥의 젤리에게 한 번 더 펑
    if (b.chain > 0) {
      var next = null, nextD = Infinity;
      aliveMonsters().forEach(function (m) {
        var d = dist(b.x, b.y, m.x, monCenterY(m));
        if (d > radius * 0.55 && d < radius * 2.1 && d < nextD) { nextD = d; next = m; }
      });
      if (next) {
        scheduleBlast("chain", next.x, monCenterY(next), 0.24, 0.7, b.chain - 1);
        addFloater("연쇄 팝!", next.x, monCenterY(next) - 58 * SF, 27, jobDef().color);
      }
    }
  }
}
function fireBasicAttack() {
  var basic = jobBalance().basic;
  var alive = aliveMonsters();
  if (!alive.length) return false;
  var cy = heroCenterY();
  if (currentJob === "warrior") {
    var range = basic.range * warriorSizeMul() * SF;
    var target = nearestMonster(range + 30);
    if (!target) return false;
    var ang = Math.atan2(monCenterY(target) - cy, target.x - hero.x);
    hero.face = target.x >= hero.x ? 1 : -1;
    // 내려찍기 포즈(4번 프레임)를 짧게 재생하고, 방향·목표 각도는
    // 휘두른 쪽으로 고정한다. 이 순간이 충격파와 맞물린다.
    // hero.action이 아니므로 이동 속도는 그대로다(걷기 방해 없음).
    hero.warriorPoseT = 0.28;
    hero.warriorFace = hero.face;
    hero.warriorAng = ang;
    playSfx("basicWarrior");
    // 부채꼴 빛 잔영은 없음: 손에 든 왕슬리퍼 포즈와 충격파·빛가루로만
    // 타격감을 낸다 (피해 범위는 부채꼴 그대로).
    // 내려찍은 자리에 금빛 충격파 (시각 효과만, 피해는 부채꼴 그대로)
    shockwaveFx(hero.x + Math.cos(ang) * range * 0.62,
                hero.y + Math.sin(ang) * range * 0.62,
                range * 0.58, ["rgba(255,210,62,.95)", "rgba(255,240,170,.9)"]);
    // 금빛 궤적: 부채꼴 가장자리를 따라 금빛 빛가루가 흩어진다
    if (!reduced) {
      for (var si = 0; si < 9; si++) {
        var sa = ang - basic.halfAngle + (si / 8) * basic.halfAngle * 2;
        var sr = range * rand(0.55, 0.98);
        addParticle({ type: si % 3 === 0 ? "spark" : "dot",
          x: hero.x + Math.cos(sa) * sr, y: cy + Math.sin(sa) * sr,
          vx: Math.cos(sa) * rand(40, 110), vy: Math.sin(sa) * rand(40, 110) - 30,
          size: si % 3 === 0 ? rand(6, 9) : rand(3, 5),
          rot: rand(0, 6.28), vr: rand(-7, 7),
          life: -rand(0, 0.08), maxLife: rand(0.25, 0.45),
          color: si % 3 === 0 ? "#ffffff" : jobDef().color });
      }
    }
    var hitCount = 0;
    alive.slice().forEach(function (m) {
      var dx = m.x - hero.x, dy = monCenterY(m) - cy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > range + targetBonus(m)) return;
      var diff = Math.atan2(dy, dx) - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= basic.halfAngle || d < 52 * SF) {
        hitCount += 1;
        damageMonster(m, "basic", hero.x, cy);
      }
    });
    if (hitCount > 0) playSfx("warriorThump");
    if (hitCount >= 3) addFloater(hitCount + "마리 팡!", hero.x, hero.y - 124 * SF, 28, jobDef().color);
    return true;
  }
  if (currentJob === "archer") {
    var atarget = nearestMonster(basic.range * archerRangeMul() * SF);
    if (!atarget) return false;
    var baseAng = Math.atan2(monCenterY(atarget) - cy, atarget.x - hero.x);
    hero.face = atarget.x >= hero.x ? 1 : -1;
    // 발사 포즈(6번 프레임)를 짧게 재생하고, 방향은 쏜 쪽으로 고정한다.
    // hero.action이 아니므로 이동 속도는 그대로다(걷기 방해 없음).
    hero.archerPoseT = 0.13;
    hero.archerFace = hero.face;
    hero.archerAng = baseAng;
    playSfx("basicArcher");
    var arrows = 1 + mods.job.extra;
    for (var ai = 0; ai < arrows; ai++) {
      var off = arrows === 1 ? 0 : (ai - (arrows - 1) / 2) * 0.15;
      var a2 = baseAng + off;
      basicProjectiles.push({ kind: "arrow",
        x: hero.x + Math.cos(a2) * 34 * SF, y: cy + Math.sin(a2) * 34 * SF,
        vx: Math.cos(a2) * basic.projSpeed, vy: Math.sin(a2) * basic.projSpeed,
        life: 0, traveled: 34 * SF, maxDist: archerArrowRange(basic.range),
        trailT: 0, hitSet: [], rot: a2, design: currentSlipper });
    }
    return true;
  }
  if (currentJob === "mage") {
    var near = nearestMonster(basic.range * SF);
    if (!near) return false;
    var center = clusterCenter(null);
    if (!center) return false;
    hero.face = center.x >= hero.x ? 1 : -1;
    // 시전 포즈(5번 프레임)를 짧게 재생하고, 방향은 별비가 떨어질
    // 무리 중심 쪽으로 고정한다. 이동 속도는 그대로다.
    hero.magePoseT = 0.24;
    hero.mageFace = hero.face;
    hero.mageAng = Math.atan2(center.y - cy, center.x - hero.x);
    playSfx("basicMage");
    scheduleBlast("mage", center.x, center.y, basic.fallDelay, 1, 0);
    var prev = center;
    for (var ei = 0; ei < mods.job.extra; ei++) {
      var extraCenter = clusterCenter(prev) || center;
      scheduleBlast("mage", extraCenter.x, extraCenter.y,
                    basic.fallDelay + 0.2 * (ei + 1), 0.75, 0);
      prev = extraCenter;
    }
    return true;
  }
  // bomber
  var btarget = nearestMonster(basic.range * SF);
  if (!btarget) return false;
  hero.face = btarget.x >= hero.x ? 1 : -1;
  // 던지기 포즈(4번→5번 프레임)를 재생하고, 방향은 던진 쪽으로
  // 고정한다. 이동 속도는 그대로다.
  hero.bomberPoseT = 0.28;
  hero.bomberFace = hero.face;
  hero.bomberAng = Math.atan2(monCenterY(btarget) - cy, btarget.x - hero.x);
  throwBomberHand(0.62); // 손의 작은 슬리퍼가 그대로 투사체가 된다
  playSfx("basicBombThrow");
  basicProjectiles.push({ kind: "bomb",
    sx: hero.x + hero.face * 26 * SF, sy: cy - 18 * SF,
    tx: btarget.x, ty: monCenterY(btarget),
    x: hero.x, y: cy, t: 0, dur: basic.throwTime,
    life: 0, trailT: 0, rot: 0, vr: (reduced ? 4 : 11) * hero.face,
    design: currentSlipper });
  return true;
}
// ---------- 직업 스킬 (1번 버튼, 자동 기본 공격의 강화판) ----------
// 전사 왕슬리퍼 큰 내려찍기 / 궁수 관통 화살 3발 / 마법사 강화 별비 /
// 폭탄술사 폭탄슬리퍼 3개 차례로 폭발. 수치는 BALANCE.jobs[].skill,
// 강화는 레벨업 카드(jobUp -> mods.skillMul.job)만 적용된다.
function fireJobSkill(target) {
  var sk = jobBalance().skill;
  var cy = heroCenterY();
  var act = hero.action;
  function aimTarget(range) {
    if (target && !target.dead && target.dying <= 0) return target;
    return nearestMonster(range);
  }
  function aimAngle(t) {
    var ang = t ? Math.atan2(monCenterY(t) - cy, t.x - hero.x)
                : (act && act.ang != null ? act.ang : (hero.face > 0 ? 0 : Math.PI));
    hero.face = Math.cos(ang) >= 0 ? 1 : -1;
    if (act) { act.ang = ang; act.face = hero.face; }
    return ang;
  }
  if (currentJob === "warrior") {
    var range = sk.range * SF;
    var wt = aimTarget(range + 60);
    var ang = aimAngle(wt);
    hero.warriorPoseT = Math.max(hero.warriorPoseT, 0.2);
    hero.warriorFace = hero.face;
    hero.warriorAng = ang;
    playSfx("warriorSlam"); // 큰 부웅 + 쿵
    if (!reduced) shake = Math.max(shake, 6);
    // 부채꼴 빛 잔영 없이 큰 충격파·빛가루로만 타격감 (피해는 부채꼴 그대로)
    shockwaveFx(hero.x + Math.cos(ang) * range * 0.62,
                hero.y + Math.sin(ang) * range * 0.62,
                range * 0.66, ["rgba(255,210,62,.95)", "rgba(255,240,170,.9)"]);
    if (!reduced) {
      for (var si = 0; si < 14; si++) {
        var sa = ang - sk.halfAngle + (si / 13) * sk.halfAngle * 2;
        var sr = range * rand(0.5, 1.0);
        addParticle({ type: si % 3 === 0 ? "spark" : "dot",
          x: hero.x + Math.cos(sa) * sr, y: cy + Math.sin(sa) * sr,
          vx: Math.cos(sa) * rand(50, 130), vy: Math.sin(sa) * rand(50, 130) - 34,
          size: si % 3 === 0 ? rand(6, 10) : rand(3, 5.5),
          rot: rand(0, 6.28), vr: rand(-7, 7),
          life: -rand(0, 0.08), maxLife: rand(0.28, 0.5),
          color: si % 3 === 0 ? "#ffffff" : jobDef().color });
      }
    }
    var hitCount = 0;
    aliveMonsters().slice().forEach(function (m) {
      var dx = m.x - hero.x, dy = monCenterY(m) - cy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > range + targetBonus(m)) return;
      var diff = Math.atan2(dy, dx) - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= sk.halfAngle || d < 56 * SF) {
        hitCount += 1;
        damageMonster(m, "job", hero.x, cy);
      }
    });
    if (hitCount >= 3) addFloater("내려찍기 " + hitCount + "마리 팡!", hero.x, hero.y - 124 * SF, 28, jobDef().color);
    return;
  }
  if (currentJob === "archer") {
    var at = aimTarget(sk.range * archerRangeMul() * SF);
    var baseAng = aimAngle(at);
    hero.archerPoseT = Math.max(hero.archerPoseT, 0.16);
    hero.archerFace = hero.face;
    hero.archerAng = baseAng;
    playSfx("archerVolley"); // 시위 팅팅팅 + 화살 바람
    // 슬리퍼 화살 3발 부채꼴 관통 (빛 활은 포즈가 그린다)
    [-sk.spread, 0, sk.spread].forEach(function (off) {
      var a2 = baseAng + off;
      basicProjectiles.push({ kind: "jobArrow",
        x: hero.x + Math.cos(a2) * 36 * SF, y: cy + Math.sin(a2) * 36 * SF,
        vx: Math.cos(a2) * sk.projSpeed, vy: Math.sin(a2) * sk.projSpeed,
        life: 0, traveled: 36 * SF, maxDist: archerArrowRange(sk.range),
        trailT: 0, hitSet: [], rot: a2, design: currentSlipper });
    });
    return;
  }
  if (currentJob === "mage") {
    var center = clusterCenter(null);
    if (!center) {
      var mt = aimTarget(sk.range * SF);
      center = mt ? { x: mt.x, y: monCenterY(mt) }
                  : { x: hero.x + hero.face * 170 * SF, y: cy };
    }
    hero.face = center.x >= hero.x ? 1 : -1;
    if (act) { act.ang = Math.atan2(center.y - cy, center.x - hero.x); act.face = hero.face; }
    playSfx("mageStarRain"); // 반짝이가 쏟아지는 소리
    // 보랏빛 별 5개가 넓게 차례로 떨어진다 (별 마법 버튼의 단일
    // 유도 별과 구분되는 낙하형). 한 마리는 한 번만 맞는다.
    var hitSet = [];
    var spread = sk.spread * SF;
    var offsets = [[0, 0], [-spread, -spread * 0.45], [spread, -spread * 0.45],
                   [-spread * 0.75, spread * 0.55], [spread * 0.75, spread * 0.55]];
    offsets.slice(0, sk.stars).forEach(function (off, i) {
      var bx = Math.max(42, Math.min(W - 42, center.x + off[0]));
      var by = Math.max(132, Math.min(H - 52, center.y + off[1]));
      scheduleBlast("jobMage", bx, by, sk.fallDelay + i * 0.09, 1, 0,
                    { radius: sk.radius * SF, hitSet: hitSet });
    });
    return;
  }
  // bomber: 폭탄슬리퍼 3개를 가까운 젤리들에게 던져 차례로 폭발
  var sorted = aliveMonsters().slice().sort(function (a, b) {
    return dist(hero.x, cy, a.x, monCenterY(a)) - dist(hero.x, cy, b.x, monCenterY(b));
  }).filter(function (m) {
    return dist(hero.x, cy, m.x, monCenterY(m)) <= sk.range * SF + 60;
  });
  var spots = sorted.slice(0, 3).map(function (m) {
    return { x: m.x, y: monCenterY(m) };
  });
  var base = spots[0] || { x: hero.x + hero.face * 190 * SF, y: cy };
  var fillOffsets = [[110, -52], [-110, 46]];
  while (spots.length < 3) {
    var fo = fillOffsets[spots.length - 1] || [0, 0];
    spots.push({ x: Math.max(42, Math.min(W - 42, base.x + fo[0] * SF)),
                 y: Math.max(132, Math.min(H - 52, base.y + fo[1] * SF)) });
  }
  hero.face = base.x >= hero.x ? 1 : -1;
  if (act) { act.ang = Math.atan2(base.y - cy, base.x - hero.x); act.face = hero.face; }
  throwBomberHand(0.66); // 세 개를 던지는 동안 손은 비어 있다
  playSfx("basicBombThrow");
  spots.forEach(function (spot, i) {
    basicProjectiles.push({ kind: "jobBomb",
      sx: hero.x + hero.face * 26 * SF, sy: cy - 18 * SF,
      tx: spot.x, ty: spot.y,
      x: hero.x, y: cy, t: -i * 0.14, dur: sk.throwTime,
      life: 0, trailT: 0, rot: 0, vr: (reduced ? 4 : 11) * hero.face,
      design: currentSlipper });
  });
}
// ---------- 별 마법 대체 직업 스킬 (3번 버튼) ----------
// 전사 왕슬리퍼 회전 베기 / 궁수 빛화살 난사 / 폭탄술사 폭탄 뿌리기.
// 마법사는 기존 별 마법(유도 별) 그대로다. 피해·쿨타임은 SKILLS.star
// 공통이고, 여러 마리를 맞히는 만큼 한 마리당 배율로 나눠 기존 수준을
// 유지한다 (강화는 starUp 카드 -> mods.skillMul.star).
function fireStarJobSkill(target) {
  var cy = heroCenterY();
  var act = hero.action;
  if (currentJob === "warrior") {
    // 캐릭터가 금빛 큰 왕슬리퍼를 들고 함께 빙글빙글 돌며 주변
    // 젤리를 벤다. 0.9초 동안 세 번 베어, 붙어 있는 젤리는 최대
    // 약 1.26배까지 맞는다. 회전 방향과 시작 방향은 시전 순간에
    // 고정해 이동 방향을 바꿔도 회전이 뒤집히지 않고, 끝나면
    // 시작 방향으로 정확히 돌아온다.
    hero.whirl = { t: 0, dur: 0.9, face: hero.face, dir: hero.face,
                   design: currentSlipper };
    hero.whirlLean = 0;
    playSfx("warriorOrbit"); // 회전 베기 첫 바퀴 부웅
    var orbitRadius = 148 * SF;
    // 동그라미 충격파 잔영은 없이, 캐릭터·왕슬리퍼 회전 호 잔영만 남긴다.
    addFloater("왕슬리퍼 회전 베기!", hero.x, hero.y - 124 * SF, 31, "#ffd23e");
    if (!reduced) shake = Math.max(shake, 6);
    [0, 0.3, 0.6].forEach(function (delay) {
      scheduleFx(delay, function () {
        if (delay > 0) playSfx("warriorOrbit"); // 돌 때마다 부웅
        var hitAny = false;
        aliveMonsters().slice().forEach(function (m) {
          if (dist(hero.x, heroCenterY(), m.x, monCenterY(m)) <= orbitRadius + targetBonus(m)) {
            hitAny = true;
            damageMonster(m, "star", hero.x, heroCenterY(), 0.42);
          }
        });
        if (hitAny && !reduced) shake = Math.max(shake, 5);
      });
    });
    return;
  }
  if (currentJob === "archer") {
    // 민트빛 슬리퍼 화살을 조준 방향 부채꼴로 빠르게 난사한다.
    // 3발로 시작해 '빛화살 난사 강화' 카드마다 +1발, 최대 7발.
    // 관통하지만 한 마리는 한 번만 맞는다 (피해 배율 0.7).
    var at = (target && !target.dead && target.dying <= 0) ? target : nearestMonster();
    var baseAng = at ? Math.atan2(monCenterY(at) - cy, at.x - hero.x)
                     : (act && act.ang != null ? act.ang : (hero.face > 0 ? 0 : Math.PI));
    hero.face = Math.cos(baseAng) >= 0 ? 1 : -1;
    if (act) { act.ang = baseAng; act.face = hero.face; }
    hero.archerPoseT = Math.max(hero.archerPoseT, 0.2);
    hero.archerFace = hero.face;
    hero.archerAng = baseAng;
    playSfx("archerBarrage"); // 시위가 빠르게 이어지는 난사 소리
    addFloater("빛화살 난사!", hero.x, hero.y - 124 * SF, 31, "#2ee6a8");
    var volleyHitSet = [];
    var volleyN = barrageCount();
    var volleyOffs = [];
    for (var vi = 0; vi < volleyN; vi++) {
      volleyOffs.push((vi - (volleyN - 1) / 2) * 0.34);
    }
    // 가운데 화살부터 차례로 나가게 |각도| 순으로 정렬 (7발이면 예전과 동일)
    volleyOffs.sort(function (a, b) { return Math.abs(a) - Math.abs(b) || a - b; });
    volleyOffs.forEach(function (off, i) {
      var a2 = baseAng + off;
      basicProjectiles.push({ kind: "starArrow",
        x: hero.x + Math.cos(a2) * 36 * SF, y: cy + Math.sin(a2) * 36 * SF,
        vx: Math.cos(a2) * 800, vy: Math.sin(a2) * 800,
        life: 0, trailT: 0, delay: i * 0.045, hitSet: volleyHitSet,
        traveled: 36 * SF, maxDist: archerArrowRange(jobBalance().skill.range),
        rot: a2, design: currentSlipper });
    });
    return;
  }
  // bomber: 폭탄슬리퍼 5개를 주변에 뿌려 차례로 폭발시킨다.
  // 한 마리는 한 번만 맞는다 (피해 배율 0.55).
  throwBomberHand(0.62); // 뿌리는 순간 손이 빈다
  playSfx("basicBombThrow");
  addFloater("폭탄 뿌리기!", hero.x, hero.y - 124 * SF, 31, "#ff9d3c");
  var bombHitSet = [];
  var startAng = rand(0, Math.PI * 2);
  for (var bi = 0; bi < 5; bi++) {
    var ba = startAng + (bi / 5) * Math.PI * 2 + rand(-0.25, 0.25);
    var br = rand(86, 150) * SF;
    var bx = Math.max(44, Math.min(W - 44, hero.x + Math.cos(ba) * br));
    var by = Math.max(134, Math.min(H - 48, cy + Math.sin(ba) * br * 0.82));
    var landAt = 0.34 + bi * 0.13;
    bombDropFx(bx, by, landAt - 0.3, 0.3, 86 * SF);
    scheduleBlast("starBomber", bx, by, landAt, 0.55, 0,
                  { radius: 96 * SF, hitSet: bombHitSet });
  }
}
function updateBasicAttack(dt) {
  // 예정된 폭발·별비 낙하
  if (pendingBlasts.length) {
    var due = [];
    pendingBlasts = pendingBlasts.filter(function (b) {
      b.t -= dt;
      if (b.t <= 0) { due.push(b); return false; }
      return true;
    });
    due.forEach(explodeBlast);
  }
  basicCd -= dt;
  if (basicCd <= 0 && hero.hitT <= 0) {
    if (fireBasicAttack()) basicCd = basicCooldown();
    else basicCd = 0.12; // 사거리 안에 젤리가 생기면 바로 쏜다
  }
  // 투사체 (화살 관통 / 폭탄 포물선)
  basicProjectiles.forEach(function (p) {
    // 난사 화살은 차례로 나가고, 기다리는 동안 수명·이동 거리가
    // 소모되지 않아 늦게 나간 화살도 사거리가 짧아지지 않는다.
    if (p.delay > 0) { p.delay -= dt; return; }
    p.life += dt;
    if (p.kind === "arrow" || p.kind === "jobArrow" || p.kind === "starArrow") {
      // 사거리(maxDist)만큼만 날아간다: 마지막 프레임은 남은 거리까지만
      // 이동해 사거리 끝 지점에 정확히 닿고, 다음 프레임에 사라진다.
      var remain = p.maxDist - p.traveled;
      if (remain <= 0) { p.spent = true; return; }
      var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
      var move = Math.min(speed * dt, remain);
      p.x += (p.vx / speed) * move;
      p.y += (p.vy / speed) * move;
      p.traveled += move;
      p.trailT -= dt;
      if (!reduced && p.trailT <= 0) {
        p.trailT = 0.03;
        addParticle({ type: Math.random() < 0.3 ? "spark" : "dot",
          x: p.x - p.vx * 0.03 + rand(-4, 4), y: p.y - p.vy * 0.03 + rand(-4, 4),
          vx: rand(-12, 12), vy: rand(6, 30), size: rand(3, 5.5),
          rot: rand(0, 6.28), vr: rand(-6, 6), life: 0, maxLife: rand(0.2, 0.34),
          color: Math.random() < 0.35 ? "#ffffff" : jobDef().color });
      }
      var width = p.kind === "jobArrow"
        ? jobBalance().skill.hitWidth * SF
        : p.kind === "starArrow" ? 34 * SF
        : jobBalance().basic.hitWidth * mods.job.sizeMul * SF;
      aliveMonsters().slice().forEach(function (m) {
        if (p.hitSet.indexOf(m) >= 0) return;
        if (dist(p.x, p.y, m.x, monCenterY(m)) < width + targetBonus(m) * 0.6) {
          p.hitSet.push(m);
          playSfx("arrowHit");
          damageMonster(m, p.kind === "jobArrow" ? "job"
                         : p.kind === "starArrow" ? "star" : "basic",
                        p.x - p.vx * 0.06, p.y - p.vy * 0.06,
                        p.kind === "starArrow" ? 0.7 : 1);
        }
      });
    } else { // bomb: 포물선으로 날아가 착탄 지점에서 폭발
      p.t += dt;
      if (p.t < 0) return; // 직업 스킬 폭탄은 차례로 던져진다
      var bt = Math.min(1, p.t / p.dur);
      p.x = p.sx + (p.tx - p.sx) * bt;
      p.y = p.sy + (p.ty - p.sy) * bt - Math.sin(bt * Math.PI) * 96 * SF;
      p.rot += p.vr * dt;
      p.trailT -= dt;
      if (!reduced && p.trailT <= 0) {
        p.trailT = 0.04;
        addParticle({ type: Math.random() < 0.6 ? "spark" : "dot",
          x: p.x + rand(-6, 6), y: p.y + rand(-6, 6),
          vx: rand(-20, 20), vy: rand(-10, 40), size: rand(4, 7.5),
          rot: rand(0, 6.28), vr: rand(-6, 6), life: 0,
          maxLife: rand(0.22, 0.38), color: Math.random() < 0.4 ? "#ffd23e" : jobDef().color });
      }
      if (bt >= 1) {
        p.life = 99;
        if (p.kind === "jobBomb") {
          explodeBlast({ kind: "jobBomber", x: p.tx, y: p.ty, scale: 1, chain: 0,
                         radius: jobBalance().skill.radius * SF });
        } else {
          explodeBlast({ kind: "bomber", x: p.tx, y: p.ty, scale: 1, chain: mods.job.extra });
        }
      }
    }
  });
  basicProjectiles = basicProjectiles.filter(function (p) {
    // 궁수 화살은 사거리 끝(maxDist)에 닿은 뒤 spent로 사라지고,
    // 폭탄은 기존 수명 그대로다.
    if (p.spent) return false;
    var isArrow = p.kind === "arrow" || p.kind === "jobArrow" || p.kind === "starArrow";
    return (isArrow || p.life < (p.maxLife || 1.1)) &&
           p.x > -60 && p.x < W + 60 && p.y > -80 && p.y < H + 60;
  });
}
function drawBasicProjectile(p) {
  if (p.delay > 0) return; // 아직 나가지 않은 난사 화살
  if (p.kind === "arrow" || p.kind === "jobArrow" || p.kind === "starArrow") {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    // 민트빛 꼬리 빛줄기 (화살 그림 없이 슬리퍼+빛 궤적만 날아간다)
    var tail = ctx.createLinearGradient(-84 * SF, 0, 0, 0);
    tail.addColorStop(0, "rgba(46,230,168,0)");
    tail.addColorStop(1, "rgba(46,230,168,.85)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.ellipse(-42 * SF, 0, 42 * SF, 5.5 * SF, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(217,255,241,.9)";
    ctx.lineWidth = 2 * SF;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-72 * SF, 0);
    ctx.lineTo(8 * SF, 0);
    ctx.stroke();
    ctx.restore();
    // 고른 슬리퍼 디자인이 빙글빙글 돌며 날아간다 (민트 글로우)
    drawSlipperDesign(p.x + Math.cos(p.rot) * 16 * SF,
                      p.y + Math.sin(p.rot) * 16 * SF,
                      (p.kind === "jobArrow" ? 56 : p.kind === "starArrow" ? 52 : 48) * SF,
                      p.rot + (reduced ? 0 : p.life * 13),
                      p.design, "rgba(46,230,168,.95)");
  } else { // bomb: 큰 슬리퍼 + 폭탄 캡 + 심지 불꽃, 그림자는 착탄 지점
    if (p.t < 0) return; // 아직 던져지지 않은 직업 스킬 폭탄
    var bt = Math.min(1, p.t / p.dur);
    var gx = p.sx + (p.tx - p.sx) * bt;
    var gy = p.sy + (p.ty - p.sy) * bt + 26 * SF;
    ctx.fillStyle = "rgba(8,6,18,.32)";
    ctx.beginPath();
    ctx.ellipse(gx, gy, 20 * SF * (1 - bt * 0.3), 6 * SF, 0, 0, Math.PI * 2);
    ctx.fill();
    // 착탄 표시 링 (주황빛)
    ctx.strokeStyle = "rgba(255,157,60,.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(p.tx, p.ty + 26 * SF, 30 * SF * (0.5 + bt * 0.5), 10 * SF * (0.5 + bt * 0.5), 0, 0, Math.PI * 2);
    ctx.stroke();
    // 고른 슬리퍼 디자인이 회전하며 날아가고 주황 글로우가 붙는다
    drawSlipperDesign(p.x, p.y, (p.kind === "jobBomb" ? 60 : 54) * SF, p.rot, p.design, "rgba(255,157,60,.95)");
    // 폭탄 캡 + 심지 불꽃 (슬리퍼와 같이 돈다)
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = "#272136";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2.2 * SF;
    ctx.beginPath();
    ctx.arc(4 * SF, -6 * SF, 13 * SF, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#ffd23e";
    ctx.lineWidth = 2.6 * SF;
    ctx.beginPath();
    ctx.moveTo(8 * SF, -17 * SF);
    ctx.quadraticCurveTo(16 * SF, -25 * SF, 21 * SF, -21 * SF);
    ctx.stroke();
    ctx.fillStyle = "#ffd23e";
    drawStarShape(22 * SF, -21 * SF, (reduced ? 6 : 6 + Math.sin(timeNow * 24) * 2) * SF, timeNow * 8);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath();
    ctx.arc(-1 * SF, -10 * SF, 3.6 * SF, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- HUD ----------
