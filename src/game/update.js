// ============================================================
// src/game/update.js
// 매 프레임 게임 로직 갱신(update): 이동, 스폰, 충돌, 타이머, 무한 성장 구간.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

function update(dt) {
  if (state === "paused") return; // 일시정지: 전부 멈춤
  timeNow += dt;
  transformT += dt;
  ultWingT += dt;
  if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 1.7);
  if (ultTint > 0) ultTint = Math.max(0, ultTint - dt * ultTintDecay);
  // effects always tick so overlays sit over a living scene
  updateEffects(dt);
  if (state === "ending") {
    // 클리어/패배 연출이 끝나면 결과 화면으로
    hero.idleT += dt;
    monsters.forEach(function (m) {
      m.hopT += dt * 5;
      if (m.dying > 0) {
        m.dying -= dt;
        var burstAt = monDef(m).deathSeq ? (m.dyingTotal || 1.2) * 0.22
                     : m.isBoss ? 0.55 : 0.45;
        if (m.dying <= burstAt && !m.burstDone) {
          m.burstDone = true;
          jellyBurst(m.x, monCenterY(m), monDef(m).burst);
          if (m.isBoss) spinBurstFx(m.x, monCenterY(m), bossBurstPalette(m));
        }
        if (m.dying <= 0) m.dead = true;
      }
    });
    monsters = monsters.filter(function (m) { return !m.dead; });
    endingT -= dt;
    if (endingT <= 0) showResult();
    return;
  }
  if (state !== "playing") {
    hero.idleT += dt;
    monsters.forEach(function (m) { m.hopT += dt * 5; });
    return;
  }

  elapsed += dt;
  // 시간 초과: 클리어 전에만 패배 (클리어 후 무한 구간은 시간 제한 없음)
  if (!endless && elapsed >= BALANCE.stageDuration) {
    elapsed = BALANCE.stageDuration;
    updateHud(true);
    endRun("time");
    return;
  }
  var newWave = waveOf(elapsed);
  if (newWave !== wave) {
    wave = newWave;
    spawnTimer = Math.min(spawnTimer, 0.4);
    if (endless) {
      addFloater("WAVE " + wave, W / 2, H * 0.24, 36, "#c4a6ff",
                 currentDungeon === "shoe" ? "슬리퍼들이 조금씩 강해지고 있어!"
                                  : "젤리가 조금씩 강해지고 있어!");
      playSfx("waveUp");
    }
  }
  // 약 30초마다 작은 이벤트
  while (eventIndex < BALANCE.events.length && elapsed >= BALANCE.events[eventIndex].at) {
    fireEvent(BALANCE.events[eventIndex]);
    eventIndex += 1;
  }
  if (endless) {
    // 무한 구간: 이벤트가 돌아가며 반복되고, 보스가 주기적으로 재등장
    if (elapsed >= nextEndlessEventAt) {
      var cycle = [
        { kind: "rush", title: "젤리 러시!", sub: "빠른 젤리가 한쪽에서 몰려와!" },
        { kind: "ring", title: "포위 링!", sub: "젤리가 빙 둘러쌌어. 한쪽을 뚫어!" },
        { kind: "drop", title: "아이템 드롭!", sub: "하트와 코인 주머니, 폭탄이 떨어졌어!" },
        { kind: "ringRush", title: "대포위!", sub: "한 번 더 몰려와. 뚫어내!" }
      ];
      fireEvent(cycle[endlessEventCycle % cycle.length]);
      endlessEventCycle += 1;
      nextEndlessEventAt = elapsed + BALANCE.endlessEventEvery;
    }
    if (!bossAlive() && !(bossRef && bossRef.dying > 0) && elapsed >= nextBossAt) {
      spawnBoss();
    }
  } else if (!bossSpawned && elapsed >= BALANCE.bossAt) {
    spawnBoss(); // 첫 보스 등장 (2:20)
  }
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) { combo = 0; updateHud(true); }
  }

  Object.keys(cooldowns).forEach(function (k) {
    if (cooldowns[k] > 0) cooldowns[k] = Math.max(0, cooldowns[k] - dt);
  });
  updateSkillButtons(false);

  // 착탄 연출(폭발·거대 왕슬리퍼 충격파 등) 타이밍 실행
  if (scheduledFx.length) {
    var dueFx = [];
    scheduledFx = scheduledFx.filter(function (f) {
      f.t -= dt;
      if (f.t <= 0) { dueFx.push(f.fn); return false; }
      return true;
    });
    dueFx.forEach(function (fn) { fn(); });
  }
  // scheduled 땅찍기·필살기 impacts land with their visuals
  // (마법사 필살기는 kind 없이 들어와 기존처럼 ult 피해)
  if (ultHits.length) {
    var due = [];
    ultHits = ultHits.filter(function (h) {
      h.t -= dt;
      if (h.t <= 0) { due.push(h); return false; }
      return true;
    });
    due.forEach(function (h) {
      damageMonster(h.m, h.kind || "ult",
                    h.fromX != null ? h.fromX : hero.x,
                    h.fromY != null ? h.fromY : heroCenterY());
    });
  }

  // ult aura: gentle rising sparkles while the transform wings are out
  if (ultWingT < wingDur) {
    auraSparkT -= dt;
    if (auraSparkT <= 0) {
      auraSparkT = reduced ? 0.3 : 0.11;
      var AP = pal();
      var sparkColors = [AP.star, AP.light, "#ffffff", AP.starPale];
      addParticle({
        type: Math.random() < 0.3 ? "star" : "dot",
        x: hero.x + rand(-40, 40) * SF, y: hero.y - rand(0, 20) * SF,
        vx: rand(-13, 13), vy: rand(-98, -58),
        size: rand(2.5, 5.5), rot: rand(0, 6.28), vr: rand(-4, 4),
        life: 0, maxLife: rand(0.8, 1.1),
        color: sparkColors[Math.floor(Math.random() * sparkColors.length)],
        grav: -0.05
      });
    }
  }

  // hero
  if (hero.invuln > 0) hero.invuln -= dt;
  if (hero.hitT > 0) hero.hitT -= dt;
  if (hero.archerPoseT > 0) hero.archerPoseT -= dt;
  if (hero.warriorPoseT > 0) hero.warriorPoseT -= dt;
  if (hero.magePoseT > 0) hero.magePoseT -= dt;
  if (hero.bomberPoseT > 0) hero.bomberPoseT -= dt;
  updateBomberHand(dt); // 빈손 -> 손에 다시 팝 등장
  if (hero.whirl) {
    hero.whirl.t += dt;
    if (hero.whirl.t >= hero.whirl.dur) {
      // 두 바퀴를 정확히 마치고 시전 시작 방향으로 복귀한다.
      // 마무리 프레임(5)을 잠깐 유지해 평소 자세로 자연스럽게 잇는다.
      var whirlFace = hero.whirl.face;
      hero.whirl = null;
      hero.face = whirlFace;
      hero.warriorPoseT = Math.max(hero.warriorPoseT, 0.12);
      hero.warriorFace = whirlFace;
      hero.warriorAng = whirlFace > 0 ? 0 : Math.PI;
    }
  }
  // manual input (joystick held or WASD) overrides auto *movement* while
  // it lasts; releasing it hands steering straight back to the pilot.
  // Auto skills keep firing either way, and manual skill buttons always work.
  var manual = manualInputActive();
  var autoDriving = autoHunt && !manual;
  var vec;
  if (manual) {
    vec = inputVector();
  } else if (autoDriving) {
    updateAutoMovement(dt);
    vec = autoVec;
  } else {
    vec = { x: 0, y: 0 };
  }
  if (autoHunt) updateAutoSkills(dt);
  // 전사 회전 베기는 돌면서 이동할 수 있다. 준비 동작에서는 조금
  // 느려지고, 회전 중에는 평소의 78% 속도로 움직인다. 이동 방향을
  // 바꿔도 회전 방향은 그대로 두고 몸 기울기만 부드럽게 따라간다.
  var warriorWhirling = currentJob === "warrior" && !!hero.whirl;
  var warriorWindup = currentJob === "warrior" && hero.action &&
                      hero.action.kind === "star" && !hero.action.fired;
  var speedScale = (hero.hitT > 0 ? 0.25
                    : warriorWhirling ? 0.78
                    : warriorWindup ? 0.34
                    : hero.action ? (hero.action.kind === "job" ? 0.5 : 0.12)
                    : 1) *
                   (autoDriving ? 0.88 : 1); // auto runs a touch slower
  var vecMag = Math.sqrt(vec.x * vec.x + vec.y * vec.y);
  hero.moving = vecMag > 0.08 && hero.hitT <= 0 &&
                (!hero.action || warriorWhirling);
  var leanTarget = warriorWhirling
    ? Math.max(-1, Math.min(1, vec.x)) * (reduced ? 0.05 : 0.11) : 0;
  hero.whirlLean += (leanTarget - (hero.whirlLean || 0)) *
                    Math.min(1, dt * 9);
  if (vecMag > 0.01) {
    hero.x += vec.x * HERO_SPEED * jobBalance().speedMul * mods.speedMul * permSpeedMul() * speedScale * dt;
    hero.y += vec.y * HERO_SPEED * jobBalance().speedMul * mods.speedMul * permSpeedMul() * speedScale * dt;
    if (Math.abs(vec.x) > 0.12 && !hero.action && !hero.whirl) {
      hero.face = vec.x > 0 ? 1 : -1;
    }
    hero.walkT += dt;
  } else {
    hero.idleT += dt;
  }
  clampToArena(hero);
  // 발자국 효과: 장착했으면 걸을 때마다 발밑에 모양이 떨어진다
  var footFx = equippedCosmetic("footprint");
  if (footFx && hero.moving && vecMag > 0.25) {
    hero.footT -= dt;
    if (hero.footT <= 0) {
      hero.footT = 0.17;
      hero.footSide = -hero.footSide;
      var perpX = vecMag > 0 ? -vec.y / vecMag : 0;
      var perpY = vecMag > 0 ? vec.x / vecMag : 0;
      addParticle({ type: "footprint", shape: footFx.shape,
        x: hero.x + perpX * hero.footSide * 13 * SF,
        y: hero.y - 2 + perpY * hero.footSide * 6 * SF,
        vx: 0, vy: -14, size: 10 * SF, rot: hero.footSide * 0.22, vr: 0,
        life: 0, maxLife: 0.75, color: footFx.color });
    }
  } else {
    hero.footT = 0;
  }
  // the knob mirrors auto steering so it's clear who's driving
  if (autoDriving) moveKnob(vec.x * 34, vec.y * 34);
  else if (!joy.active) moveKnob(0, 0);

  if (hero.action) {
    var act = hero.action;
    act.t += dt;
    var skill = skillDef(act.kind);
    if (act.kind === "spin" && !act.fired && !reduced) {
      act.trailT -= dt;
      if (act.trailT <= 0) {
        // modest swirl while spinning; the slam itself carries the burst
        act.trailT = 0.045;
        var ta = timeNow * 16 + rand(-0.4, 0.4);
        var starTrail = Math.floor(timeNow / 0.045) % 2 === 0;
        addParticle({
          type: starTrail ? "star" : "dot",
          x: hero.x + Math.cos(ta) * 40 * SF,
          y: heroCenterY() + Math.sin(ta) * 26 * SF,
          vx: -Math.sin(ta) * 80, vy: rand(-12, 24),
          size: starTrail ? rand(7, 11) : rand(2.5, 4.5),
          rot: rand(0, 6.28), vr: rand(-7, 7),
          life: 0, maxLife: rand(0.24, 0.36),
          color: currentJob === "mage"
            ? (starTrail ? pal().star : pal().light)
            : (starTrail ? jobDef().color : "#ffffff")
        });
      }
    }
    if (act.kind === "ult" && !act.fired && currentJob !== "mage" && !reduced) {
      // 필살기 시전 중 직업 색 빛가루가 주인공 주위로 솟구친다
      act.trailT -= dt;
      if (act.trailT <= 0) {
        act.trailT = 0.04;
        var ua = rand(0, Math.PI * 2);
        addParticle({
          type: Math.random() < 0.45 ? "star" : "spark",
          x: hero.x + Math.cos(ua) * rand(24, 52) * SF,
          y: hero.y - rand(0, 18) * SF,
          vx: Math.cos(ua) * 26, vy: rand(-190, -120),
          size: rand(6, 11) * SF, rot: rand(0, 6.28), vr: rand(-8, 8),
          life: 0, maxLife: rand(0.35, 0.55),
          color: Math.random() < 0.35 ? "#ffffff" : jobDef().color, grav: 0.08
        });
      }
    }
    if (!act.fired && act.t >= skill.fireAt) {
      act.fired = true;
      fireSkill(act.kind, act.target);
    }
    if (act.t >= skill.dur) hero.action = null;
  }

  if (spawnPause > 0) spawnPause -= dt;
  // 황금 젤리 보너스: 모든 던전에 가끔 등장해 도망간다
  goldTimer -= dt;
  if (goldTimer <= 0) {
    goldTimer = rand(34, 52);
    if (!aliveMonsters().some(function (m) { return m.type === "gold"; })) {
      var gm2 = spawnMonster("gold");
      addFloater("황금 젤리 등장!", gm2.x, gm2.y - 86 * SF, 28, "#ffd23e", "잡으면 코인 대량!");
      playSfx("waveUp");
    }
  }

  // spawning (paused briefly during the boss entrance).
  // 밀도는 balance.ts density 표를 따른다. 보스전에는 일반 젤리가 얇아진다.
  spawnTimer -= dt;
  if (spawnTimer <= 0 && spawnPause <= 0) {
    var density = densityAt(elapsed, endless);
    var cap = density.cap + (bossAlive() ? 1 : 0);
    if (aliveMonsters().length < cap) {
      spawnMonster();
      if (wave >= 4 && !bossAlive() && aliveMonsters().length < cap && Math.random() < 0.4) spawnMonster();
    }
    spawnTimer = density.interval * rand(0.8, 1.2);
  } else if (spawnTimer <= 0) {
    spawnTimer = 0.25; // hold while the boss makes its entrance
  }

  // monsters
  monsters.forEach(function (m) {
    if (m.dead) return;
    if (m.spawnT < 1) m.spawnT = Math.min(1, m.spawnT + dt / (m.isBoss ? 0.8 : 0.35));
    if (m.hitT > 0) m.hitT -= dt;
    if (m.isBoss && m.touchCd > 0) m.touchCd -= dt;
    if (m.stun > 0) m.stun -= dt;
    if (m.pauseT > 0) m.pauseT -= dt;
    // knockback slide
    m.x += m.kx * dt;
    m.y += m.ky * dt;
    var decay = Math.pow(0.0018, dt); // fast settle
    m.kx *= decay; m.ky *= decay;
    if (m.dying > 0) {
      m.dying -= dt;
      var burstAt = monDef(m).deathSeq ? (m.dyingTotal || 1.2) * 0.22
                   : m.isBoss ? 0.55 : 0.45;
      if (m.dying <= burstAt && !m.burstDone) {
        m.burstDone = true;
        jellyBurst(m.x, monCenterY(m), monDef(m).burst);
        if (m.isBoss) spinBurstFx(m.x, monCenterY(m), bossBurstPalette(m));
      }
      if (m.dying <= 0) m.dead = true;
      clampToArena(m);
      return;
    }
    if (m.isBoss) {
      updateBoss(m, dt);
    } else if (m.type === "spit" && m.spitT > 0) {
      // puff -> spit -> return, standing still (knockback still slides it)
      var spitElapsed = SPIT_ANIM_T - m.spitT;
      m.spitT -= dt;
      m.face = hero.x >= m.x ? 1 : -1;
      if (!m.spitFired && spitElapsed + dt >= SPIT_FIRE_AT) {
        m.spitFired = true;
        fireSpitBlob(m);
      }
      if (m.spitT <= 0) { m.spitT = 0; m.spitCd = SPIT_COOLDOWN * rand(0.9, 1.1); }
    } else if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x, dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      m.face = dx >= 0 ? 1 : -1;
      if (m.type === "spit") {
        // keep its distance, strafe slowly, and spit on a timer
        var want = SPIT_RANGE * SF;
        if (d > want + 18) {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        } else if (d < want - 30) {
          m.x -= (dx / d) * m.speed * 0.82 * dt;
          m.y -= (dy / d) * m.speed * 0.82 * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        } else {
          m.x += (-dy / d) * m.orbitDir * m.speed * 0.34 * dt;
          m.y += (dx / d) * m.orbitDir * m.speed * 0.34 * dt;
          m.hopT += dt * 2.6;
        }
        if (m.spawnT >= 1 && d < 345 * SF) {
          m.spitCd -= dt;
          if (m.spitCd <= 0 && d > 104 * SF) {
            m.spitT = SPIT_ANIM_T;
            m.spitFired = false;
          }
        }
      } else if (m.type === "gold") {
        // 플레이어 반대쪽으로 도망, 9초 지나면 사라진다
        m.lifeT += dt;
        m.face = dx >= 0 ? -1 : 1;
        m.x -= (dx / d) * m.speed * dt;
        m.y -= (dy / d) * m.speed * dt;
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        if (m.lifeT > 9) {
          m.dead = true;
          ringFx(m.x, monCenterY(m), "rgba(255,210,62,.8)");
          addFloater("황금 젤리가 도망갔어!", m.x, monCenterY(m) - 52 * SF, 24, "#ffd23e");
        }
      } else if (m.type === "boom") {
        // 가까이 오면 멈춰서 부풀다 폭발 (경고 링은 drawMonster)
        if (m.fuseT > 0) {
          m.fuseT += dt;
          if (m.fuseT >= 0.85) explodeBoom(m);
        } else if (d < 92 * SF) {
          m.fuseT = 0.0001;
          playSfx("blip");
        } else {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        }
      } else if (m.type === "heel") {
        // 가까이 오면 굽 찌르기 준비(멈춰서 예고) -> 플레이어 쪽으로 돌진
        m.dashCd -= dt;
        if (m.heelPhase === 1) {
          m.heelT -= dt;
          m.face = hero.x >= m.x ? 1 : -1;
          if (m.heelT <= 0) {
            m.heelPhase = 2; m.heelT = 0.38;
            var hd = Math.sqrt(dx * dx + dy * dy) || 1;
            m.dashDx = dx / hd; m.dashDy = dy / hd;
            playSfx("blip");
          }
        } else if (m.heelPhase === 2) {
          m.heelT -= dt;
          m.x += m.dashDx * m.speed * 4.4 * dt;
          m.y += m.dashDy * m.speed * 4.4 * dt;
          m.face = m.dashDx >= 0 ? 1 : -1;
          if (m.heelT <= 0) {
            m.heelPhase = 0; m.dashCd = rand(2.6, 3.8); m.pauseT = 0.35;
          }
        } else {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
          if (m.dashCd <= 0 && d < 265 * SF && d > 86 * SF && m.spawnT >= 1) {
            m.heelPhase = 1; m.heelT = 0.45;
            addFloater("!", m.x, monCenterY(m) - 56 * SF, 30, "#ff8fab");
          }
        }
      } else if (m.type === "zombie") {
        // 비틀거리며 느리게, 가끔 짧게 돌진
        m.dashCd -= dt;
        if (m.dashT > 0) {
          m.dashT -= dt;
          m.x += (dx / d) * m.speed * 3.1 * dt;
          m.y += (dy / d) * m.speed * 3.1 * dt;
        } else {
          var wob = Math.sin(timeNow * 2.2 + m.wobbleSeed) * 0.55;
          m.x += ((dx / d) + (-dy / d) * wob) * m.speed * dt;
          m.y += ((dy / d) + (dx / d) * wob) * m.speed * dt;
          if (m.dashCd <= 0 && d < 240 * SF && d > 70 * SF) {
            m.dashT = 0.42; m.dashCd = rand(3.2, 5.2);
          }
        }
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
      } else {
        m.x += (dx / d) * m.speed * dt;
        m.y += (dy / d) * m.speed * dt;
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
      }
    }
    clampToArena(m);
    // touch damage (the airborne boss only hurts on landing)
    var touchR = monDef(m).touchR * SF * bossCapScale(m);
    var airborne = m.isBoss && m.mode === "leap";
    if (!airborne && m.mode !== "entrance" && m.type !== "gold" &&
        !(m.type === "boom" && m.fuseT > 0) && !(m.isBoss && m.touchCd > 0) &&
        dist(hero.x, heroCenterY(), m.x, monCenterY(m)) < touchR) {
      heroTakeDamage(m);
    }
  });
  // gentle separation so jellies don't stack into one blob
  var alive = aliveMonsters();
  for (var i = 0; i < alive.length; i++) {
    for (var j = i + 1; j < alive.length; j++) {
      var a = alive[i], b = alive[j];
      var sx = b.x - a.x, sy = b.y - a.y;
      var sd = Math.sqrt(sx * sx + sy * sy);
      var sepR = Math.max(monDef(a).sepR * bossCapScale(a),
                          monDef(b).sepR * bossCapScale(b)) * SF;
      if (sd > 0.01 && sd < sepR) {
        var push = (sepR - sd) / sd * 0.5 * Math.min(1, dt * 8);
        var aw = a.isBoss ? 0.12 : (a.type === "tank" || a.type === "ugg") ? 0.35 : 1;
        var bw2 = b.isBoss ? 0.12 : (b.type === "tank" || b.type === "ugg") ? 0.35 : 1;
        a.x -= sx * push * aw; a.y -= sy * push * 0.7 * aw;
        b.x += sx * push * bw2; b.y += sy * push * 0.7 * bw2;
      }
    }
  }
  monsters = monsters.filter(function (m) { return !m.dead; });
  if (bossRef && bossRef.dead) { bossRef = null; updateBossBar(); }

  // projectiles (slight homing toward the locked target)
  projectiles.forEach(function (p) {
    p.life += dt;
    if (p.target && !p.target.dead && p.target.dying <= 0) {
      var dx = p.target.x - p.x, dy = monCenterY(p.target) - p.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var steer = p.kind === "star" ? 5.2 : 7.5;
      p.vx += ((dx / d) * p.speed - p.vx) * Math.min(1, steer * dt);
      p.vy += ((dy / d) * p.speed - p.vy) * Math.min(1, steer * dt);
      var vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
      p.vx = (p.vx / vl) * p.speed;
      p.vy = (p.vy / vl) * p.speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trailT -= dt;
    if (!reduced && p.trailT <= 0) {
      // sparse, small, short-lived trail so normal play stays clean
      p.trailT = p.kind === "star" ? 0.055 : 0.06;
      addParticle({
        type: p.kind === "star" ? "star" : "dot",
        x: p.x + rand(-4, 4), y: p.y + rand(-4, 4),
        vx: -p.vx * 0.06 + rand(-16, 16), vy: rand(10, 36),
        size: p.kind === "star" ? rand(5, 9) : rand(3, 5.5),
        rot: rand(0, 6.28), vr: rand(-6, 6),
        life: 0, maxLife: rand(0.2, 0.32),
        color: p.kind === "star" ? pal().star : pal().light
      });
    }
    var hit = null;
    aliveMonsters().forEach(function (m) {
      if (hit) return;
      if (dist(p.x, p.y, m.x, monCenterY(m)) < 40 * SF + targetBonus(m)) hit = m;
    });
    if (hit) {
      p.life = 99;
      damageMonster(hit, p.kind, p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    }
  });
  projectiles = projectiles.filter(function (p) {
    return p.life < 2.2 && p.x > -50 && p.x < W + 50 && p.y > -50 && p.y < H + 50;
  });

  updateSlippers(dt);
  updateBasicAttack(dt); // 직업 기본 공격 (자동)
  updatePickups(dt);

  // enemy jelly blobs: straight flight, one heart on contact
  enemyProjectiles.forEach(function (p) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trailT -= dt;
    if (!reduced && p.trailT <= 0) {
      p.trailT = 0.07;
      addParticle({
        type: "dot", x: p.x + rand(-3, 3), y: p.y + rand(2, 8),
        vx: -p.vx * 0.05, vy: rand(14, 34),
        size: rand(2.5, 4.5), rot: 0, vr: 0,
        life: 0, maxLife: rand(0.22, 0.34), color: "#ff9ec7"
      });
    }
    if (dist(p.x, p.y, hero.x, heroCenterY()) < 34 * SF) {
      p.life = 99;
      playSfx("spitSplat");
      jellyBurst(p.x, p.y, MONSTER_TYPES.spit.burst);
      heroTakeDamage(p.source, true); // respects invulnerability + spin i-frames
    }
  });
  enemyProjectiles = enemyProjectiles.filter(function (p) {
    return p.life < 2.8 && p.x > -60 && p.x < W + 60 && p.y > -60 && p.y < H + 60;
  });

  if (shake > 0) shake = Math.max(0, shake - dt * 26);
  if (flashRed > 0) flashRed = Math.max(0, flashRed - dt * 2.4);
  vignette.style.opacity = flashRed.toFixed(3);
  updateHud(false);
}

function updateEffects(dt) {
  particles.forEach(function (p) {
    p.life += dt;
    if (p.life < 0) return;
    if (p.follow && hero) { p.x = hero.x; p.y = heroCenterY(); }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.type === "star" || p.type === "shard" || p.type === "jelly" || p.type === "dot" || p.type === "spark" ||
        p.type === "fallstar" || p.type === "comet" || p.type === "crescent" || p.type === "heart") {
      p.vy += 340 * (p.grav === undefined ? 1 : p.grav) * dt;
      p.vx *= Math.pow(0.12, dt);
    }
    p.rot += p.vr * dt;
  });
  particles = particles.filter(function (p) { return p.life < p.maxLife; });
  floaters.forEach(function (f) { f.life += dt; });
  floaters = floaters.filter(function (f) { return f.life < f.maxLife; });
}

// ---------- drawing ----------
