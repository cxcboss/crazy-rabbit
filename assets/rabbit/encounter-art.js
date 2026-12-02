'use strict';

const encounterMatrix=new Float32Array(16), gateMatrix=new Float32Array(16);
const meshCircle=Array.from({length:9},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const pickupColors={
  coin:'#ffd77a',carrot:'#ffb069',rage:'#ff805e',laser:'#fb96c7',heal:'#9cf0bc'
};
function sceneryBox(matrix,x,y,z,sx,sy,sz,color,emission=0){
  pushSphere(BB.box,matrix,x,y,z,sx,sy,sz,color,.08,emission,0);
}
function sceneryBall(matrix,x,y,z,sx,sy,sz,color,emission=0){
  pushSphere(BB.sph,matrix,x,y,z,sx,sy,sz,color,.20,emission,0);
}
function sceneryRod(matrix,ax,ay,az,bx,by,bz,r,color,emission=0){
  pushCapsule(BB.cap,matrix,ax,ay,az,bx,by,bz,r,color,.1,emission);
}
function nearWorld(x,y,xr=470,yr=770){
  return Math.abs(x-camX)<xr && y>camY-420 && y<camY+yr;
}
function pushRangedGear(p,m,hx,hy,hz){
  const bulk=rgb('#25435a'), trim=rgb(p.type===7?'#d1aaf3':'#edbe77');
  if(p.type===7){
    const x=hx+4,y=hy+18,z=hz+1;
    sceneryRod(m,hx,hy,hz,x,y,z,1.5,bulk);
    for(let i=0;i<8;i++){
      const a=meshCircle[i],b=meshCircle[i+1];
      sceneryRod(m,x+a[0]*8,y+a[1]*8,z,x+b[0]*8,y+b[1]*8,z,1.05,trim);
    }
    sceneryRod(m,x-7,y,z,x+7,y,z,.65,trim);
  }else{
    sceneryBall(m,hx,hy+2,hz+4.5,5.1,4.5,8,bulk);
    sceneryBall(m,hx,hy+2,hz+11,4.4,4.1,2.6,trim,.28);
    sceneryBall(m,hx,hy+2,hz-1,5,4.6,3,trim);
  }
}
function pushKit(x,y,z,yaw,variety,phase,time=2,scale=1){
  const variant=KIT_COATS[variety], fur=rgb(variant.coat), trim=rgb(variant.trim), inner=rgb(variant.ear), ink=rgb('#323047');
  const squash=.06*Math.sin(phase*2);
  const m=encounterMatrix;
  setW(m,x,z,-y,Math.PI-yaw,squash,5,(1+squash)*scale,(1-squash)*scale,(1+squash)*scale);
  const square=variant.shape==='square', fan=variant.shape==='fan', lop=variant.shape==='lop';
  const round=variant.shape==='round',split=variant.shape==='split';
  sceneryBall(m,0,11,-2,round?13:10,11,9,fur);
  if(square)sceneryBox(m,0,24,2,22,18,15,fur);else sceneryBall(m,0,24,2,fan?13:11,9,9,fur);
  sceneryBall(m,0,16,6,8,4,5,trim);
  sceneryBall(m,0,8,-10,4.5,4,4.5,trim);
  for(const dir of [-1,1]){
    const down=lop && dir>0 || split && dir<0, tall=variant.shape==='tall';
    const endX=dir*(fan?19:down?14:round?8:10),endY=down?27:tall?53:fan?45:43;
    sceneryRod(m,dir*5,31,1,endX,endY,1,fan?3.8:down?3.7:2.8,fur);
    sceneryRod(m,dir*5.5,32,3.3,endX,endY-1,3.3,fan?2.2:1.65,inner);
    sceneryBall(m,dir*4.6,25,10,1.15,2.1,1.05,ink);
    sceneryBall(m,dir*6,4,4+dir*Math.sin(phase)*3,4.3,3,5,fur);
  }
  sceneryBall(m,0,21,10.5,1.7,1.3,1.25,inner);
  if(split)sceneryBall(m,-6,26,8.2,4,4.5,2,trim);
  if(square || fan)sceneryBall(m,7,15,9,3.6,2.3,2,inner);
  if(time<.38)sceneryBall(m,0,33,3,1,1,1,trim,.6);
}
function drawCage(cage){
  const {style,hp,swing}=cage, m=encounterMatrix;
  const paint=rgb(style.color), dark=rgb('#594a52'), birch=rgb('#f5d49a'), light=rgb('#fff1ce');
  const base=style.halfWidth,h=style.height;
  const bump=cage.mark*.14*Math.sin(cage.mark*45);
  setW(m,cage.x,0,-cage.y,0,bump,10,1,1,1);
  // Raised straw floor, open front and a narrow arched handle leave all faces visible.
  sceneryBox(m,0,5,0,base*2+8,8,55,dark);
  sceneryBox(m,0,9,0,base*2+4,5,52,birch);
  sceneryBox(m,0,16,-23,base*2,13,5,paint);
  for(const side of [-1,1]){
    const x=base*side;
    sceneryBox(m,x,15,0,5,12,51,paint);
    sceneryRod(m,x,12,-21,x,h-10,-21,2.6,paint);
    sceneryRod(m,x,h-10,-21,x*.66,h+1,-21,2.6,paint);
    sceneryRod(m,x,11,23,x,32,23,2.4,dark);
    sceneryBall(m,x,33,23,4,4,4,birch);
    sceneryRod(m,x,30,22,x,h-12,-21,2,paint);
  }
  sceneryBox(m,0,h,-21,base*1.35,4,5,paint);
  if(style.kind==='mint'){
    // A scalloped half-awning shades the back rail only.
    for(let i=-2;i<=2;i++)sceneryBox(m,i*base*.36,h-2,-19,base*.36,5,13,i%2?light:paint);
  }else if(style.kind==='heavy'){
    for(const side of [-1,1]){
      sceneryBox(m,side*base,18,0,6,12,23,paint);
      sceneryBall(m,side*base,24,14,4,4,4,light);
    }
  }else if(style.kind==='iron'){
    sceneryRod(m,-base*.75,h-5,-22,base*.75,h-5,-22,1.7,birch);
  }
  // A carrot crest sits on the arch, above the ears.
  sceneryBall(m,0,h+3,-18,5.4,8,4.2,rgb('#f68d50'),.21);
  sceneryRod(m,0,h+9,-18,4,h+15,-18,2.3,rgb('#79ab72'));
  const door=gateMatrix,angle=hp?0:1.72*sstep(0,1,swing);
  setW(door,cage.x,9,-cage.y+24,0,angle,0,1,1,1);
  sceneryBox(door,0,5,0,base*2,8,3,birch);
  sceneryBox(door,0,19,0,base*2,3.2,3.2,paint);
  for(const k of [-.72,-.24,.24,.72])sceneryBox(door,k*base,11,0,2.5,17,3.2,paint);
  if(hp){
    sceneryBox(door,base*.78,20,3,7,8,4,dark);
    sceneryBall(door,base*.78,21,5,2.7,3,1.5,light,.45);
    // A paper transfer tag stays on the closed gate, below the rabbits' faces.
    const tagX=-base*.56;
    sceneryBox(door,tagX,13,3.2,18,11,1.6,light);
    sceneryBox(door,tagX-5,13,4.3,4,8,.8,rgb('#ab594c'));
    sceneryBox(door,tagX+2,15,4.3,6,1,.8,dark);
    sceneryBox(door,tagX+1,12,4.3,4,1,.8,dark);
    for(const [i,kit] of cage.occupants.entries()){
      const phase=gtime*3.4+i*2.4;
      pushKit(cage.x+kit.offset,cage.y+kit.depth,10+Math.max(0,Math.sin(phase))*3,
        Math.PI+.20*Math.sin(phase*.45),kit.variety,phase,2,cage.occupants.length===3?.91:1.07);
    }
  }
}
function drawRoadsideObject(p,m){
  const trim=TM===1?NEONS[Math.floor(p.tint*NEONS.length)]:PARASOL[Math.floor(p.tint*PARASOL.length)];
  if(p.kind==='lamp'){
    sceneryRod(m,0,0,0,0,92,0,2,POLE);
    if(TM===1)sceneryBall(m,0,98,0,7,8,7,trim,.9);
    else{
      sceneryRod(m,0,92,0,18,98,0,1.7,POLE);
      sceneryBall(m,20,96,0,6,3.4,5,LAMP,.9);
    }
  }else if(p.kind==='signpost'){
    sceneryRod(m,0,0,0,0,78,0,2,POLE);
    sceneryBox(m,7,78,0,5,37,32,trim,.9);
  }else if(p.kind==='bollard'){
    sceneryRod(m,0,1,0,0,23,0,5,POLE);
    sceneryBall(m,0,24,0,5.3,2.2,5.3,trim,.8);
  }else if(p.kind==='snowman'){
    for(const [h,r] of [[11,12],[29,9],[44,7]])sceneryBall(m,0,h,0,r,r,r,WHITE);
    sceneryBall(m,0,36,0,9.5,2.6,9.5,rgb('#d64e49'));
    sceneryRod(m,0,44,5,0,43,15,1.7,rgb('#ff8a2a'));
    for(const x of [-2.6,2.6])sceneryBall(m,x,46,5.4,1,1,1,C_DARK);
    sceneryBall(m,0,49.5,0,8,1,8,C_DARK);sceneryBox(m,0,53,0,8,7,8,C_DARK);
  }else if(p.kind==='mat'){
    sceneryBox(m,0,1,0,24,2,43,trim);
    sceneryRod(m,-11,3,-20,11,3,-20,3,trim);
  }else{
    sceneryBall(m,0,35,0,8,35,3,trim);
    sceneryBox(m,0,35,3,2,48,1.4,WHITE);
  }
}
function drawSpecialProp(p,m,paint){
  const cream=rgb('#f1e1b1'), dark=rgb('#314457'), accent=rgb('#d89462');
  if(p.def.shape==='shed'){
    sceneryBox(m,0,24,0,63,46,45,paint);
    sceneryBox(m,0,51,0,68,9,49,accent);
    sceneryBox(m,0,59,-2,61,9,34,accent);
    if(p.hp>=3)sceneryBox(m,0,62,-2,p.hp===3?36:52,7,24,cream);
    sceneryBox(m,0,21,24,28,37,3.3,dark);
    for(const dir of [-1,1]){
      if(p.hp>=3 || dir<0)sceneryBox(m,dir*24,32,25,11,12,3,cream);
      sceneryBox(m,dir*30,25,0,2.5,25,31,cream);
    }
    sceneryBox(m,0,20,27,23,4,3,accent);
    sceneryBox(m,0,12,27,23,4,3,accent);
    sceneryBox(m,0,2,24,66,3,18,dark);
    sceneryBall(m,0,39,27,4.6,4.6,2,cream,.33);
  }else if(p.def.shape==='crate'){
    sceneryBox(m,0,18,0,40,34,35,paint);
    for(const y of [7,29])sceneryBox(m,0,y,18,42,4,4,cream);
    sceneryRod(m,-16,7,20,16,29,20,2,cream);
  }else if(p.def.shape==='sign'){
    sceneryBox(m,0,3,0,25,5,23,dark);
    sceneryRod(m,0,3,0,0,49,0,3,dark);
    sceneryBox(m,0,49,0,33,22,6,paint);
    sceneryBox(m,0,49,3.2,18,3,1.5,dark);
    sceneryRod(m,2,54,4,8,49,4,1.5,dark);
    sceneryRod(m,8,49,4,2,44,4,1.5,dark);
  }else{
    sceneryBall(m,0,6,0,14,5,14,dark);
    sceneryRod(m,0,8,0,0,32,0,9,paint);
    sceneryBall(m,0,35,0,10,5,10,paint);
    sceneryRod(m,-14,24,0,14,24,0,4.4,cream);
  }
  if(p.reward && !p.flight){
    const y=p.def.height+4, glint=rgb(pickupColors[p.reward]);
    sceneryBall(m,0,y,0,6.8,4.8,6.8,glint,.82);
    sceneryBall(m,-1,y+2,2,2.4,1.8,2.4,rgb('#fff4df'),.9);
  }
}
function drawPropScar(p,m){
  if(p.hp>=p.def.hits || p.flight || !nearWorld(p.x,p.y,440,620))return;
  const surface=p.def.shape==='shed'?23:p.def.shape==='crate'?18:Math.max(8,p.def.depth*.63);
  const high=p.def.shape==='shed'?45:p.def.shape==='crate'?28:p.def.height*.69;
  const scale=p.def.shape==='shed'?1.45:1, ink=rgb('#3e2c31');
  for(const sign of [-1,1]){
    const surfaceZ=surface*sign;
    const stage=p.def.hits-p.hp;
    if(stage>1)sceneryRod(m,-2*scale,high-13*scale,surfaceZ,-9*scale,high-(13+stage*2)*scale,surfaceZ,1.35,ink);
    if(stage>2)sceneryRod(m,10*scale,high-10*scale,surfaceZ,13*scale,high-5*scale,surfaceZ,1.4,ink);
    sceneryRod(m,-6*scale,high,surfaceZ,2*scale,high-8*scale,surfaceZ+sign,1.18,ink);
    sceneryRod(m,2*scale,high-8*scale,surfaceZ+sign,-2*scale,high-13*scale,surfaceZ+sign,1.18,ink);
    sceneryRod(m,2*scale,high-8*scale,surfaceZ+sign,10*scale,high-10*scale,surfaceZ,1.05,ink);
  }
}
function pushCollectible(c,bob){
  const kind=c.kind||'carrot', glow=rgb(pickupColors[kind]), yaw=gtime*2.6+c.ph, z=c.z+bob;
  const scale=1.75+Math.min(.98,(Math.max(1,c.val)-1)*.10);
  const pulse=.65+.34*Math.sin(gtime*5+c.ph);
  if(kind==='carrot'){
    pushCarrot(c.x,c.y,z,yaw,scale,.22*Math.sin(gtime*3+c.ph));
    sceneryBall(_PW,6.6,15+pulse*3,1,1.4,2.1,1.4,rgb('#fff4c8'),.58);
    return;
  }
  const m=encounterMatrix;
  setW(m,c.x,z+9,-c.y,yaw,.12,4,scale,scale,scale);
  sceneryBall(m,0,6,0,8.5,8.5,2.8,glow,.23+pulse*.32);
  if(kind==='coin'){
    sceneryBall(m,0,6,0,6.5,6.5,3.15,rgb('#ffe3a1'),.33);
    const rim=rgb('#dd9c34');
    for(const z of [-3.5,3.5])sceneryRod(m,0,3,z,0,9,z,1.16,rim,.14);
  }else{
    const pill=rgb('#fff1cf');
    if(kind==='laser'){
      for(const z of [-2.4,2.4])for(const x of [-2.9,2.9])sceneryBall(m,x,6,z,1.32,3,1.65,pill,.62);
    }else if(kind==='heal'){
      sceneryBox(m,0,6,0,8,2.4,6,pill,.45);sceneryBox(m,0,6,0,2.4,8,6,pill,.45);
    }else{
      sceneryRod(m,-3.6,4,3,3.4,9,3,1.45,pill,.62);
      sceneryRod(m,-3.6,4,-3,3.4,9,-3,1.45,pill,.62);
    }
  }
  if(c.golden || kind!=='coin')sceneryBall(m,8.5,10+pulse*4,1,1.5,2.8,1.5,rgb('#fff4cc'),.85);
}
function drawVehicle(v){
  const tank=v.kind==='tank',m=encounterMatrix,damaged=v.st!==0;
  const body=rgb(damaged?'#595962':tank?'#678f73':'#5d90a6'), dark=rgb('#2e4050'), pale=rgb('#f5e5c5');
  setW(m,v.x,0,-v.y,Math.PI-v.yaw,damaged?.12:v.flash*.21,18,1,1,1);
  if(tank){
    sceneryBox(m,0,16,0,59,19,69,body);
    for(const side of [-1,1])sceneryBox(m,side*28,9,0,14,15,66,dark);
    for(const side of [-1,1])for(const z of [-23,0,23])sceneryBall(m,side*34,9,z,3,7,7,pale);
    sceneryBall(m,0,30,0,22,12,19,body);
    sceneryRod(m,0,33,8,0,34,32,6.5,dark);
    sceneryBall(m,0,34,36,8,8,5,rgb('#f5bb86'),damaged?0:.37);
    sceneryBall(m,0,34,40,4.4,4.4,2.5,rgb('#ffe6c2'),damaged?0:.6);
  }else{
    sceneryBall(m,0,14,0,26,11,37,body);
    sceneryBox(m,0,16,0,48,11,65,pale);
    sceneryBall(m,0,24,-4,22,15,23,rgb('#456374'));
    sceneryBox(m,0,26,-3,40,12,28,rgb('#7fbdc2'));
    for(const side of [-1,1])for(const z of [-23,22])sceneryBall(m,side*22,8,z,6,8,9,dark);
    sceneryBox(m,0,41,-2,27,3,8,dark);
    const flash=!damaged && (v.phase==='windup' || v.phase==='rush')?.82:.24;
    sceneryBall(m,-7,43,-2,6,3.6,5,rgb('#e78678'),flash);
    sceneryBall(m,7,43,-2,6,3.6,5,rgb('#6acdf3'),flash);
  }
  if(!damaged)for(const side of [-1,1])sceneryBall(m,side*15,18,tank?33:36,4.3,3.8,2.9,pale,.34);
}
function drawEncounterModels(){
  if(state==='menu')return;
  for(const cage of cages.values())if(nearWorld(cage.x,cage.y) && visibleWithShadow(cage.x,34,-cage.y,cage.style.halfWidth+7,52,38))drawCage(cage);
  const m=encounterMatrix;
  for(const ball of marbles.values())if(nearWorld(ball.x,ball.y) && visibleWithShadow(ball.x,15,-ball.y,19,18,19)){
    setW(m,ball.x,15,-ball.y,gtime*.4,ball.spin,0,1,1,1);
    sceneryBall(m,0,0,0,14.5,14.5,14.5,rgb('#407d88'),.10);
    sceneryBall(m,0,0,0,14.65,3,14.65,rgb('#ffc976'),.31);
    sceneryBall(m,0,10,4,4.3,3,4.3,rgb('#ffe8b3'),.20);
  }
  for(const k of kits)if(nearWorld(k.x,k.y))pushKit(k.x,k.y,k.z,k.yaw,k.variety,k.phase,k.time,1.22);
  for(const p of looseDebris){
    if(!nearWorld(p.x,p.y) || !visibleWithShadow(p.x,7,-p.y,19,15,19))continue;
    const t=Math.min(.44,p.t), f=t/.44, z=(p.startZ||0)*(1-f)+p.height*4*f*(1-f);
    setW(m,p.x+p.dx*t,z+3,-(p.y+p.dy*t),p.angle,t*9,0,1,1,1);
    sceneryBox(m,0,0,0,p.scale*2.6,p.scale*.65,p.scale*1.5,rgb(p.color));
    if(p.gold)sceneryBox(m,1,1,2,p.scale*1.3,1.8,2.2,rgb('#d1c4b4'));
  }
  for(const v of vehicles)if(nearWorld(v.x,v.y) && visibleWithShadow(v.x,20,-v.y,46,30,50))drawVehicle(v);
  for(const shot of shots){
    if(!nearWorld(shot.x,shot.y))continue;
    const direction=Math.atan2(shot.vx,shot.vy);
    setW(m,shot.x,shot.z,-shot.y,Math.PI-direction,shot.age*4,0,1,1,1);
    const color=rgb(shot.friendly?'#76e4cd':shot.kind==='net'?'#d9a8f5':'#ffb879');
    if(shot.kind==='foam'){
      const k=shot.heavy?1.48:1;
      sceneryBall(m,0,0,0,5.7*k,5.7*k,8.5*k,color,.85);
      sceneryRod(m,0,0,-14*k,0,0,0,2.2*k,color,.48);
    }else{
      for(let i=0;i<8;i++){
        const a=meshCircle[i],b=meshCircle[i+1];
        sceneryRod(m,a[0]*15,a[1]*15,0,b[0]*15,b[1]*15,0,1.25,color,.52);
      }
      sceneryRod(m,-15,0,0,15,0,0,1,color,.31);
      sceneryRod(m,0,-15,0,0,15,0,1,color,.31);
      sceneryRod(m,-10,-10,0,10,10,0,.8,color,.31);
    }
  }
}
function nearEncounterCue(){
  let best=null, nearest=470*470;
  const actionDistance=(CAGE_REACH+(rabbit.size-1)*25)**2;
  const busy=moment.strength>.25 || (performance.now()<noticeUntil && noticePriority>=NOTICE.power);
  for(const cage of cages.values()){
    if(!cage.hp)continue;
    const d2=(cage.x-rabbit.x)**2+(cage.y-rabbit.y)**2;
    if(d2>=nearest || (busy && d2>actionDistance))continue;
    const p=P(cage.x,cage.y,cage.style.height+20);
    if(p.x<8 || p.x>w-8 || p.y<67 || p.y>h-118)continue;
    if(Street.firstWall(rabbit,cage,0))continue;
    best={cage,x:p.x,y:p.y,close:d2<=actionDistance};
    nearest=d2;
  }
  return best;
}
function nextCageWaypoint(){
  let target=null,nearest=Infinity;
  for(const cage of cages.values()){
    if(!cage.hp)continue;
    const distance=(cage.x-rabbit.x)**2+(cage.y-rabbit.y)**2;
    if(distance<nearest){target=cage;nearest=distance;}
  }
  if(!target){
    // Returning along a street of open cages should point to the next unopened batch.
    const row=Math.floor(rabbit.y/Street.period);
    for(let span=1;!target;span++){
      for(const next of [row+span,row-span]){
        if(cageHistory.has('cage/'+next+'/0') && cageHistory.has('cage/'+next+'/1'))continue;
        const y=(next+.4)*Street.period;
        target={x:Street.road(y).center,y};
        break;
      }
    }
  }
  return reachesStreet()?Street.next(rabbit,target,BODY_CLEARANCE):target;
}
function drawRouteMarker(target,label,inWorld=false){
  const height=target.h || 0;
  const point=P(target.x,target.y,height+17);
  const visible=inWorld && point.x>32 && point.x<w-32 && point.y>155 && point.y<h-135;
  const dx=target.x-rabbit.x,dy=target.y-rabbit.y;
  const distance=Math.hypot(dx,dy)||1;
  const fromHeight=rabbit.elevation+36;
  const start=P(rabbit.x,rabbit.y,fromHeight);
  const tip=P(rabbit.x+dx/distance*55,rabbit.y+dy/distance*55,fromHeight);
  const angle=visible?Math.PI/2:Math.atan2(tip.y-start.y,tip.x-start.x);
  const ux=Math.cos(angle),uy=Math.sin(angle);
  const halfW=Math.max(50,w/2-39), halfH=Math.max(38,h/2-155);
  const scale=1/Math.max(Math.abs(ux)/halfW,Math.abs(uy)/halfH);
  const x=visible?point.x:w/2+ux*scale, y=visible?point.y-15:h/2+uy*scale;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const arrowTip=visible?17:24;
  ctx.beginPath();ctx.moveTo(arrowTip,0);ctx.lineTo(arrowTip-10,-5);ctx.lineTo(arrowTip-10,5);ctx.closePath();
  ctx.fillStyle='#f7dfaf';ctx.fill();ctx.restore();
  ctx.beginPath();ctx.roundRect(x-18,y-10,36,20,7);
  ctx.fillStyle='#29434a';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#efcd93';ctx.stroke();
  paintLabel(label,'#fff1d5',x,y,13);
}
function drawRooftopRoute(){
  if(rabbit.falling)return;
  const row=Math.round((rabbit.y-Street.period*.3)/(3*Street.period))*3;
  const lot=rabbit.terraceLot || Street.buildings(row).find(b=>b.terrace);
  if(!lot)return;
  const t=lot.terrace, y=(lot.y0+t.laneEnd)*.5;
  if(rabbit.visitedRoof===lot){
    drawRouteMarker({x:lot.side>0?lot.x1:lot.x0,y,h:t.height},'跃下',true);
  }else if(rabbit.surfaceHeight>0){
    drawRouteMarker({x:t.entrance+lot.side*(t.run+12),y,h:t.height},'天台',true);
  }else{
    drawRouteMarker({x:t.entrance-lot.side*14,y},'外梯',true);
  }
}
function drawRescueSignal(cue){
  const showAction=cue.close && (performance.now()>=noticeUntil || noticePriority<NOTICE.danger);
  const shipment=RUN.lv && !cue.close;
  const width=shipment?124:108, height=showAction?51:33, center=clamp(cue.x,width*.5+6,w-width*.5-6);
  const base=cue.y+(reducedMotion.matches?0:Math.sin(gtime*4)*2);
  const pointer=clamp(cue.x,center-width*.5+11,center+width*.5-11);
  ctx.fillStyle='#852e43';ctx.strokeStyle='#ffdfb6';ctx.lineWidth=2.4;ctx.lineJoin='round';
  ctx.beginPath();ctx.roundRect(center-width*.5,base-height,width,height,11);ctx.stroke();ctx.fill();
  ctx.beginPath();ctx.moveTo(pointer-6,base-1);ctx.lineTo(pointer,base+8);ctx.lineTo(pointer+8,base-1);
  ctx.stroke();ctx.fill();
  paintLabel(shipment?'待运实验兔':'救救我！','#fff9e5',center,base-height+16,shipment?17:21);
  if(showAction)paintLabel('滚动开门','#ffdfae',center,base-13,13);
}
function drawEncounterLabels(cue,roofGoal){
  if(state!=='play')return;
  if(roofGoal)drawRooftopRoute();
  else if(cue)drawRescueSignal(cue);
  else if(pendingRescueCount()>0)drawRouteMarker(nextCageWaypoint(),'兔笼');
  for(const p of people){
    if(p.type!==4 || p.hp<=0 || !nearWorld(p.x,p.y,400,760))continue;
    const a=P(p.x,p.y,p.sc*57+p.z);
    if(a.x<18 || a.x>w-18 || a.y<32 || a.y>h-42)continue;
    paintLabel('Boss','#ff9d93',a.x,a.y-13,12);
    ctx.fillStyle='#281f2e';ctx.beginPath();ctx.roundRect(a.x-23,a.y-4,46,6,3);ctx.fill();
    ctx.fillStyle='#fc7b75';ctx.fillRect(a.x-21,a.y-2,42*p.hp/p.hp0,2);
  }
}
