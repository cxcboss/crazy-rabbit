'use strict';

const LASER_DURATION=6, LASER_RANGE=226, JUMP_DURATION=1.05, JUMP_WINDUP=.105, JUMP_HEIGHT=155;
const ROLL_DURATION=.70, ROLL_CD=1.45;
const ROLL={t:0,cd:0,dx:0,dy:1,blocked:false,hits:new Set()};
const vehicles=[];
let nextVehicleAt=32, nextVehicleKind='patrol';
const beam={on:false,ax:0,ay:0,bx:0,by:0,ux:0,uy:1,age:0,blocked:false,spark:0};
const beamOrigin={x:0,y:0},beamTarget={x:0,y:0};

function resetPowerUps(){
  vehicles.length=0;nextVehicleAt=32;nextVehicleKind='patrol';
  ROLL.t=ROLL.cd=0;ROLL.blocked=false;ROLL.hits.clear();
  beam.on=false;beam.age=0;beam.spark=0;
  resetEyeTrail();
}
function startEyeLaser(){
  const fresh=rabbit.laser<=0;
  rabbit.laser=LASER_DURATION;
  if(!fresh)return;
  beam.age=0;
  showToast('激光眼',NOTICE.power);
  highlightMoment('laser');
  sfx.laser();
}
function updateEyeLaser(dt,realDt=dt){
  beam.on=rabbit.laser>0;
  if(!beam.on)return;
  beam.age+=realDt;
  const aim=rabbit.yaw-rabbit.twirl, ux=Math.sin(aim), uy=Math.cos(aim);
  const fromX=rabbit.x+ux*24*rabbit.size,fromY=rabbit.y+uy*24*rabbit.size;
  const reach=24*rabbit.size+(LASER_RANGE-24*rabbit.size)*sstep(0,.15,beam.age);
  const endX=rabbit.x+ux*reach,endY=rabbit.y+uy*reach;
  beamOrigin.x=fromX;beamOrigin.y=fromY;beamTarget.x=endX;beamTarget.y=endY;
  const fraction=Street.clipEar(beamOrigin,beamTarget,2,rabbit.terraceLot);
  beam.ax=fromX;beam.ay=fromY;beam.ux=ux;beam.uy=uy;beam.blocked=fraction<.999;
  beam.bx=fromX+(endX-fromX)*fraction;beam.by=fromY+(endY-fromY)*fraction;
  rabbit.laser=Math.max(0,rabbit.laser-realDt);
  if(!rabbit.laser)beam.on=false;
  if(!reachesStreet())return;
  const {ax,ay,bx,by}=beam;
  for(const p of people){
    if((p.st!==0 && p.st!==3) || p.hitCD>0 || (p.laserAt??-1)>gtime ||
        Math.abs(p.x-rabbit.x)>LASER_RANGE+30 || Math.abs(p.y-rabbit.y)>LASER_RANGE+30)continue;
    if(segmentContact(ax,ay,bx,by,p.x,p.y,12+9*p.sc)<Infinity){
      p.laserAt=gtime+.47;
      knockOut(p,ux,uy,460,false,true);
    }
  }
  for(const v of vehicles){
    if(v.st===0 && v.cd<=0 && segmentContact(ax,ay,bx,by,v.x,v.y,v.width)<Infinity)hitVehicle(v,ux,uy,1);
  }
  for(const p of streetProps.values()){
    if(p.flight || p.cd>0 || Math.abs(p.x-rabbit.x)>LASER_RANGE+44 || Math.abs(p.y-rabbit.y)>LASER_RANGE+44)continue;
    if(segmentContact(ax,ay,bx,by,p.x,p.y,Math.max(p.rx,p.ry)+6)<Infinity)damageStreetProp(p,ux,uy,390);
  }
  for(const cage of cages.values()){
    if(cage.hp>0 && segmentContact(ax,ay,bx,by,cage.x,cage.y,25)<Infinity)hitCage(cage);
  }
  for(const shot of shots){
    if(!shot.friendly && segmentContact(ax,ay,bx,by,shot.x,shot.y,11)<Infinity)reflectStreetShot(shot);
  }
  beam.spark-=dt;
  if(beam.spark<=0 && beam.blocked){
    beam.spark=.10;
    facadeRay(fromX,fromY,ux,uy,reach,40+SK.h);
    addPart('star',bx,by,38+SK.h,0,0,34,.18,'#ffe3ad',4.6);
  }
}

function useRoll(){
  if(state!=='play' || paused || cardOpen || RUN.done || ROLL.cd>0 || SK.dash>0 || SK.q>0)return;
  const [ix,iy]=inputVec(), length=Math.hypot(ix,iy);
  ROLL.dx=length>.18?ix/length:Math.sin(rabbit.yaw);
  ROLL.dy=length>.18?-iy/length:Math.cos(rabbit.yaw);
  ROLL.t=ROLL_DURATION;ROLL.cd=ROLL_CD;ROLL.blocked=false;ROLL.hits.clear();
  const speed=Math.max(0,rabbit.vx*ROLL.dx+rabbit.vy*ROLL.dy);
  rabbit.vx=ROLL.dx*speed;rabbit.vy=ROLL.dy*speed;
  rabbit.yaw=Math.atan2(ROLL.dx,ROLL.dy);rabbit.spin=0;rabbit.twirl=0;
  for(const ear of ears)ear.hist.length=0;
  rollDust(2);
  sfx.roll();
}

function rollDust(count){
  const {dx,dy}=ROLL;
  for(let i=0,n=accentCount(count);i<n;i++){
    const side=rnd(-13,13), drift=rnd(10,36);
    addPart('dust',rabbit.x-dx*26-dy*side,rabbit.y-dy*26+dx*side,rabbit.elevation+3,
      -dx*drift,-dy*drift,rnd(8,20),rnd(.22,.32),'#e9e2cf',rnd(3,7));
  }
}

function rollHits(fromX,fromY){
  const {dx,dy,hits}=ROLL, toX=rabbit.x, toY=rabbit.y;
  const contact={x:0,y:0};
  let struck=false;
  // Sweep the travelled path so a low frame rate cannot skip a target.
  const touches=(target,radius)=>{
    if(hits.has(target))return false;
    const t=segmentContact(fromX,fromY,toX,toY,target.x,target.y,radius);
    if(t===Infinity)return false;
    contact.x=fromX+(toX-fromX)*t;contact.y=fromY+(toY-fromY)*t;
    if(Street.firstWall(contact,target,0))return false;
    hits.add(target);
    return true;
  };
  for(const p of people){
    if((p.st!==0 && p.st!==3) || p.hitCD>0 || !touches(p,39*rabbit.size+10*p.sc))continue;
    knockOut(p,dx,dy,690,false,true);
    struck=true;
  }
  for(const ball of marbles.values())if(touches(ball,39*rabbit.size+13))pushMarble(ball,dx,dy,425);
  for(const p of streetProps.values()){
    if(!p.flight && p.cd<=0 && touches(p,39*rabbit.size+Math.min(p.rx,p.ry)))damageStreetProp(p,dx,dy,700);
  }
  for(const v of vehicles){
    if(v.st!==0 || v.cd>0 || !touches(v,39*rabbit.size+v.width))continue;
    hitVehicle(v,dx,dy);
    struck=true;
  }
  return struck;
}

function spawnStreetVehicle(kind){
  const y=rabbit.y+316, lane=Street.road(y);
  const site=Street.free(lane.center+(kind==='tank'?-29:30),y,32);
  const hp=kind==='tank'?5:3;
  const v={...site,kind,hp,hp0:hp,width:kind==='tank'?31:27,st:0,yaw:Math.PI,attack:null,
    phase:'approach',t:0,reload:1,cd:0,flash:0,vx:0,vy:0,pathT:0,target:null,spent:false};
  vehicles.push(v);
  sfx.warning(true);
  return v;
}
function hitVehicle(v,ux,uy,amount=1){
  if(v.st!==0 || v.cd>0)return false;
  v.cd=.31;v.flash=.24;v.hp=Math.max(0,v.hp-amount);
  v.vx=ux*(v.kind==='tank'?75:133);v.vy=uy*(v.kind==='tank'?75:133);
  if(v.hp){
    v.attack=null;v.phase='recover';v.t=.65;
    sfx.prop('tin',false);
    return true;
  }
  v.st=2;v.attack=null;v.t=3.1;v.vx*=1.5;v.vy*=1.5;
  score+=v.kind==='tank'?18:10;scoreDirty=true;
  sfx.prop('tin',true);stars(v.x,v.y,31,7);dust(v.x,v.y,12,8);
  const site=Street.free(v.x,v.y,9);
  pickups.push({...site,kind:'coin',golden:true,z:18,vx:0,vy:0,vz:130,t:0,val:5,ph:2});
  if(v.kind==='tank')dropStreetItem('laser',v.x+24,v.y);
  return true;
}
function strikeVehiclesWithEars(){
  for(const v of vehicles){
    if(v.st===0 && v.cd<=0 && Math.abs(v.x-rabbit.x)<200 && Math.abs(v.y-rabbit.y)<215 &&
        earTouches(v.x,v.y,v.width+12,82) && !Street.firstWall(rabbit,v,0)){
      const dx=v.x-rabbit.x,dy=v.y-rabbit.y,d=Math.hypot(dx,dy)||1;
      hitVehicle(v,dx/d,dy/d,rabbit.rage>0?2:1);
    }
  }
}
function tickVehicles(dt){
  if(RUN.t>=nextVehicleAt && vehicles.length<2){
    spawnStreetVehicle(nextVehicleKind);
    nextVehicleAt=RUN.t+(nextVehicleKind==='patrol'?30:37);
    nextVehicleKind=nextVehicleKind==='patrol'?'tank':'patrol';
  }
  for(let i=vehicles.length-1;i>=0;i--){
    const v=vehicles[i];
    v.cd=Math.max(0,v.cd-dt);v.flash=Math.max(0,v.flash-dt);
    const distance=Math.hypot(rabbit.x-v.x,rabbit.y-v.y);
    if(v.st!==0 || distance>1120){
      v.t-=dt;
      if(v.t<=0 || distance>1120){vehicles.splice(i,1);continue;}
      Street.move(v,v.vx*dt,v.vy*dt,v.width);v.vx*=1-dt*4;v.vy*=1-dt*4;
      continue;
    }
    if(v.phase==='windup'){
      v.attack.t+=dt;
      if(v.attack.t<v.attack.wind)continue;
      if(v.kind==='tank'){
        throwStreetShot(v,v.attack,true);
        v.attack=null;v.phase='recover';v.t=1.3;
      }else{v.phase='rush';v.t=.86;v.spent=false;}
      continue;
    }
    if(v.phase==='rush'){
      const a=v.attack,speed=402;
      v.t-=dt;
      const wall=Street.move(v,a.ux*speed*dt,a.uy*speed*dt,v.width);
      if(!v.spent && Math.hypot(rabbit.x-v.x,rabbit.y-v.y)<46 && takeRabbitHit(18)){
        v.spent=true;shoveFrom(v.x,v.y,68);
      }
      if(v.t<=0 || wall.nx || wall.ny){
        v.attack=null;v.phase='recover';v.t=1.15;sfx.wall(280);
        if(wall.nx || wall.ny)dust(v.x,v.y,8,4);
      }
      continue;
    }
    if(v.phase==='recover'){
      v.t-=dt;Street.move(v,v.vx*dt,v.vy*dt,v.width);v.vx*=1-dt*5;v.vy*=1-dt*5;
      if(v.t<=0){v.phase='approach';v.reload=v.kind==='tank'?3.7:2.8;v.target=null;}
      continue;
    }
    v.reload-=dt;
    if(v.reload<=0 && distance<330 && !Street.firstWall(v,rabbit,9)){
      const ux=(rabbit.x-v.x)/(distance||1),uy=(rabbit.y-v.y)/(distance||1);
      v.yaw=Math.atan2(ux,uy);
      v.attack={kind:v.kind==='tank'?'foam':'patrol',x:v.x,y:v.y,tx:rabbit.x,ty:rabbit.y,
        ux,uy,t:0,wind:v.kind==='tank'?1.12:.88};
      v.phase='windup';sfx.warning(true);
      continue;
    }
    if(distance>142){
      v.pathT-=dt;
      if(v.pathT<=0 || !v.target){v.target=Street.next(v,rabbit,v.width);v.pathT=.3;}
      const dx=v.target.x-v.x,dy=v.target.y-v.y,d=Math.hypot(dx,dy)||1,speed=v.kind==='tank'?80:116;
      if(d>3){v.yaw=Math.atan2(dx,dy);Street.move(v,dx/d*speed*dt,dy/d*speed*dt,v.width);}
    }
  }
}
