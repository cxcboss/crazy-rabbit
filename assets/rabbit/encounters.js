'use strict';

const RABBIT_HP = 100;
const RAGE_DURATION = 7;
const MOMENT_DURATION = 1.14;
const CAGE_STYLES = [
  { kind:'wood', color:'#e9b266', height:57, halfWidth:39 },
  { kind:'iron', color:'#c393ee', height:66, halfWidth:39 },
  { kind:'mint', color:'#6dd8c2', height:60, halfWidth:39 },
  { kind:'heavy', color:'#f58e72', height:70, halfWidth:41 }
];
const EXTRA_PROPS = [
  { shape:'crate', hits:2, width:21, depth:19, height:36, material:'wood', paint:'#b98856' },
  { shape:'sign', hits:2, width:13, depth:14, height:60, material:'tin', paint:'#e8ab66' },
  { shape:'hydrant', hits:2, width:12, depth:12, height:39, material:'tin', paint:'#d96b5e' },
  { shape:'shed', hits:5, width:32, depth:25, height:68, material:'wood', paint:'#69a1a1' }
];
const KIT_COATS = [
  { name:'薄荷', coat:'#67c8af', trim:'#f8edc4', ear:'#ef8db0', shape:'lop' },
  { name:'南瓜', coat:'#e69b56', trim:'#614751', ear:'#ffcf82', shape:'square' },
  { name:'蓝莓', coat:'#8977bf', trim:'#c6dafa', ear:'#f39cc4', shape:'tall' },
  { name:'莓果', coat:'#ed87a8', trim:'#984f66', ear:'#ffd8b2', shape:'fan' },
  { name:'柠檬', coat:'#e8c15d', trim:'#507687', ear:'#fc9473', shape:'round' },
  { name:'夜斑', coat:'#535d7c', trim:'#ede4d5', ear:'#9c86bb', shape:'split' },
  { name:'冰糕', coat:'#85bee6', trim:'#da73a0', ear:'#f8d593', shape:'lop' },
  { name:'枫叶', coat:'#ba6b52', trim:'#d5e0be', ear:'#ffd3a1', shape:'square' }
];
const rangedTypes = new Set([7,8]);
const cages = new Map(), cageHistory = new Map(), encounterSites = new Map();
const cageColliders = [];
const CAGE_REACH = 124;
const marbles = new Map(), looseDebris = [], kits = [], shots = [];
const moment = { rescueX:0,rescueY:0,age:0, cooldown:0, strength:0, kind:'', azimuth:0, rescueSeen:false };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let encounterRow=null, rangedSpawnDelay=0, nextRangedType=7;

function resetEncounters(){
  cages.clear();cageHistory.clear();encounterSites.clear();marbles.clear();
  cageColliders.length=0;
  looseDebris.length=kits.length=shots.length=0;
  Object.assign(moment,{rescueX:0,rescueY:0,age:0,cooldown:0,strength:0,kind:'',azimuth:0,rescueSeen:false});
  encounterRow=null;rangedSpawnDelay=0;nextRangedType=7;
}
function highlightMoment(kind){
  if(state!=='play' || reducedMotion.matches || moment.cooldown>0 || grabN>=mobMax()*.72)return false;
  if(kind==='chain' && crowdedBattle())return false;
  if(kind==='rescue' && moment.rescueSeen)return false;
  if(kind==='rescue')moment.rescueSeen=true;
  Object.assign(moment,{rescueX:0,rescueY:0,age:0,cooldown:24,kind,azimuth:chooseMomentAngle()});
  return true;
}
function advanceMoment(dt){
  moment.cooldown=Math.max(0,moment.cooldown-dt);
  if(!moment.kind || state!=='play' || reducedMotion.matches){
    moment.kind='';moment.strength=0;return;
  }
  moment.age+=dt;
  if(moment.age>=MOMENT_DURATION){moment.kind='';moment.strength=0;return;}
  moment.strength=sstep(0,.22,moment.age)*(1-sstep(.70,MOMENT_DURATION,moment.age));
}
function takeRabbitHit(points){
  if(!vulnerable() || rabbit.hitGuard>0 || rabbit.hp<=0)return false;
  rabbit.hitGuard=.8;
  rabbit.hp=Math.max(0,rabbit.hp-points);
  interruptCombo();
  if(!rabbit.hp)failRun('兔子的体力用完了');
  return true;
}
function setRage(){
  if(rabbit.rage>0){
    rabbit.rage=Math.max(rabbit.rage,RAGE_DURATION);
    return;
  }
  rabbit.rage=RAGE_DURATION;
  repelGrabbers();
  RUN.grace=Math.max(RUN.grace,.85);
  showToast('巨兔狂暴',NOTICE.power);
  addPart('ring',rabbit.x,rabbit.y,2,0,0,0,.46,'#ffb673',98);
  sfx.rage();
  highlightMoment('rage');
}
function tickRabbitVitals(dt){
  rabbit.hitGuard=Math.max(0,rabbit.hitGuard-dt);
  rabbit.rage=Math.max(0,rabbit.rage-dt);
  ROLL.cd=Math.max(0,ROLL.cd-dt);
  rabbit.size+=((rabbit.rage>0?1.56:1)-rabbit.size)*(1-Math.exp(-dt*9));
  if(Math.abs(rabbit.size-1)<.001 && rabbit.rage<=0)rabbit.size=1;
}

function dropStreetItem(kind,x,y,z=18){
  const item=Street.free(x,y,9);
  if(pickups.length>=96){
    const old=pickups.findIndex(p=>!p.kind || p.kind==='coin');
    if(old>=0)pickups.splice(old,1);
    else pickups.shift();
  }
  pickups.push({...item,kind,z,vx:0,vy:0,vz:130,val:0,t:0,ph:hashN(x,y)*TAU});
}
function collectStreetItem(item){
  if(item.kind==='rage')setRage();
  else if(item.kind==='laser')startEyeLaser();
  else if(item.kind==='heal'){
    const before=rabbit.hp;
    rabbit.hp=Math.min(RABBIT_HP,before+30);
    sfx.rescue();
    if(rabbit.hp>before)addPart('ring',rabbit.x,rabbit.y,5,0,0,0,.4,'#b6f3ca',48);
  }else{
    RUN.coins+=item.val;
    sfx.coin();
    scoreDirty=true;
  }
}

const roadsideTypes={
  lamp:{hits:3,width:7,depth:8,height:98,material:'tin',paint:'#6b8588'},
  signpost:{hits:3,width:12,depth:15,height:99,material:'tin',paint:'#a580b2'},
  bollard:{hits:2,width:6,depth:6,height:25,material:'tin',paint:'#7385a0'},
  mat:{hits:1,width:13,depth:21,height:5,material:'cloth',paint:'#e3ac74'},
  board:{hits:2,width:8,depth:7,height:71,material:'wood',paint:'#ebae76'},
  snowman:{hits:2,width:13,depth:12,height:55,material:'cloth',paint:'#e0ecf1'}
};
function syncRoadsideObjects(row){
  const first=Math.ceil(((row-2)*Street.period-95)/190),last=Math.floor(((row+3)*Street.period-96)/190);
  for(let j=first;j<=last;j++)for(const side of [-1,1]){
    const key='roadside/'+j+'/'+side;
    if(streetProps.has(key) || propDamage.get(key)===0)continue;
    const y=j*190+95;
    if(Math.abs(y-Math.round(y/Street.period)*Street.period)<95)continue;
    const roll=hashN(j*2.3,side*5.7);
    let kind=null;
    if(TM===0 && roll>=.5 && roll<.72)kind='lamp';
    if(TM===1 && roll<.82)kind=roll<.4?'lamp':roll<.68?'signpost':'bollard';
    if(TM===2 && roll<.82)kind=roll>=.36 && roll<.70?'mat':'board';
    if(TM===3 && roll<.8)kind=roll>=.42 && roll<.66?'snowman':'lamp';
    if(TM===4 && roll<.60)kind=roll<.32?'bollard':'lamp';
    if(!kind)continue;
    const road=Street.road(y),def=roadsideTypes[kind];
    const x=roll>.55?side*(Street.edge-28):road.center+side*(road.half+6);
    const lot=Street.terraceNear(x,y,66);
    if(lot && Math.abs(x-lot.terrace.entrance)<42 && y>lot.y0-65 && y<lot.terrace.laneEnd)continue;
    const site=Street.free(x,y,Math.max(def.width,def.depth)+1);
    streetProps.set(key,{key,row:Math.floor(y/Street.period),kind,def,...site,roadside:true,
      rx:def.width,ry:def.depth,hp:propDamage.get(key)??def.hits,angle:side>0?Math.PI:0,
      tint:hashN(j*3.7,side*1.3),shake:0,contact:false,clearTime:1,cd:0,flight:0,z:0,vz:0,vx:0,vy:0,tilt:0});
  }
}
function encounterSite(key,x,y,radius,clearFront=false){
  const stored=encounterSites.get(key);
  if(stored)return stored;
  const best=Street.free(x,y,radius);
  for(const shift of (clearFront?[0,31,-31,63,-63,90,-90]:[0,31,-31,63,-63])){
    const candidate=Street.free(x,y+shift,radius);
    if(clearFront && key==='cage/0/0' && candidate.y<130)continue;
    let room=true;
    for(const prop of streetProps.values()){
      if(prop.flight)continue;
      const dx=Math.abs(prop.x-candidate.x),dy=prop.y-candidate.y;
      // Reserve a short landing strip on the camera-facing side of the door.
      if(dx<prop.rx+radius+8 && dy<prop.ry+radius+8 && dy>-(prop.ry+radius+(clearFront?49:8))){room=false;break;}
    }
    if(room){Object.assign(best,candidate);break;}
  }
  encounterSites.set(key,best);
  return best;
}
function syncEncounters(row){
  if(encounterRow===row)return;
  encounterRow=row;
  for(const [key,cage] of cages)if(Math.abs(cage.row-row)>1)cages.delete(key);
  for(const [key,marble] of marbles)if(Math.abs(marble.row-row)>1)marbles.delete(key);
  for(let r=row-1;r<=row+1;r++){
    for(let slot=0;slot<2;slot++){
      const key='cage/'+r+'/'+slot;
      if(cages.has(key))continue;
      const layout=Street.variant;
      const style=CAGE_STYLES[((r*2+slot+TM*2+layout)%4+4)%4];
      const shift=layout?(hashN(layout*7+r,slot+2)*2-1)*39:0;
      const y=r*Street.period+(slot?384:r===0?172:123)+shift;
      const lane=Street.road(y), side=slot?1:-1;
      const site=encounterSite(key,lane.center+side*(lane.half-78),y,style.halfWidth+9,true);
      const variety=((r*2+slot+TM*3+layout)%KIT_COATS.length+KIT_COATS.length)%KIT_COATS.length;
      const hp=cageHistory.get(key)??1;
      const count=(r===0 && slot===0)?3:1+Math.floor(hashN(r+14+layout,slot+TM*5+8)*3);
      const occupants=Array.from({length:count},(_,i)=>({
        variety:(variety+i*3)%KIT_COATS.length,
        offset:(i-(count-1)/2)*(count===3?24:28),
        depth:i===1 && count===3?9:-4
      }));
      const cage={key,row:r,style,variety,occupants,side,x:site.x,y:site.y,hp,mark:0,swing:hp?0:1};
      if(style.kind==='heavy'){
        const home=encounterSite('marble/'+key,site.x-side*18,site.y-121,17);
        marbles.set(key,{...home,row:r,vx:0,vy:0,spin:0});
      }
      cages.set(key,cage);
    }
    for(let slot=0;slot<3;slot++){
      const key='fixture/'+r+'/'+slot;
      if(streetProps.has(key) || propDamage.get(key)===0)continue;
      const y=r*Street.period+[51,284,486][slot], lane=Street.road(y), side=slot===1?-1:1;
      const def=EXTRA_PROPS[slot===2?3:((r+slot+TM)%3+3)%3];
      const site=encounterSite(key,lane.center+side*(lane.half-(slot===2?33:24)),y,Math.max(def.width,def.depth)+3);
      streetProps.set(key,{key,row:r,kind:def.shape,def,x:site.x,y:site.y,hp:propDamage.get(key)??def.hits,
        rx:def.width,ry:def.depth,angle:side>0?0:Math.PI,shake:0,contact:false,clearTime:1,cd:0,flight:0,
        z:0,vz:0,vx:0,vy:0,tilt:0,special:true,
        reward:slot===2?(r%3===0?'rage':r%3===1?'heal':null):slot===1 && r%3===0?'laser':null});
    }
  }
  cageColliders.length=0;
  for(const cage of cages.values()){
    const half=cage.style.halfWidth+6;
    cageColliders.push({cage,side:cage.side,x0:cage.x-half,x1:cage.x+half,y0:cage.y-27,y1:cage.y+27});
  }
}
function localRangedType(near,type){
  if(near || rangedSpawnDelay>0 || state!=='play' || type!==0 || RUN.t<(RUN.lv?28:19))return type;
  let count=0;
  for(const p of people)if(rangedTypes.has(p.type) && p.st===0)count++;
  if(count>=3)return type;
  const selected=nextRangedType;
  nextRangedType=selected===7?8:7;
  rangedSpawnDelay=12;
  return selected;
}
function unlockCage(cage){
  cage.hp=0;
  cageHistory.set(cage.key,0);
  recordCageRescue(cage.occupants.length);
  cage.swing=0;
  cage.mark=.29;
  addPart('ring',cage.x,cage.y,6,0,0,0,.34,'#b1e8c9',45);
  dust(cage.x,cage.y,5,3);
  sfx.rescue();
  const direction=-cage.side;
  let allies=kits.reduce((count,k)=>count+Number(k.mode==='follow'),0), joined=0;
  for(const [i,occupant] of cage.occupants.entries()){
    const joins=allies<3 && Math.random()<.64;
    if(joins){allies++;joined++;}
    const x=cage.x+occupant.offset,y=cage.y+occupant.depth;
    const landing=Street.free(x+direction*(9+i*4),cage.y-48-i*4,11);
    kits.push({x,y,z:8,yaw:Math.PI,variety:occupant.variety,phase:i*2.3,
      mode:joins?'follow':'escape',time:joins?7.5:3.3,hit:0,direction,route:null,pathT:0,
      exitAge:-i*.12,originX:x,originY:y,landing,formation:i});
  }
  const message=cage.occupants.length===1?(joined?'小兔来帮忙了！':'小兔得救了！'):
    '救出 '+cage.occupants.length+' 只小兔'+(joined?'，来帮忙啦！':'！');
  showToast(message,NOTICE.rescue);
  if(highlightMoment('rescue')){
    moment.rescueX=cage.x;moment.rescueY=cage.y-30;
    const dx=rabbit.x-cage.x,dy=rabbit.y-moment.rescueY,length=Math.hypot(dx,dy)||1;
    let best=-Infinity;
    for(const turn of [-1.15,-.72,-.35,0,.35,.72,1.15]){
      const angle=STREET_CAMERA_YAW+turn,s=Math.sin(angle),c=Math.cos(angle);
      const probe={x:cage.x+s*200,y:moment.rescueY-c*200};
      const room=Street.clipEar(cage,probe,12);
      const towardPlayer=(dx*s-dy*c)/length;
      // Show the pair in profile or put the kits in front of the much taller hero.
      const score=room*2+1-Math.abs(towardPlayer+.32)-Math.abs(turn)*.06;
      if(score>best){best=score;moment.azimuth=angle;}
    }
  }
  if(cage.style.kind!=='wood'){
    const gift=cage.style.kind==='heavy'?'rage':rabbit.hp<75?'heal':'coin';
    if(gift==='coin'){
      const site=Street.free(cage.x+direction*26,cage.y,9);
      pickups.push({...site,kind:'coin',golden:true,z:14,vx:0,vy:0,vz:155,t:0,val:3,ph:1});
    }else dropStreetItem(gift,cage.x+direction*26,cage.y);
  }
}
function hitCage(cage){
  if(!cage.hp)return false;
  unlockCage(cage);
  return true;
}
function segmentContact(ax,ay,bx,by,x,y,radius){
  const dx=bx-ax,dy=by-ay, ox=x-ax,oy=y-ay, len2=dx*dx+dy*dy;
  if(len2<.00001)return ox*ox+oy*oy<=radius*radius?0:Infinity;
  const ahead=(ox*dx+oy*dy)/len2;
  const perpendicular=ox*ox+oy*oy-ahead*ahead*len2;
  if(perpendicular>radius*radius)return Infinity;
  const half=Math.sqrt(Math.max(0,radius*radius-perpendicular)/len2);
  return ahead+half>=0 && ahead-half<=1 ? Math.max(0,ahead-half) : Infinity;
}
function earTouches(x,y,radius,height){
  if(ROLL.t>0)return false;
  for(const ear of ears)for(let i=3;i<EN;i++){
    const q=ear.pts[i];
    if(q.sp>=150 && q.h<=height && segmentContact(q.px,q.py,q.x,q.y,x,y,radius)<Infinity)return true;
  }
  return false;
}
function slapEncounters(){
  for(const cage of cages.values()){
    if(!cage.hp || Math.abs(cage.x-rabbit.x)>235 || Math.abs(cage.y-rabbit.y)>235)continue;
    if(earTouches(cage.x,cage.y,36,cage.style.height+28) && !Street.firstWall(rabbit,cage,0))hitCage(cage);
  }
}
function strikeEnvironment(x,y,radius,power){
  if(state!=='play')return;
  const range=radius*radius, origin={x,y};
  for(let row=Math.floor((y-radius)/Street.period);row<=Math.floor((y+radius)/Street.period);row++){
    for(const b of Street.buildings(row)){
      const cx=clamp(x,b.x0,b.x1),cy=clamp(y,b.y0,b.y1);
      if((cx-x)**2+(cy-y)**2<=range && !Street.firstWall(origin,{x:cx,y:cy},0))strikeFacade(b,cx,cy,30);
    }
  }
  for(const p of streetProps.values()){
    if(p.flight || p.cd>0)continue;
    const dx=p.x-x,dy=p.y-y,d2=dx*dx+dy*dy;
    if(d2>range || Street.firstWall(origin,p,0))continue;
    const d=Math.sqrt(d2)||1;
    damageStreetProp(p,dx/d,dy/d,power);
  }
  for(const cage of cages.values()){
    const dx=cage.x-x,dy=cage.y-y;
    if(cage.hp>0 && dx*dx+dy*dy<range && !Street.firstWall(origin,cage,0))hitCage(cage);
  }
  for(const ball of marbles.values()){
    const dx=ball.x-x,dy=ball.y-y,d=Math.hypot(dx,dy);
    if(d<radius && !Street.firstWall(origin,ball,0))pushMarble(ball,d?dx/d:0,d?dy/d:1,395);
  }
}

function throwStreetShot(p,attack,heavy=false){
  if(shots.length>=18)return;
  const net=attack.kind==='net', speed=net?255:heavy?285:440;
  shots.push({kind:attack.kind,x:p.x+attack.ux*13,y:p.y+attack.uy*13,z:net?42:36,
    vx:attack.ux*speed,vy:attack.uy*speed,owner:p,friendly:false,heavy,age:0,life:heavy?1.65:net?1.45:1.3});
  sfx.toss(net);
}
function reflectStreetShot(shot){
  let target=shot.owner;
  if(!target || target.st!==0 && target.st!==3 || Street.firstWall(shot,target,3))target=null;
  const dx=target?target.x-shot.x:-shot.vx,dy=target?target.y-shot.y:-shot.vy;
  const distance=Math.hypot(dx,dy)||1, speed=shot.kind==='net'?345:540;
  shot.vx=dx/distance*speed;shot.vy=dy/distance*speed;
  shot.friendly=true;shot.age=0;shot.life=1.25;
  sfx.reflect();
  stars(shot.x,shot.y,shot.z,4);
}
function shotCollision(shot,x,y,endX,endY,wall){
  const foam=shot.kind==='foam';
  let first=wall,enemy=null,vehicle=null;
  if(shot.friendly){
    for(const p of people){
      if((p.st!==0 && p.st!==3) || p.hitCD>0)continue;
      const t=segmentContact(x,y,endX,endY,p.x,p.y,foam?15*p.sc:26);
      if(t<first){first=t;enemy=p;}
    }
    if(foam)for(const v of vehicles){
      if(v.st!==0 || v.cd>0)continue;
      const t=segmentContact(x,y,endX,endY,v.x,v.y,v.width+4);
      if(t<first){first=t;vehicle=v;enemy=null;}
    }
    if(vehicle){
      const d=Math.hypot(shot.vx,shot.vy)||1;
      hitVehicle(vehicle,shot.vx/d,shot.vy/d,shot.heavy?2:1);
      return 'done';
    }
    if(enemy){
      const d=Math.hypot(shot.vx,shot.vy)||1;
      const durable=enemy.hp>1;
      knockOut(enemy,shot.vx/d,shot.vy/d,foam?660:380,false,true);
      if(!foam && durable && enemy.st===0){enemy.tangled=2;enemy.attack=null;enemy.skillT=Math.max(enemy.skillT,2);}
      return 'done';
    }
  }else if(reachesStreet()){
    const defense=(rabbit.spin>0?85:SK.shield>0?52:ROLL.t>0 && !ROLL.blocked?39:0)*rabbit.size;
    const distance=defense|| (foam?24:34)*rabbit.size;
    const t=segmentContact(x,y,endX,endY,rabbit.x,rabbit.y,distance);
    if(t<first && (defense || SK.dash>0 || vulnerable())){
      shot.x=x+(endX-x)*t;shot.y=y+(endY-y)*t;
      if(defense){reflectStreetShot(shot);return 'turn';}
      if(SK.dash>0){sfx.reflect();stars(shot.x,shot.y,shot.z,3);return 'done';}
      if(takeRabbitHit(shot.heavy?23:foam?14:9) && !foam)RUN.netSnare=1.65;
      return 'done';
    }
    const nearX=x+(endX-x)*Math.min(1,wall),nearY=y+(endY-y)*Math.min(1,wall);
    if(Math.hypot(rabbit.x-nearX,rabbit.y-nearY)<185 && rabbit.earUp<=.5 && earTouches(nearX,nearY,20,shot.z+33)){
      shot.x=nearX;shot.y=nearY;
      reflectStreetShot(shot);return 'turn';
    }
  }
  return wall<1?'wall':'go';
}
const shotStart={x:0,y:0},shotEnd={x:0,y:0};
function tickStreetShots(dt){
  for(let i=shots.length-1;i>=0;i--){
    const shot=shots[i];shot.age+=dt;
    if(shot.age>=shot.life){shots.splice(i,1);continue;}
    const x=shot.x,y=shot.y,endX=x+shot.vx*dt,endY=y+shot.vy*dt;
    shotStart.x=x;shotStart.y=y;shotEnd.x=endX;shotEnd.y=endY;
    const wall=Street.clipEar(shotStart,shotEnd,3);
    const result=shotCollision(shot,x,y,endX,endY,wall);
    if(result==='turn')continue;
    if(result==='go'){shot.x=endX;shot.y=endY;continue;}
    if(result==='wall')dust(x+(endX-x)*wall,y+(endY-y)*wall,shot.z,2);
    shots.splice(i,1);
    if(state!=='play')return;
  }
}
function pushMarble(ball,ux,uy,speed){
  ball.vx=ux*speed;ball.vy=uy*speed;
}
function tickMarbles(dt){
  for(const ball of marbles.values()){
    const dx=ball.x-rabbit.x,dy=ball.y-rabbit.y,d=Math.hypot(dx,dy), contact=34*rabbit.size;
    const velocity=Math.hypot(ball.vx,ball.vy);
    if(reachesStreet() && d<contact && d>.1 && velocity<155 && !Street.firstWall(rabbit,ball,0)){
      const drive=(rabbit.vx*dx+rabbit.vy*dy)/d;
      if(drive>24)pushMarble(ball,dx/d,dy/d,Math.max(180,drive*1.9));
    }
    if(rabbit.earUp<=.5 && velocity<140 && d<165 && d>.1 && earTouches(ball.x,ball.y,20,58)){
      pushMarble(ball,dx/d,dy/d,365);sfx.prop('wood',true);
    }
    if(velocity>.6){
      const x=ball.x,y=ball.y;
      const wall=Street.move(ball,ball.vx*dt,ball.vy*dt,13);
      const friction=Math.exp(-dt*1.65);
      ball.vx*=wall.nx?-.54:friction;ball.vy*=wall.ny?-.54:friction;
      ball.spin+=velocity*dt*.08;
      if(velocity>160){
        for(const prop of streetProps.values()){
          if(prop.flight || prop.cd>0 || Math.abs(prop.x-ball.x)>70 || Math.abs(prop.y-ball.y)>75)continue;
          if(segmentContact(x,y,ball.x,ball.y,prop.x,prop.y,prop.rx+12)<Infinity){
            damageStreetProp(prop,ball.vx/(velocity||1),ball.vy/(velocity||1),velocity*1.45);
            ball.vx*=.68;ball.vy*=.68;
            break;
          }
        }
      }
    }
  }
}
function tickKits(dt){
  for(let i=kits.length-1;i>=0;i--){
    const k=kits[i];
    if(k.exitAge<.48){
      k.exitAge+=dt;
      const t=clamp(k.exitAge/.48,0,1), eased=sstep(0,1,t);
      k.x=k.originX+(k.landing.x-k.originX)*eased;
      k.y=k.originY+(k.landing.y-k.originY)*eased;
      k.z=8*(1-t)+4*t*(1-t)*39;
      continue;
    }
    k.time-=dt;k.phase+=dt*12;k.hit=Math.max(0,k.hit-dt);
    if(k.time<=0){
      if(k.mode==='escape'){kits.splice(i,1);continue;}
      k.mode='escape';k.time=2.7;k.route=null;k.pathT=0;
    }
    let target;
    if(k.mode==='follow'){
      let best=178*178, foe=null;
      for(const p of people){
        if((p.st!==0 && p.st!==3) || p.hitCD>0)continue;
        const d2=(p.x-k.x)**2+(p.y-k.y)**2;
        if(d2<best && !Street.firstWall(k,p,5)){best=d2;foe=p;}
      }
      target=foe || {x:rabbit.x+(k.formation-1)*33,y:rabbit.y-38-12*(k.formation%2)};
      if(foe && best<34*34 && k.hit<=0){
        const dx=foe.x-k.x,dy=foe.y-k.y,d=Math.hypot(dx,dy)||1;
        knockOut(foe,dx/d,dy/d,370,false,true);
        k.hit=.93;
      }
    }else{
      target={x:rabbit.x+k.direction*310,y:rabbit.y+(k.variety%2?165:-195)};
    }
    const dx=target.x-k.x,dy=target.y-k.y,d=Math.hypot(dx,dy);
    if(k.mode==='escape' || d>40){
      k.pathT-=dt;
      if(k.pathT<=0 || !k.route){k.route=Street.next(k,target,11);k.pathT=.24;}
      const routeX=k.route.x-k.x,routeY=k.route.y-k.y,dis=Math.hypot(routeX,routeY)||1;
      const speed=k.mode==='follow'?Math.min(252,110+d*.45):215;
      Street.move(k,routeX/dis*speed*dt,routeY/dis*speed*dt,11);
      k.yaw=Math.atan2(routeX,routeY);
      k.z=Math.abs(Math.sin(k.phase))*11;
    }else k.z*=1-Math.min(1,dt*9);
  }
}
function scatterStreetDebris(p,count){
  while(looseDebris.length+count>35)looseDebris.shift();
  for(let i=0;i<count;i++){
    const angle=i*2.4+p.angle,reach=13+i*4, piece=Street.free(p.x+Math.cos(angle)*reach,p.y+Math.sin(angle)*reach,4);
    looseDebris.push({...piece,dx:Math.cos(angle)*42,dy:Math.sin(angle)*42,height:7+i*2,angle,
      gold:p.def.material==='tin',color:p.def.paint,t:0,life:14,scale:3+i%3});
  }
}
function tickEncounters(dt){
  rangedSpawnDelay=Math.max(0,rangedSpawnDelay-dt);
  RUN.netSnare=Math.max(0,RUN.netSnare-dt);
  for(let i=looseDebris.length-1;i>=0;i--){
    const piece=looseDebris[i];piece.t+=dt;
    if(piece.t>=piece.life)looseDebris.splice(i,1);
  }
  for(const cage of cages.values()){
    cage.mark=Math.max(0,cage.mark-dt);
    if(!cage.hp)cage.swing=Math.min(1,cage.swing+dt*4);
  }
  tickMarbles(dt);tickStreetShots(dt);
  if(state==='play')tickKits(dt);
}
