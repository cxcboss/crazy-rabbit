// PLAYWRIGHT_MODULE=/absolute/path/to/playwright node --test tests/street-encounters.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const trial = process.env.TRIAL_URL || pathToFileURL(path.join(__dirname, '..', 'rabbit_game.html')).href;

test('trial menu, direct rescues, crowd feedback, camera and battle effects', { timeout: 65000 }, async () => {
  const browser=process.env.BROWSER_ENGINE==='webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel:'chrome',headless:true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(trial);
    await page.locator('#btnEndless').tap();
    assert.deepEqual(await page.locator('#briefCard [data-m]').evaluateAll(items => items.map(item => [item.dataset.m, item.disabled])),
      [['0', false], ['2', false], ['3', false], ['1', false], ['4', false]]);
    await page.locator('#bX').tap();
    await page.locator('#btnStory').tap();
    for (const map of [0, 2, 3, 1, 4]) {
      await page.locator(`#mapTabs [data-m="${map}"]`).tap();
      assert.equal(await page.locator('#path .node:not(.lock)').count(), 20);
    }
    await page.locator('#path .node.boss').scrollIntoViewIfNeeded();
    await page.locator('#path .node.boss').tap();
    assert.match(await page.locator('#briefCard h3').textContent(), /^5-20 /);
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
    const rollButton=page.getByRole('button',{name:'滚动',exact:true});
    await rollButton.tap();
    assert.ok(await page.evaluate(() => ROLL.t > 0 && ROLL.cd > 0));
    await page.waitForFunction(() => !ROLL.t && !ROLL.cd);
    await page.keyboard.down('ArrowRight');
    await page.keyboard.press('KeyF');
    await page.keyboard.up('ArrowRight');
    assert.ok(await page.evaluate(() => ROLL.t > 0 && ROLL.dx > .95));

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
      function fresh(map=0) {
        startEndless(map);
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
      function rollAt(target, done) {
        face(target);
        ROLL.cd = 0;
        useRoll();
        for(let i=0;i<110 && ROLL.t>0;i++){
          update(1/60);
          if(done?.())break;
        }
      }
      function preserveRandom(value, fn) {
        const random = Math.random;
        try { Math.random = () => value; fn(); }
        finally { Math.random = random; }
      }

      fresh();
      draw();
      const firstCue = nearEncounterCue();
      require(firstCue?.cage.style.kind === 'wood' && !firstCue.close &&
        labelCache.has('#fff9e5|救救我！'), '街道开局能看见笼顶的求救气泡，远处只显示求救');
      const wood = cageOf('wood');
      place(wood.x + 149, wood.y);
      const block = moveRabbitOnStreet(-215, 0);
      require(block.blocker?.cage === wood && block.nx === 1 &&
        rabbit.x >= wood.x + wood.style.halfWidth + 6 + BODY_CLEARANCE - .01, '高速横移也被笼子挡住');
      draw();
      require(nearEncounterCue()?.close && labelCache.has('#ffdfae|滚动开门'), '靠近才显示滚动提示');
      preserveRandom(.1, () => rollAt(wood,()=>wood.hp===0));
      require(wood.hp === 0 && kits[0]?.mode === 'follow' &&
        toastEl.textContent.includes('帮忙') && moment.kind==='rescue', '滚动碰到笼子开门，首次救援触发特写');
      require(kits.length===wood.occupants.length && kits.length===3 && new Set(kits.map(k=>k.variety)).size===3,
        '第一只兔笼里看见的三只不同花色小兔全部获救');
      step(tickKits,.74);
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
      require(cageOf('wood').hp === 0, '走远折返后同一个笼子仍然打开');

      for (const kind of ['iron','mint','heavy']) {
        fresh();
        const cage = cageOf(kind);
        place(cage.x - cage.side*94,cage.y);
        preserveRandom(.98, () => rollAt(cage,()=>cage.hp===0));
        require(cage.hp===0 && kits[0]?.mode==='escape', '一次滚动接触打开 '+kind+' 笼');
      }
      const counts=new Set();
      for(let row=-4;row<=4;row++){
        syncEncounters(row);
        for(const cage of cages.values())counts.add(cage.occupants.length);
      }
      require(counts.size===3 && !counts.has(0),'街区提供一只、两只和三只小兔的救援点');
      const giantGift = pickups.find(item => item.kind === 'rage');
      place(giantGift.x, giantGift.y);
      step(updatePickups, .65);
      step(tickRabbitVitals, .43);
      require(rabbit.size > 1.49 && rabbit.rage > 0, '救出重笼小兔后可拾取狂暴');
      const strongFoe = newPerson(rabbit.x, rabbit.y + 40, 1);
      knockOut(strongFoe, 0, 1, 420, false);
      require(strongFoe.st === 1, '巨兔能一击拍飞原本需要两下的敌人');
      step(tickRabbitVitals, 8.4);
      require(rabbit.rage === 0 && rabbit.size === 1, '狂暴结束后回到原尺寸');

      fresh();
      const ball = [...marbles.values()].find(item=>item.row>=0);
      place(ball.x, ball.y - 57);
      rollAt(ball,()=>Math.hypot(ball.vx,ball.vy)>300);
      require(Math.hypot(ball.vx,ball.vy)>300, '撞击丸仍可单独推滚');

      fresh();
      place(0,3);
      const targets=[newPerson(151,-22,0),newPerson(245,26,1),newPerson(200,-102,0)];
      for(const p of targets)p.sp=0;
      people=targets;
      face({x:150,y:3});
      useRoll();
      require(ROLL.t===ROLL_DURATION && rabbit.y===3 && targets[0].st===0,'滚动从原地起手，命中随实际位移发生');
      for(let i=0;i<10;i++)update(.033);
      draw();
      require(_RW[5]<-.65 && RA.tuck>.99,'兔子收起耳朵并向前翻到倒立');
      require(targets[0].st===1 && rabbit.spring>0,'滚动击飞首个目标后出现短促压缩回弹');
      for(let i=0;i<12;i++)update(.033);
      draw();
      require(!ROLL.t && _RW[5]>0 && rabbit.x>290 && targets[0].st===1 && targets[1].hp===1 && targets[2].hp===1,
        '30 FPS 模拟中连续命中沿途目标，重型目标扣一次血，路线外的目标安全');
      useRoll();
      require(ROLL.t===0 && ROLL.cd>0,'滚动后进入冷却');

      fresh();
      place(0,3);
      RA.fid=-1;RA.fidT=10;
      keys.ArrowRight=true;
      step(update,.1);
      require(Math.hypot(rabbit.vx,rabbit.vy)>130,'按下方向后迅速起步');
      step(update,.24);
      const chestHeight=[];
      for(let i=0;i<22;i++){
        update(1/60);pushRabbit();
        chestHeight.push(_RW[13]+_RW[5]*36);
      }
      require(Math.max(...chestHeight)-Math.min(...chestHeight)<14,'快步保持贴地，胸口起伏受控');
      releaseControls();

      for(let map=0;map<MAPS.length;map++){
        fresh(map);
        let clear=true;
        for(let row=-2;row<=2;row++){
          const route={x:0,y:row*Street.period};
          Street.move(route,Street.parallel,0,BODY_CLEARANCE);
          Street.move(route,0,Street.period,BODY_CLEARANCE);
          Street.move(route,-Street.parallel,0,BODY_CLEARANCE);
          clear &&= Math.abs(route.x)<.1 && Math.abs(route.y-(row+1)*Street.period)<.1;
          const lane={x:0,y:row*Street.period+382};
          Street.move(lane,Street.parallel,0,BODY_CLEARANCE);
          clear &&= Math.abs(lane.x-Street.parallel)<.1;
        }
        require(clear && Street.roadHalf>170, '加宽的主路、横巷和侧街可通行，地图 '+map);
      }

      fresh();
      const shed = [...streetProps.values()].find(prop => prop.row === 0 && prop.def.shape === 'shed');
      // Place the real shed in an open lane so the nearby cage cannot intercept the roll.
      shed.x=140;shed.y=3;
      const hitShed=()=>{
        place(shed.x-85,shed.y);
        const previous=shed.hp;
        rollAt(shed,()=>shed.hp<previous);
      };
      hitShed();
      require(shed.hp === 4 && shed.shake > 0, '小屋首击裂开并晃动');
      for(let i=0;i<4;i++){step(update,.75);hitShed();}
      require(shed.hp === 0 && shed.flight > 0 && looseDebris.length >= 6, '小屋第五击脱离地面并留下碎片');
      const bystander=newPerson(shed.x+shed.vx*.12,shed.y+shed.vy*.12,0);
      people=[bystander];
      step(updateStreetProps,1.5);
      require(bystander.st===1 && shed.victims.has(bystander),'飞出的小屋有真实命中和击飞反馈');
      require(!streetProps.has(shed.key) && propDamage.get(shed.key) === 0, '小屋破坏后移除碰撞体');

      fresh();
      place(0, 3);
      people=Array.from({length:88},(_,i)=>newPerson((i%9)*12,90+Math.floor(i/9)*12,0));
      for(let i=0;i<32;i++)knockOut(people[i],1,0,810,false);
      require(parts.length<105 && people.slice(0,32).every(p=>p.st===1),'密集击打保留全部击飞并限制装饰粒子');
      require(hitstop===0,'混战普通命中持续推进动作');
      require(parts.filter(p=>p.type==='hitArc').length===1 && !parts.some(p=>p.type==='star'),
        '同帧大量命中只绘制一束弧光，无星星叠加');
      fresh();
      place(0, 0);
      RUN.grace=1000; RUN.lvl=25;
      people=Array.from({length:88},(_,i)=>{
        const radius=[54,82,111,140][Math.floor(i/24)], angle=i*.662;
        const p=newPerson(Math.cos(angle)*radius,Math.sin(angle)*radius,i%7===0?1:0);
        p.sp=0;
        return p;
      });
      preserveRandom(.51,()=>{
        trySpin();
        let interrupted=0;
        for(let i=0;i<90;i++){
          const previousTime=gtime;
          update(1/60);
          if(gtime-previousTime<.0166)interrupted++;
        }
        require(RUN.ko>=20 && interrupted===0,'88 人旋风击中和连锁击飞时保持逐帧转动');
      });
      fresh();
      const building=Street.buildings(0)[1],target={x:building.x0+32,y:building.y0};
      const initial=bakeLot(building,true), originalRoof=initial.parts.find(p=>p.batch===BB.vault)?.data;
      place(target.x,target.y-83);rollAt(target,()=>ROLL.blocked);
      require(ROLL.blocked && rabbit.vy< -10 && rabbit.vy>= -94 && rabbit.spring>0,'滚动撞墙后小幅反弹和压缩');
      step(update,.7);
      for(let i=0;i<6;i++){place(target.x,target.y-83);gtime+=.5;rollAt(target);}
      const scars=damagedLots.get(lotAddress(building)),section=[...scars.values()][0];
      require(ROLL.blocked && rabbit.y<=target.y-BODY_CLEARANCE+.01 && scars.size===1 && section.hits===section.strength,
        '滚动撞到实体墙会停下，多次命中只击穿对应一段');
      const rebuilt=bakeLot(building,true);
      const cut=facadeCuts(scars)[0];
      const solidAt=(lot,point)=>lot.parts.find(p=>p.batch===BB.bld).data.some((_,i,data)=>
        i%STRIDE===0 && point.every((v,k)=>Math.abs(v-data[i+12+k])<data[i+5*k]/2));
      const point=[(cut[0]+cut[3])/2,(cut[1]+cut[4])/2,-building.y0-4];
      require(solidAt(initial,point) && !solidAt(rebuilt,point),'受击墙段凹进去，真实几何挖空');
      require(!originalRoof || rebuilt.parts.find(p=>p.batch===BB.vault).data.every((v,i)=>v===originalRoof[i]),
        '局部破坏保留上层屋顶');
      place(target.x+64,target.y-72);gtime+=1;rollAt({x:target.x+64,y:target.y});
      require(scars.size>1,'移动到隔壁开间能单独打坏第二段墙');
      fresh();place(0,3);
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

      fresh();place(0,3);
      const rollingShooter=newPerson(160,3,8);
      rollingShooter.sp=0;people=[rollingShooter];
      throwStreetShot(rollingShooter,{kind:'foam',ux:-1,uy:0});
      const foam=shots[0];
      rollAt(rollingShooter,()=>foam.friendly);
      require(foam.friendly && rabbit.hp===100,'滚动正面撞到泡泡弹会将它反弹');

      fresh();
      place(0, 30);
      dropStreetItem('laser', rabbit.x, rabbit.y, 8);
      step(updatePickups, .6);
      require(rabbit.laser === 6, '拾取道具获得 6 秒激光');
      rabbit.yaw = 0; rabbit.twirl = 0;
      const close = newPerson(0, 135, 6), far = newPerson(0, 335, 1);
      people = [close, far];
      updateEyeLaser(.16);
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
      fresh();
      place(0,35);
      rabbit.yaw=0;
      startEyeLaser();updateEyeLaser(.18);
      function pixelAt(x,y){
        const p=P(x,y,0), pixel=new Uint8Array(4);
        gl.readPixels(Math.round(p.x*glc.width/w),Math.round((h-p.y)*glc.height/h),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return pixel;
      }
      renderGL();
      const lit=pixelAt(31,174);
      require(laserArt.source[3]>0 && laserVertexCount>200, '双眼的光束、亮芯和光晕实际绘制');
      beam.on=false;renderGL();
      const unlit=pixelAt(31,174);
      require(lit[0]-unlit[0]>24 && lit[2]-unlit[2]>8, '激光改变真实地面像素的红色和蓝色亮度');
      rabbit.spin=.8;
      for(let i=0;i<10;i++){
        gtime+=.016;rabbit.twirl+=.28;
        updateEyeLaser(.016);renderGL();
      }
      require(laserArt.count>5 && laserVertexCount>370, '旋转后的激光留下多帧渐隐扇形拖尾');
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

      startLevel(LEVELS.find(l=>l.map===0 && l.isBoss).i);paused=cardOpen=false;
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
      require($('wave').classList.contains('show'), 'Boss 提示保留其独立展示时段');
      showToast('8 连拍！',NOTICE.combo);
      require($('wave').classList.contains('show') && !toastEl.classList.contains('show'), '低优先级连击提示无法挤掉 Boss');
      const standard=()=>Math.abs(P(rabbit.x,rabbit.y,83).y-P(rabbit.x,rabbit.y,0).y);
      updateCamera();
      const distant=standard(), eyeX=EYE[0];
      advanceMoment(.25);updateCamera();
      require(moment.strength>.98 && standard()>distant*1.5 && Math.abs(EYE[0]-eyeX)>65, '特写放大兔子并从明显不同的角度拍摄');
      const savedTime=gtime;
      update(1/30);
      require(gtime-savedTime<.017, '特写期间战斗速度确实降低');
      advanceMoment(MOMENT_DURATION);
      require(moment.strength===0 && moment.kind==='', '特写结束平滑回到日常视角');

      fresh();
      SK.id='quake'; SK.cd=0;
      useSpecial();
      step(tickSpecial,.06);
      require(SK.h===0 && SK.q>0, '兔子跳先蓄力');
      step(tickSpecial,.53);
      require(SK.h>150, '兔子跳达到约 155 单位高度');
      step(tickSpecial,.46);
      require(SK.h===0 && SK.q===0 && SK.landing>0, '落地高度归零并进入落地压缩');

      fresh();
      const walker=newPerson(24,235,1);
      walker.sp=40;
      people=[walker];
      step(update,.2);
      require(walker.walk>.5 && walker.y<233,'敌人移动距离驱动跑步循环');
      updateCamera();
      BB.cap.n=0;pushPerson(walker);
      const stride=BB.cap.data.slice(0,8*STRIDE);
      const joints=BB.cap.n;
      walker.ph+=Math.PI*.65;
      BB.cap.n=0;pushPerson(walker);
      require(joints>=9 && stride.some((value,i)=>value!==BB.cap.data[i]),'近处敌人的膝盖和手肘真实改变模型关节姿态');
      require(gl.getError() === 0, 'WebGL 无错误');
      return out;
    });
    for (const check of checks) console.log('✓ '+check);
    assert.deepEqual(errors, []);
    const reducedPage=await browser.newPage({reducedMotion:'reduce'});
    await reducedPage.goto(trial);
    assert.deepEqual(await reducedPage.evaluate(() => {
      startEndless(0);paused=false;
      return [reducedMotion.matches,highlightMoment('rage')];
    }),[true,false]);
  } finally {
    await browser.close();
  }
});
