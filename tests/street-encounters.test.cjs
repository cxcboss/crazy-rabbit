// PLAYWRIGHT_MODULE=/absolute/path/to/playwright node --test tests/street-encounters.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const trial = process.env.TRIAL_URL || pathToFileURL(path.join(__dirname, '..', 'rabbit_game.html')).href;

test('trial menu, four cage routes, counterattacks, timed powers and vehicles', { timeout: 65000 }, async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(trial);
    await page.locator('#btnEndless').tap();
    assert.deepEqual(await page.locator('#briefCard [data-m]').evaluateAll(items => items.map(item => [item.dataset.m, item.disabled])),
      [['0', false], ['2', false], ['3', false], ['1', false]]);
    await page.locator('#bX').tap();
    await page.locator('#btnStory').tap();
    for (const map of [0, 2, 3, 1]) {
      await page.locator(`#mapTabs [data-m="${map}"]`).tap();
      assert.equal(await page.locator('#path .node:not(.lock)').count(), 6);
    }
    await page.locator('#path .node.boss').scrollIntoViewIfNeeded();
    await page.locator('#path .node.boss').tap();
    assert.match(await page.locator('#briefCard h3').textContent(), /^4-6 /);
    await page.locator('#bX').tap();
    await page.evaluate(() => enterMenu('home'));
    await page.locator('#btnSkill').tap();
    await page.locator('#sList [data-id="quake"]').tap();
    await page.locator('#tabUp').tap();
    const wallet = await page.evaluate(() => SAVE.carrots);
    await page.locator('#sList [data-id="ear"]').tap();
    assert.deepEqual(await page.evaluate(() => [SAVE.up.ear, SAVE.carrots, SAVE.skill, $('hCarrot').textContent]), [1, wallet, 'quake', '∞']);
    await page.evaluate(() => enterMenu('home'));
    await page.locator('#btnEndless').tap();
    await page.locator('#briefCard [data-m="0"]').tap();
    await page.locator('#helpClose').tap();
    await page.locator('#shoveBtn').tap();
    assert.ok(await page.evaluate(() => rabbit.shoveCD > 0));

    // Deterministic interactions use the same gameplay functions as the frame loop.
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    const checks = await page.evaluate(() => {
      const out = [];
      const require = (condition, label) => {
        if (!condition) throw Error(label);
        out.push(label);
      };
      function step(fn, seconds) {
        for (let i = 0; i < Math.ceil(seconds * 60); i++) fn(1 / 60);
      }
      function fresh() {
        startEndless(0);
        paused = cardOpen = false;
        RUN.grace = 0; spawnT = 10000;
        people = []; shake = hitstop = 0;
      }
      function cageOf(kind) {
        return [...cages.values()].find(cage => cage.style.kind === kind && cage.row >= 0);
      }
      function place(x, y) {
        Street.free(x, y, BODY_CLEARANCE, rabbit);
        rabbit.vx = rabbit.vy = 0;
      }
      function face(target) {
        rabbit.yaw = Math.atan2(target.x - rabbit.x, target.y - rabbit.y);
        releaseControls();
      }
      function shove(target) {
        face(target);
        rabbit.shoveCD = 0;
        useShove();
      }
      function preserveRandom(value, fn) {
        const random = Math.random;
        try { Math.random = () => value; fn(); }
        finally { Math.random = random; }
      }

      fresh();
      const wood = cageOf('wood');
      place(wood.x, wood.y - 66);
      shove(wood);
      require(wood.hp === 1 && cageHistory.get(wood.key) === 1, '第一次推撞让木条笼松动');
      step(tickEncounters, .32);
      preserveRandom(.1, () => shove(wood));
      require(wood.hp === 0 && kits[0]?.mode === 'follow', '第二次推撞开笼并获得短时伙伴');
      const ally = kits[0];
      const foe = newPerson(ally.x, ally.y + 23, 0);
      people = [foe];
      step(tickKits, .13);
      require(foe.st === 1, '跟随的小兔实际击飞敌人');
      step(tickKits, 7.65);
      require(ally.mode === 'escape', '小兔支援结束后逃走');
      step(tickKits, 3);
      require(!kits.includes(ally), '逃走的小兔离场');
      syncEncounters(9);
      syncEncounters(0);
      require(cageOf('wood').hp === 0, '走远折返后同一笼子仍然敞开');

      fresh();
      const lure = cageOf('lure');
      place(lure.x, lure.y - 75);
      shove(lure);
      require(lure.hp === 1, '警卫笼挡住玩家直接攻击');
      step(tickEncounters, .4);
      const guard = lure.guard;
      require(guard?.type === 8, '警卫笼附近出现弹丸手');
      guard.skillT = 0;
      const distance = Math.hypot(rabbit.x - guard.x, rabbit.y - guard.y);
      const starting = updateThreat(guard, .016, distance);
      require(starting && guard.attack?.kind === 'foam' && shots.length === 0, '弹丸手先预警');
      updateThreat(guard, .85, distance);
      step(tickStreetShots, .85);
      require(lure.hp === 0 && shots.length === 0, '玩家把敌方弹丸引到警卫笼门锁');

      fresh();
      const plate = cageOf('plate');
      place(plate.plate.x, plate.plate.y);
      shove(plate);
      require(plate.hp === 1, '机关笼挡住推撞');
      preserveRandom(.98, () => step(tickEncounters, .85));
      require(plate.hp === 0 && kits[0]?.mode === 'escape', '踩踏板打开机关笼，小兔也可直接逃走');

      fresh();
      const ram = cageOf('ram'), ball = marbles.get(ram.key);
      place(ball.x, ball.y - 48);
      shove(ball);
      require(Math.hypot(ball.vx, ball.vy) > 300, '推撞能使撞击丸滚动');
      step(tickMarbles, .9);
      require(ram.hp === 0 && pickups.some(item => item.kind === 'rage'), '撞击丸按真实路径砸开重门笼');
      const giantGift = pickups.find(item => item.kind === 'rage');
      place(giantGift.x, giantGift.y);
      step(updatePickups, .65);
      step(tickRabbitVitals, .43);
      require(rabbit.size > 1.49 && rabbit.rage > 0, '拾取狂暴道具会长大');
      const strongFoe = newPerson(rabbit.x, rabbit.y + 40, 1);
      knockOut(strongFoe, 0, 1, 420, false);
      require(strongFoe.st === 1, '巨兔能一击拍飞原本需要两下的敌人');
      step(tickRabbitVitals, 8.4);
      require(rabbit.rage === 0 && rabbit.size === 1, '狂暴结束后回到原尺寸');

      fresh();
      const shed = [...streetProps.values()].find(prop => prop.row === 0 && prop.def.shape === 'shed');
      place(shed.x, shed.y - 68);
      shove(shed);
      require(shed.hp === 1 && shed.shake > 0, '小屋首击裂开并晃动');
      step(updateStreetProps, .32);
      shove(shed);
      require(shed.hp === 0 && shed.flight > 0 && looseDebris.length >= 6, '小屋第二击脱离地面并留下碎片');
      step(updateStreetProps, 1.5);
      require(!streetProps.has(shed.key) && propDamage.get(shed.key) === 0, '小屋破坏后移除碰撞体');

      fresh();
      place(0, 3);
      const shooter = newPerson(0, 155, 8);
      const straight = kind => ({kind, ux: 0, uy: -1});
      people = [shooter];
      throwStreetShot(shooter, straight('net'));
      step(tickStreetShots, .7);
      updateHud();
      require(rabbit.hp === 91 && RUN.netSnare > 0 && healthValue.textContent === '91', '捕网命中降低体力并短时减速');
      rabbit.hitGuard = 0;
      rabbit.spin = .6;
      throwStreetShot(shooter, straight('foam'));
      step(tickStreetShots, .82);
      require(shooter.hp === 1 && rabbit.hp === 91, '旋风可把弹丸反弹给发射者');
      rabbit.spin = 0;
      shooter.hitCD = 0;
      SK.shield = 2;
      throwStreetShot(shooter, straight('foam'));
      step(tickStreetShots, .82);
      require(shooter.st === 1 && rabbit.hp === 91, '金钟罩也可反弹弹丸');

      fresh();
      place(0, 30);
      dropStreetItem('laser', rabbit.x, rabbit.y, 8);
      step(updatePickups, .6);
      require(rabbit.laser === 6, '拾取道具获得 6 秒激光');
      rabbit.yaw = 0; rabbit.twirl = 0;
      const close = newPerson(0, 135, 6), far = newPerson(0, 335, 1);
      people = [close, far];
      updateEyeLaser(.02);
      require(close.hp === 2 && far.hp === 2 && beam.on, '激光伤害有距离限制');
      for (let i = 0; i < 5; i++) { gtime += .02; updateEyeLaser(.02); }
      require(close.hp === 2, '激光有单目标受击间隔');
      rabbit.twirl = Math.PI / 2;updateEyeLaser(.02);
      require(beam.ux < -.98, '射线随旋风转向');
      const wall = Street.buildings(0).find(lot => lot.side === 1 && lot.slot === 1);
      const wallMidX = (wall.x0 + wall.x1) / 2;
      place(wallMidX, wall.y0 - 42);
      rabbit.yaw = rabbit.twirl = 0;
      const behindWall = newPerson(wallMidX, wall.y1 + 24, 1);
      people = [behindWall];
      updateEyeLaser(.02);
      require(behindWall.y - rabbit.y < LASER_RANGE && behindWall.hp === 2 &&
        Math.abs(beam.by - (wall.y0 - 2)) < .5, '射线在墙面截断，不伤墙后射程内的敌人');
      people = [];
      for (let i = 0; i < 360; i++) updateEyeLaser(.005, 1 / 60);
      require(rabbit.laser === 0 && !beam.on, '慢动作期间激光仍按 6 秒真实游戏时间结束');

      fresh();
      RUN.t = 32;
      tickVehicles(.02);
      const patrol = vehicles[0];
      require(patrol?.kind === 'patrol', '警车按正式时间轴出动');
      patrol.x = 0; patrol.y = 150; place(0, 6);
      patrol.reload = 0;
      tickVehicles(.02);
      require(patrol.phase === 'windup' && patrol.attack.kind === 'patrol', '警车有冲撞预警');
      step(tickVehicles, 1.28);
      require(rabbit.hp < 100, '警车冲撞造成体力损失');
      RUN.t = 63;
      tickVehicles(.02);
      const tank = vehicles.find(v => v.kind === 'tank');
      require(tank, '后续出现坦克');
      tank.x = 0; tank.y = 150; tank.reload = 0; place(0, 10);
      tickVehicles(.02);
      require(tank.attack?.kind === 'foam', '坦克先瞄准再开火');
      step(tickVehicles, 1.19);
      require(shots.some(shot => shot.owner === tank && shot.heavy), '坦克发出可被反弹的泡泡弹');
      tank.hp = 1; tank.cd = 0;
      hitVehicle(tank, 0, 1);
      require(tank.st === 2 && pickups.some(item => item.kind === 'laser'), '拆掉坦克可获得激光道具');

      startLevel(5);paused=cardOpen=false;
      spawnBoss(); updateHud();
      require(!bossEl.classList.contains('hidden') && bossEl.querySelector('strong').textContent === MAPS[0].boss &&
        bossEl.getAttribute('aria-valuenow') === String(RUN.boss.hp) && /Boss 登场/.test($('wave').textContent), 'Boss 出场提示和具名血条');
      const bossFill = bossEl.querySelector('i').getBoundingClientRect();
      require(bossFill.width > 0 && bossFill.height > 0, 'Boss 血条除了数字外也绘制可见色条');
      const boss = RUN.boss;
      boss.hp = 1;
      moment.cooldown = 0;
      knockOut(boss, 0, 1, 420, false);
      require(moment.kind === 'boss' && !highlightMoment('chain'), 'Boss 高光和其他特写共享冷却');
      advanceMoment(.25);
      require(moment.strength > .95, '特写平滑进入峰值');
      advanceMoment(.53);
      require(moment.strength === 0 && moment.kind === '', '特写在一秒内回到日常视角');

      fresh();
      SK.id='quake'; SK.cd = 0;
      useSpecial();
      step(tickSpecial, JUMP_DURATION / 2);
      require(SK.h > 105, '兔子跳达到 108 单位高度');
      step(tickSpecial, JUMP_DURATION / 2 + .06);
      require(SK.h === 0 && SK.q <= 0, '兔子跳落地后状态归零');
      texts.length = 0;
      addText('三连拍！', rabbit.x, rabbit.y, 100, '#fff3a3', 1.2);
      addText('激光眼！', rabbit.x, rabbit.y, 100, '#ffc1df', 1.2);
      for (const text of texts) text.t = .24;
      floatTextBounds.fill(0);
      updateCamera(); drawTexts();
      require(floatTextBounds[7] > floatTextBounds[6] &&
        (floatTextBounds[7] < floatTextBounds[2] || floatTextBounds[6] > floatTextBounds[3]), '同位置的连击与道具提示错开，不叠字');
      require(gl.getError() === 0, 'WebGL 无错误');
      return out;
    });
    for (const check of checks) console.log('✓ '+check);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.evaluate(() => {
      startEndless(0); paused=false;
      return highlightMoment('rage');
    }), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
