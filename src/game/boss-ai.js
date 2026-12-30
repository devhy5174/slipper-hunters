// ============================================================
// src/game/boss-ai.js
// 보스 패턴 AI: 젤리왕/여왕, 용, 해적, 좀비왕, 왕슬리퍼, 자폭 젤리 폭발.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

function fireSpitBlob(m) {
  // aim at where the hero is now (no homing: sidestepping dodges it)
  var sx = m.x + m.face * 30 * SF;
  var sy = monCenterY(m) - 2 * SF;
  var tx = hero.x, ty = heroCenterY();
  var dx = tx - sx, dy = ty - sy;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  enemyProjectiles.push({
    x: sx, y: sy,
    vx: (dx / len) * SPIT_PROJ_SPEED, vy: (dy / len) * SPIT_PROJ_SPEED,
    life: 0, trailT: 0, source: m
  });
  playSfx("spitShoot");
}

var BOSS_CROUCH_T = 0.75, BOSS_LEAP_T = 0.62, BOSS_LAND_T = 0.6;
function bossLandingRadius() { return 92 * SF; }

function fireQueenBlobs(m) {
  // three pink blobs in a spread toward the hero (no homing: sidestep
  // between them). One heart each, invulnerability respected on contact.
  var sx = m.x + m.face * 38 * SF;
  var sy = monCenterY(m) - 4 * SF;
  var base = Math.atan2(heroCenterY() - sy, hero.x - sx);
  [-0.24, 0, 0.24].forEach(function (off, i) {
    var a = base + off;
    var sp = QUEEN_BLOB_SPEED * (i === 1 ? 1.06 : 0.96);
    enemyProjectiles.push({
      x: sx, y: sy,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0, trailT: 0, source: m, queen: true
    });
  });
  playSfx("queenThrow");
}
function queenSummon(m) {
  // 2-3 small jellies pop in beside her, capped so the arena never floods
  var cap = densityAt(elapsed, endless).cap + 3;
  var room = cap - aliveMonsters().length;
  var count = Math.min(room, Math.random() < 0.5 ? 2 : 3);
  if (count <= 0) return;
  var spots = [[-78, 26], [78, 26], [0, 64]];
  for (var i = 0; i < count; i++) {
    var type = i === 1 ? "spit" : "normal"; // one pink spitter among the small ones
    if (type === "spit" &&
        aliveMonsters().filter(function (o) { return o.type === "spit"; }).length >= SPITTER_CAP) {
      type = "normal";
    }
    var minion = createMonster(type, m.x + spots[i][0] * SF, m.y + spots[i][1] * SF);
    clampToArena(minion);
    ringFx(minion.x, minion.y - 6, "rgba(255,158,199,.95)");
  }
  ringFx(m.x, m.y - 6, "rgba(255,158,199,.95)");
  addFloater("작은 젤리들아, 와라!", m.x, m.y - 128 * SF, 24, "#ff9ec7");
  playSfx("queenSummon");
}
function explodeBoom(m) {
  // 자폭 젤리 폭발: 경고 링 안에서 맞으면 하트 1개. 처치 보상은 없음.
  m.dead = true;
  jellyBurst(m.x, monCenterY(m), monDef(m).burst);
  ringFx(m.x, monCenterY(m), "rgba(255,77,109,.95)");
  shockwaveFx(m.x, m.y - 2, 96 * SF);
  playSfx("bossLand");
  if (!reduced) shake = Math.max(shake, 7);
  addFloater("펑!", m.x, monCenterY(m) - 54 * SF, 34, "#ff8fab");
  if (dist(hero.x, hero.y, m.x, m.y) <= 96 * SF) heroTakeDamage(m, true);
}
function dragonFire(m) {
  // 부채꼴 불 뿜기: 예고 각도 안에서 맞으면 하트 1개
  var ang = m.fireAng;
  for (var i = 0; i < 26; i++) {
    var a = ang + rand(-0.42, 0.42);
    var sp = rand(240, 430) * SF;
    addParticle({ type: "dot", x: m.x + m.face * 34 * SF, y: monCenterY(m),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      size: rand(5, 11), rot: 0, vr: 0, life: 0, maxLife: rand(0.35, 0.6),
      color: ["#ff7a1a", "#ffb703", "#ff4d6d", "#fff3b0"][i % 4], grav: 0 });
  }
  playSfx("bossLeap");
  var d = dist(hero.x, heroCenterY(), m.x, monCenterY(m));
  var ha = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
  var diff = ha - ang;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (d <= 300 * SF && Math.abs(diff) <= 0.46) heroTakeDamage(m, true);
}
function pirateCannon(m) {
  var sx = m.x + m.face * 52 * SF, sy = monCenterY(m) + 6 * SF;
  var base = Math.atan2(heroCenterY() - sy, hero.x - sx);
  [-0.16, 0, 0.16].forEach(function (off) {
    var a = base + off;
    enemyProjectiles.push({ x: sx, y: sy,
      vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
      life: 0, trailT: 0, source: m, cannon: true });
  });
  ringFx(sx, sy, "rgba(255,210,62,.95)");
  playSfx("bossLand");
}
function zombiekingSummon(m) {
  var cap = densityAt(elapsed, endless).cap + 4;
  var room = cap - aliveMonsters().length;
  var count = Math.min(room, 3);
  if (count <= 0) return;
  var spots = [[-84, 30], [84, 30], [0, 70]];
  for (var i = 0; i < count; i++) {
    var minion = createMonster("zombie", m.x + spots[i][0] * SF, m.y + spots[i][1] * SF);
    clampToArena(minion);
    ringFx(minion.x, minion.y - 6, "rgba(132,204,22,.95)");
  }
  addFloater("일어나라, 좀비 젤리들!", m.x, m.y - 132 * SF, 24, "#bef264");
  playSfx("queenSummon");
}
function updatePatternBoss(m, dt) {
  // 용/해적/좀비왕 공통: 다가오다 멈춰서 패턴 예고 -> 발동
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) { m.mode = "chase"; m.modeT = 0; }
    return;
  }
  if (m.mode === "pattern") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.bossKind === "dragon" && m.modeT < 0.55) {
      m.fireAng = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
    }
    if (!m.patternFired && m.modeT >= 0.72) {
      m.patternFired = true;
      if (m.bossKind === "dragon") dragonFire(m);
      else if (m.bossKind === "pirate") pirateCannon(m);
      else zombiekingSummon(m);
    }
    if (m.modeT >= 1.15) {
      m.mode = "chase"; m.modeT = 0;
      m.patternCd = m.bossKind === "zombieking" ? rand(8, 10) : rand(3.6, 4.6);
    }
    return;
  }
  var dx = hero.x - m.x, dy = hero.y - m.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  m.face = dx >= 0 ? 1 : -1;
  if (m.stun <= 0 && m.pauseT <= 0) {
    var want = (m.bossKind === "zombieking" ? 120 : 215) * SF;
    if (d > want + 20) {
      m.x += (dx / d) * m.speed * 1.25 * dt;
      m.y += (dy / d) * m.speed * 1.25 * dt;
    } else if (d < want - 46) {
      m.x -= (dx / d) * m.speed * 0.8 * dt;
      m.y -= (dy / d) * m.speed * 0.8 * dt;
    } else {
      m.x += (-dy / d) * m.orbitDir * m.speed * 0.4 * dt;
      m.y += (dx / d) * m.orbitDir * m.speed * 0.4 * dt;
    }
    m.hopT += dt * 3.2;
  }
  m.patternCd -= dt;
  if (m.patternCd <= 0 && d < 460 * SF) {
    m.mode = "pattern"; m.modeT = 0; m.patternFired = false;
    m.fireAng = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
  }
}
function updateQueen(m, dt) {
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) { m.mode = "chase"; m.modeT = 0; }
    return;
  }
  if (m.mode === "throw") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (!m.throwFired && m.modeT >= QUEEN_THROW_FIRE_AT) {
      m.throwFired = true;
      fireQueenBlobs(m);
    }
    if (m.modeT >= QUEEN_THROW_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.throwCd = QUEEN_THROW_CD * rand(0.9, 1.1);
    }
    return;
  }
  if (m.mode === "summon") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (!m.summonFired && m.modeT >= QUEEN_SUMMON_FIRE_AT) {
      m.summonFired = true;
      queenSummon(m);
    }
    if (m.modeT >= QUEEN_SUMMON_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.summonCd = QUEEN_SUMMON_CD;
    }
    return;
  }
  // chase: hop toward the hero but keep a mid distance, strafing slowly
  var dx = hero.x - m.x, dy = hero.y - m.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  m.face = dx >= 0 ? 1 : -1;
  if (m.stun <= 0 && m.pauseT <= 0) {
    var want = QUEEN_RANGE * SF;
    if (d > want + 24) {
      var chaseSp = m.speed * (d > 340 * SF ? 1.5 : 1.18);
      m.x += (dx / d) * chaseSp * dt;
      m.y += (dy / d) * chaseSp * dt;
      m.hopT += dt * 3.4;
    } else if (d < want - 38) {
      m.x -= (dx / d) * m.speed * 0.92 * dt;
      m.y -= (dy / d) * m.speed * 0.92 * dt;
      m.hopT += dt * 3.4;
    } else {
      m.x += (-dy / d) * m.orbitDir * m.speed * 0.42 * dt;
      m.y += (dx / d) * m.orbitDir * m.speed * 0.42 * dt;
      m.hopT += dt * 2.8;
    }
  }
  m.throwCd -= dt;
  m.summonCd -= dt;
  if (m.summonCd <= 0) {
    if (aliveMonsters().length < densityAt(elapsed, endless).cap + 3) {
      m.mode = "summon";
      m.modeT = 0;
      m.summonFired = false;
    } else {
      m.summonCd = 2; // arena full: try again shortly
    }
  } else if (m.throwCd <= 0 && d < 410 * SF) {
    m.mode = "throw";
    m.modeT = 0;
    m.throwFired = false;
  }
}

// 왕슬리퍼: 높이 점프해 플레이어 위치로 내려찍기(착지 링 예고)와
// 회전 돌진(돌진 방향 예고)을 번갈아 쓴다.
function updateKingSlipper(m, dt) {
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) { m.mode = "chase"; m.modeT = 0; m.jumpCd = 2.4; }
    return;
  }
  if (m.mode === "chase") {
    if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x, dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 81 * SF) {
        m.x += (dx / d) * m.speed * 1.18 * dt;
        m.y += (dy / d) * m.speed * 1.18 * dt;
      }
      m.face = dx >= 0 ? 1 : -1;
      m.hopT += dt * 3.4;
    }
    m.jumpCd -= dt;
    if (m.jumpCd <= 0) {
      if (m.patternKind === "spin") {
        m.mode = "spinPrep"; m.modeT = 0; m.landLocked = false;
        var sd = Math.sqrt((hero.x - m.x) * (hero.x - m.x) +
                           (hero.y - m.y) * (hero.y - m.y)) || 1;
        m.dashDx = (hero.x - m.x) / sd; m.dashDy = (hero.y - m.y) / sd;
      } else {
        m.mode = "crouch"; m.modeT = 0; m.landLocked = false;
        m.landX = hero.x; m.landY = hero.y;
      }
    }
    return;
  }
  if (m.mode === "crouch") {
    // 내려찍기 예고: 착지 링이 잠깐 따라오다 고정된다 (피할 시간 보장)
    if (m.modeT < 0.32) { m.landX = hero.x; m.landY = hero.y; }
    else m.landLocked = true;
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.modeT >= 0.85) {
      m.mode = "leap"; m.modeT = 0;
      playSfx("bossLeap");
      m.fromX = m.x; m.fromY = m.y; m.kx = 0; m.ky = 0;
      var lx = m.landX - m.x, ly = m.landY - m.y;
      var ld = Math.sqrt(lx * lx + ly * ly);
      var maxLeap = 330 * SF;
      if (ld > maxLeap) {
        m.landX = m.x + (lx / ld) * maxLeap;
        m.landY = m.y + (ly / ld) * maxLeap;
      }
      m.landX = Math.max(Math.min(W * 0.30, 84),
                         Math.min(W - Math.min(W * 0.30, 84), m.landX));
      m.landY = Math.max(Math.min(H * 0.30, 188), Math.min(H - 40, m.landY));
    }
    return;
  }
  if (m.mode === "leap") {
    var t = Math.min(1, m.modeT / 0.66);
    var ease = t * t * (3 - 2 * t);
    m.x = m.fromX + (m.landX - m.fromX) * ease;
    m.y = m.fromY + (m.landY - m.fromY) * ease;
    m.airH = Math.sin(t * Math.PI) * 175 * SF; // 높이 점프
    m.face = m.landX >= m.fromX ? 1 : -1;
    if (t >= 1) {
      m.mode = "land"; m.modeT = 0; m.airH = 0;
      m.x = m.landX; m.y = m.landY;
      playSfx("bossLand");
      shockwaveFx(m.x, m.y - 2, bossLandingRadius() + 14 * SF);
      ringFx(m.x, m.y - 2, "rgba(255,210,62,.95)");
      if (!reduced) shake = Math.max(shake, 10);
      addFloater("쿵!", m.x, m.y - 140 * SF, 32, "#ffd23e");
      if (dist(hero.x, hero.y, m.x, m.y) <= bossLandingRadius() + 8 * SF) {
        heroTakeDamage(m);
      }
    }
    return;
  }
  if (m.mode === "land") {
    if (m.modeT >= 0.65) {
      m.mode = "chase"; m.modeT = 0;
      m.patternKind = "spin"; m.jumpCd = rand(2.0, 2.6);
    }
    return;
  }
  if (m.mode === "spinPrep") {
    // 회전 돌진 예고: 방향이 잠깐 따라오다 고정된다
    if (m.modeT < 0.3) {
      var pd = Math.sqrt((hero.x - m.x) * (hero.x - m.x) +
                         (hero.y - m.y) * (hero.y - m.y)) || 1;
      m.dashDx = (hero.x - m.x) / pd; m.dashDy = (hero.y - m.y) / pd;
    } else m.landLocked = true;
    m.face = m.dashDx >= 0 ? 1 : -1;
    m.spinRot += dt * 6;
    if (m.modeT >= 0.6) {
      m.mode = "spin"; m.modeT = 0;
      playSfx("bossLeap");
    }
    return;
  }
  if (m.mode === "spin") {
    m.spinRot += dt * 15;
    m.x += m.dashDx * 315 * SF * dt;
    m.y += m.dashDy * 315 * SF * dt;
    m.face = m.dashDx >= 0 ? 1 : -1;
    if (m.modeT >= 0.85) {
      m.mode = "chase"; m.modeT = 0; m.spinRot = 0;
      m.patternKind = "slam"; m.jumpCd = rand(2.4, 3.0);
    }
  }
}

function updateBoss(m, dt) {
  if (m.bossKind === "queen") { updateQueen(m, dt); return; }
  if (m.bossKind === "kingslipper") { updateKingSlipper(m, dt); return; }
  if (m.bossKind !== "king") { updatePatternBoss(m, dt); return; }
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) { m.mode = "chase"; m.modeT = 0; }
    return;
  }
  if (m.mode === "chase") {
    if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x, dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 75 * SF) {
        m.x += (dx / d) * m.speed * dt;
        m.y += (dy / d) * m.speed * dt;
      }
      m.face = dx >= 0 ? 1 : -1;
      m.hopT += dt * 3.4;
    }
    m.jumpCd -= dt;
    if (m.jumpCd <= 0) {
      m.mode = "crouch";
      m.modeT = 0;
      m.landLocked = false;
      m.landX = hero.x;
      m.landY = hero.y;
    }
    return;
  }
  if (m.mode === "crouch") {
    // telegraph: the ring tracks briefly, then locks so the hero can
    // run out of it before the leap (fair dodge window)
    if (m.modeT < 0.3) {
      m.landX = hero.x;
      m.landY = hero.y;
    } else {
      m.landLocked = true;
    }
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.modeT >= BOSS_CROUCH_T) {
      m.mode = "leap";
      m.modeT = 0;
      playSfx("bossLeap");
      m.fromX = m.x;
      m.fromY = m.y;
      m.kx = 0; m.ky = 0;
      // cap leap distance so the boss doesn't teleport across the arena
      var lx = m.landX - m.x, ly = m.landY - m.y;
      var ld = Math.sqrt(lx * lx + ly * ly);
      var maxLeap = 300 * SF;
      if (ld > maxLeap) {
        m.landX = m.x + (lx / ld) * maxLeap;
        m.landY = m.y + (ly / ld) * maxLeap;
      }
      m.landX = Math.max(Math.min(W * 0.30, 84),
                         Math.min(W - Math.min(W * 0.30, 84), m.landX));
      m.landY = Math.max(Math.min(H * 0.30, 188), Math.min(H - 40, m.landY));
    }
    return;
  }
  if (m.mode === "leap") {
    var t = Math.min(1, m.modeT / BOSS_LEAP_T);
    var ease = t * t * (3 - 2 * t);
    m.x = m.fromX + (m.landX - m.fromX) * ease;
    m.y = m.fromY + (m.landY - m.fromY) * ease;
    m.airH = Math.sin(t * Math.PI) * 118 * SF;
    m.face = m.landX >= m.fromX ? 1 : -1;
    if (t >= 1) {
      m.mode = "land";
      m.modeT = 0;
      m.airH = 0;
      m.x = m.landX;
      m.y = m.landY;
      playSfx("bossLand");
      shockwaveFx(m.x, m.y - 2, bossLandingRadius());
      ringFx(m.x, m.y - 2, "rgba(255,77,109,.9)");
      if (!reduced) shake = Math.max(shake, 9);
      addFloater("쿵!", m.x, m.y - 128 * SF, 30, "#ff8fab");
      if (dist(hero.x, hero.y, m.x, m.y) <= bossLandingRadius()) {
        heroTakeDamage(m); // respects invulnerability + spin i-frames
      }
    }
    return;
  }
  if (m.mode === "land") {
    if (m.modeT >= BOSS_LAND_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.jumpCd = rand(3.6, 4.4);
    }
  }
}
