const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = process.env.TRIAL_URL || pathToFileURL(path.join(__dirname, '..', 'rabbit_game.html')).href;

test('expanded campaign preserves old records and runs every stage layout', {timeout: 90000}, async () => {
  const browser = process.env.BROWSER_ENGINE === 'webkit'
    ? await webkit.launch() : await chromium.launch({channel: 'chrome', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 375, height: 812}, hasTouch: true});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(() => {
      const stars = Array(24).fill(0);
      [5, 11, 17, 23].forEach((index, i) => stars[index] = i % 3 + 1);
      stars[0] = 3;
      localStorage.setItem(SAVE_KEY, JSON.stringify({stars, carrots: 273, earned: 900,
        endless: [189, 59, 17, 92], map: 1, skills: ['dash', 'shield'], skill: 'shield',
        seenHelp: true, sound: false}));
    });
    await page.reload();
    const records = () => page.evaluate(() => ({
      bosses: MAPS.map((_, map) => SAVE.stars[LEVELS.find(l => l.map === map && l.isBoss).i]),
      total: starsTotal(), count: SAVE.stars.length, records: SAVE.endless, carrots: SAVE.carrots,
      map: SAVE.map, skill: SAVE.skill
    }));
    const expected = {bosses: [1,2,3,1,0], total: 10, count: 100, records: [189,59,17,92,0],
      carrots: 273, map: 1, skill: 'shield'};
    assert.deepEqual(await records(), expected);
    await page.evaluate(() => saveNow());
    await page.reload();
    assert.deepEqual(await records(), expected);

    const levels = await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      return LEVEL_ORDER.map(i => {
        startLevel(i);
        const level = RUN.lv, lots = Street.buildings(0);
        const road = Street.road(180);
        const route = {x: 0, y: 0};
        Street.move(route, Street.parallel, 0, BODY_CLEARANCE);
        Street.move(route, 0, Street.period, BODY_CLEARANCE);
        Street.move(route, -Street.parallel, 0, BODY_CLEARANCE);
        update(1/60); updateHud(); draw();
        return {
          idx: level.idx, chapter: chapterNumber(level.map), boss: level.isBoss, name: level.n,
          entrance: lots.some(lot => lot.terrace), layout: [road.center, ...lots.map(b => b.x0)].join('/'),
          route: Math.abs(route.x)<.01 && Math.abs(route.y-Street.period)<.01,
          ready: state === 'play' && gl.getError() === 0 && typeof objText(level) === 'string' &&
            Math.abs(gl.getUniform(progGrd,uloc(progGrd,'uStreetPhase'))-Street.phase)<.0001
        };
      });
    });
    assert.equal(levels.length, 100);
    assert.equal(new Set(levels.map(level => level.name)).size, 100);
    assert.equal(new Set(levels.map(level => level.layout)).size, 100);
    for (const [i, level] of levels.entries()) {
      assert.equal(level.chapter, Math.floor(i/20)+1);
      assert.equal(level.idx, i%20);
      assert.equal(level.boss, i%20 === 19);
      assert.ok(level.ready && level.route && level.entrance, JSON.stringify(level));
    }
    const landings = await page.evaluate(() => {
      return LEVELS.filter(l => l.k === 'rooftop').map(level => {
        startLevel(level.i);
        const lot = Street.buildings(0).find(b => b.terrace);
        const t = lot.terrace, side = lot.side, center = (lot.y0+t.laneEnd)/2;
        let airborne = false;
        // Steer from spawn through the live street along the face, then up and over it.
        function walkTo(x,y) {
          for (let i=0; i<350 && state==='play'; i++) {
            const dx=x-rabbit.x, dy=y-rabbit.y, distance=Math.hypot(dx,dy);
            if (distance<5) break;
            const ix=dx/distance, iy=-dy/distance/1.25;
            joy.on=true; joy.x=ix*viewInputCos-iy*viewInputSin; joy.y=ix*viewInputSin+iy*viewInputCos;
            update(1/60);
            airborne ||= rabbit.falling;
          }
        }
        walkTo(t.entrance-side*4, 5);
        walkTo(t.entrance-side*2, center);
        walkTo(t.entrance+side*(t.run+22), center);
        const onRoof=rabbit.visitedRoof===lot && rabbit.elevation===t.height && objProgress()===0;
        walkTo((side>0?lot.x1:lot.x0)+side*144, center);
        return {onRoof, airborne, landed: rabbit.elevation===0 && RUN.rooftopLandings===1,
          counted: level.quota ? objFrac()<1 && pendingRescueCount()>0 : RUN.win};
      });
    });
    assert.equal(landings.length, 4);
    for (const landing of landings) assert.ok(Object.values(landing).every(Boolean), JSON.stringify(landing));
    const finale = await page.evaluate(() => {
      startLevel(LEVEL_ORDER.at(-1));
      const l = RUN.lv;
      const first = [...cages.values()].find(c => c.row === 0 && c.occupants.length === 3);
      hitCage(first); hitCage(first);
      const before = RUN.freed;
      RUN.ko = l.pre;
      gameTick(.016);
      const boss = RUN.boss;
      boss.x = 0; boss.y = 130; boss.skillT = 0;
      updateThreat(boss, .016, 130);
      const opening = boss.attack.kind;
      updateThreat(boss, 1.1, 130);
      boss.hp = Math.floor(boss.hp0/2); boss.skillT = 0;
      updateThreat(boss, .016, 130);
      const followUp = boss.attack.kind;
      updateThreat(boss, 1.1, 130);
      const volley = shots.filter(s => s.owner === boss).map(s => [s.kind, s.heavy]);
      boss.hp = 1;
      knockOut(boss, 0, 1, 420, false);
      gameTick(.016);
      const awaiting = {playing: state === 'play', remaining: pendingRescueCount()};
      for (const cage of cages.values()) {
        if (!pendingRescueCount()) break;
        hitCage(cage);
      }
      gameTick(.016);
      return {before, opening, followUp, volley, awaiting, won: RUN.win && SAVE.stars[l.i] > 0};
    });
    assert.deepEqual(finale, {before: 3, opening: 'net', followUp: 'foam',
      volley:[['net',false],['foam',true]], awaiting:{playing:true, remaining:3}, won:true});
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
