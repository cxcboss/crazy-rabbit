const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const trial = process.env.TRIAL_URL || pathToFileURL(path.join(__dirname, '..', 'rabbit_game.html')).href;

test('the rebuilt rabbit renders its wardrobe, poses and pupil anchors', { timeout: 70000 }, async () => {
  const browser = process.env.BROWSER_ENGINE === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(trial, { waitUntil: 'domcontentloaded' });
    await page.locator('#btnWard').tap();
    const skins = await page.locator('#wGrid .sk').evaluateAll(buttons => buttons.map(button => button.dataset.id));
    assert.equal(skins.length, 9);
    for (const id of skins) {
      await page.locator(`#wGrid [data-id="${id}"]`).tap();
      await page.waitForFunction(id => currentCoat.id === id && camK > .97 && stageHeight > 100, id);
      assert.equal(await page.evaluate(() => gl.getError()), 0, id);
    }
    await page.locator('#wDo').tap();
    assert.equal(await page.evaluate(() => SAVE.skin), skins.at(-1));
    await page.evaluate(() => enterMenu('home'));
    await page.locator('#btnEndless').tap();
    await page.locator('#briefCard [data-m="0"]').tap();
    await page.locator('#helpClose').tap();
    const result = await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      SAVE.sound = false;
      people = [];
      rabbit.x = rabbit.y = rabbit.vx = rabbit.vy = 0;
      rabbit.yaw = Math.PI;
      RA.fid = -1; RA.fidT = 10; RA.nextBlink = 10; RA.blinkT = 0;
      rabbit.gait = 0; rabbit.sq = 0;
      renderGL();
      const resting = Array.from(heroJoints);
      const openEye = facePose[0];
      RA.blinkT = .065; RA.last = performance.now();
      renderGL();
      const closedEye = facePose[0];

      rabbit.gait = 1.61; rabbit.sq = .95; rabbit.vx = 145; rabbit.vy = 90;
      renderGL();
      const moving = Array.from(heroJoints);
      const articulated = heroLimbs.every(({ first }) => [first, first + 1, first + 2].every(joint => {
        const a = joint * 16;
        return moving.slice(a, a + 16).some((value, i) => Math.abs(value - resting[a + i]) > .05);
      }));

      rabbit.sq = 0; rabbit.vx = rabbit.vy = 0;
      SK.id = 'quake'; SK.cd = 0; useSpecial();
      for (let i = 0; i < 33; i++) tickSpecial(1 / 60);
      renderGL();
      const jumpHeight = SK.h;
      const airborne = heroLimbs.every(({ first }) => Math.abs(heroJoints[(first + 2) * 16 + 13]) > .3);

      startEyeLaser(); updateEyeLaser(.19, .19);
      renderGL();
      const [eyeX, eyeY, eyeZ] = HERO_MESH.eye;
      const pupilAlignment = [-1, 1].every((side, eye) => {
        const matrix = _RH;
        return [0, 1, 2].every(axis => Math.abs(laserArt.rays[eye * 6 + axis] -
          (matrix[axis] * side * eyeX + matrix[axis + 4] * eyeY + matrix[axis + 8] * eyeZ + matrix[axis + 12])) < .001);
      });

      // Check the actual ear vertices, including the tip cap, against a nearby façade.
      let earClips = 0;
      for (let map = 0; map < MAPS.length; map++) {
        startEndless(map); paused = cardOpen = false;
        for (const size of [1, 1.56]) {
          rabbit.size = size;
          const wall = Street.buildings(0).find(lot => lot.side < 0 && lot.slot < 2 && !lot.terrace);
          rabbit.x = wall.x1 + BODY_CLEARANCE + (size - 1) * 24;
          rabbit.y = (wall.y0 + wall.y1) / 2;
          rabbit.yaw = -Math.PI / 2; rabbit.spin = .83; rabbit.spinSpan = 1.1;
          for (let frame = 0; frame < 18; frame++) {
            rabbit.twirl = frame * .25;
            gtime += .017;
            stepEars(.017); pushRabbit();
            for (let ear = 0; ear < ears.length; ear++) {
              buildEar(ears[ear], ear);
              const vertices = earM[ear].pos;
              for (let i = 0; i < vertices.length; i += 3) {
                const x = vertices[i], y = -vertices[i + 2];
                if (x > wall.x0 + .4 && x < wall.x1 - .4 && y > wall.y0 + .4 && y < wall.y1 - .4) earClips++;
              }
            }
          }
        }
      }
      return { openEye, closedEye, articulated, airborne, jumpHeight, pupilAlignment, earClips, gl: gl.getError() };
    });
    assert.ok(result.openEye > .9 && result.closedEye < .18, JSON.stringify(result));
    assert.ok(result.articulated && result.airborne && result.jumpHeight > 150, JSON.stringify(result));
    assert.equal(result.pupilAlignment, true);
    assert.equal(result.earClips, 0);
    assert.equal(result.gl, 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
