'use strict';

const encounterMatrix=new Float32Array(16), gateMatrix=new Float32Array(16);
const meshCircle=Array.from({length:9},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const cueColors={
  wood:[.98,.73,.42,.78],lure:[.83,.58,.98,.83],plate:[.38,.91,.77,.80],
  ram:[1,.56,.44,.83],prop:[.95,.71,.42,.77]
};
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
function pushRangedGear(p,m){
  const bulk=rgb('#25435a'), trim=rgb(p.type===7?'#d1aaf3':'#edbe77');
  if(p.type===7){
    sceneryRod(m,8,31,7,12,53,8,1.5,bulk);
    for(let i=0;i<8;i++){
      const a=meshCircle[i],b=meshCircle[i+1];
      sceneryRod(m,12+a[0]*8,53+a[1]*8,8,12+b[0]*8,53+b[1]*8,8,1.05,trim);
    }
    sceneryRod(m,5,53,8,19,53,8,.65,trim);
  }else{
    sceneryBall(m,8,34,12,5.1,4.5,8,bulk);
    sceneryBall(m,8,34,18,4.4,4.1,2.6,trim,.28);
    sceneryBall(m,8,34,7,5,4.6,3,trim);
  }
}
function pushKit(x,y,z,yaw,variety,phase,time=2){
  const variant=KIT_COATS[variety], fur=rgb(variant.coat), trim=rgb(variant.trim), inner=rgb(variant.ear), ink=rgb('#323047');
  const squash=.06*Math.sin(phase*2);
  const m=encounterMatrix;
  setW(m,x,z,-y,Math.PI-yaw,squash,5,1+squash,1-squash,1+squash);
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
  const steel=rgb(style.kind==='wood'?'#76543a':'#36455c'), paint=rgb(style.color), latch=rgb('#ffdc8b');
  const base=style.kind==='ram'?28:25,h=style.height, back=-21,front=21;
  const bump=cage.mark*.19*Math.sin(cage.mark*49);
  setW(m,cage.x,0,-cage.y,0,bump,12,1,1,1);
  sceneryBox(m,0,4,0,base*2+8,8,50,steel);
  sceneryBox(m,0,h-3,0,base*2+7,6,49,paint);
  for(const x of [-base,base])for(const z of [back,front]){
    sceneryBox(m,x,h*.5,z,5,h,5,paint);
    sceneryBox(m,x,10,z,7,9,7,steel);
  }
  for(const x of [-base,base]){
    sceneryBox(m,x,12,0,4,4,43,steel);
    for(const z of [-11,0,11])sceneryBox(m,x,h*.49,z,3,h-17,3,paint);
  }
  for(const x of [-14,0,14])sceneryBox(m,x,h*.49,back,3,h-12,3,paint);
  if(style.kind==='lure'){
    sceneryBox(m,0,h+2,0,25,6,23,steel);
    sceneryBall(m,0,h+7,0,7,4,7,paint,.21);
  }else if(style.kind==='plate'){
    sceneryBox(m,0,h+1,0,base*2+8,3,18,steel);
    sceneryBall(m,0,h+4,0,4,3.5,4,paint,.48);
  }else if(style.kind==='ram'){
    sceneryBox(m,0,h,0,base*2+4,5,18,steel);
    for(const x of [-14,0,14])sceneryBox(m,x,h+3,6,7,4,6,paint);
  }
  const door=gateMatrix;
  const angle=hp<1?-1.7*sstep(0,1,swing):0;
  setW(door,cage.x-base+3,0,-cage.y+front+2,angle,bump,12,1,1,1);
  const span=2*base-6;
  sceneryBox(door,span/2,13,0,span,4,4,paint);
  sceneryBox(door,span/2,h-10,0,span,4,4,paint);
  for(let i=0;i<=4;i++)sceneryBox(door,i*span/4,h*.5,0,style.kind==='ram'?4:3,h-19,3,paint);
  if(style.kind==='ram'){
    sceneryRod(door,2,15,2,span-2,h-14,2,2.1,steel);
    sceneryRod(door,2,h-14,2,span-2,15,2,2.1,steel);
  }
  if(hp){
    sceneryBox(door,span*.66,h*.47,3,12,12,5,steel);
    sceneryBall(door,span*.66,h*.47,6,style.kind==='lure'?6:3.7,style.kind==='lure'?6:3.7,1.9,latch,.47);
    if(style.kind==='lure')sceneryBall(door,span*.66,h*.47,7.7,2.6,2.6,.9,steel);
    if(style.kind==='wood' && hp<style.hits)sceneryRod(door,span*.61,h*.50,9,span*.74,h*.38,9,1.15,steel);
  }
  if(cage.plate){
    const plate=cage.plate, active=!hp || cage.press>.08, light=rgb(active?'#a4f7c3':'#4ba6a2');
    capsuleWorld(BB.cap,plate.x,1.4,-plate.y,cage.x,1.4,-cage.y,1.4,light,0,active?.45:.1);
    pushBox(BB.box,plate.x,2,-plate.y,33,4,33,steel,false);
    pushBox(BB.box,plate.x,active?3.6:5,-plate.y,26,4,26,light,false);
    pushBox(BB.box,plate.x,active?5.7:7.1,-plate.y,9,.9,9,rgb('#e4f6c4'),false);
  }
  if(hp)pushKit(cage.x,cage.y,8+Math.sin(gtime*3+cage.variety)*1.5,Math.PI,cage.variety,gtime*3);
}
function drawSpecialProp(p,m,paint){
  const cream=rgb('#f1e1b1'), dark=rgb('#314457'), accent=rgb('#d89462');
  if(p.def.shape==='shed'){
    sceneryBox(m,0,24,0,63,46,45,paint);
    sceneryBox(m,0,51,0,68,9,49,accent);
    sceneryBox(m,0,59,-2,61,9,34,accent);
    sceneryBox(m,0,62,-2,52,7,24,cream);
    sceneryBox(m,0,21,24,28,37,3.3,dark);
    for(const dir of [-1,1]){
      sceneryBox(m,dir*24,32,25,11,12,3,cream);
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
}
function drawPropScar(p,m){
  if(p.hp>=p.def.hits || p.flight || !nearWorld(p.x,p.y,440,620))return;
  const surface=p.def.shape==='shed'?23:p.def.shape==='crate'?18:Math.max(8,p.def.depth*.63);
  const high=p.def.shape==='shed'?45:p.def.shape==='crate'?28:p.def.height*.69;
  const scale=p.def.shape==='shed'?1.45:1, ink=rgb('#3e2c31');
  for(const sign of [-1,1]){
    const surfaceZ=surface*sign;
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
  for(const cage of cages.values())if(nearWorld(cage.x,cage.y) && visibleWithShadow(cage.x,34,-cage.y,38,44,37))drawCage(cage);
  const m=encounterMatrix;
  for(const ball of marbles.values())if(nearWorld(ball.x,ball.y) && visibleWithShadow(ball.x,15,-ball.y,19,18,19)){
    setW(m,ball.x,15,-ball.y,gtime*.4,ball.spin,0,1,1,1);
    sceneryBall(m,0,0,0,14.5,14.5,14.5,rgb('#407d88'),.10);
    sceneryBall(m,0,0,0,14.65,3,14.65,rgb('#ffc976'),.31);
    sceneryBall(m,0,10,4,4.3,3,4.3,rgb('#ffe8b3'),.20);
  }
  for(const k of kits)if(nearWorld(k.x,k.y))pushKit(k.x,k.y,k.z,k.yaw,k.variety,k.phase,k.time);
  for(const p of looseDebris){
    if(!nearWorld(p.x,p.y) || !visibleWithShadow(p.x,7,-p.y,19,15,19))continue;
    const t=Math.min(.44,p.t), f=t/.44, z=p.height*4*f*(1-f);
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
function drawEyeRays(){
  if(!beam.on || state!=='play')return;
  const base=rgb('#fa6caa'), core=rgb('#fff0d9'), transverseX=beam.uy*7*rabbit.size,transverseY=-beam.ux*7*rabbit.size;
  for(const side of [-1,1]){
    const eyeX=side*13.4,eyeY=56.9,eyeZ=22.4,m=_RH;
    const x=m[0]*eyeX+m[4]*eyeY+m[8]*eyeZ+m[12];
    const y=m[1]*eyeX+m[5]*eyeY+m[9]*eyeZ+m[13];
    const z=m[2]*eyeX+m[6]*eyeY+m[10]*eyeZ+m[14];
    const tx=beam.bx+side*transverseX*.36,tz=-(beam.by+side*transverseY*.36),endHeight=beam.z*.62;
    capsuleWorld(BB.capHi,x,y,z,tx,endHeight,tz,3,base,.09,.88);
    capsuleWorld(BB.capHi,x,y+.8,z,tx,endHeight+.8,tz,1.4,core,.17,1.15);
    sceneryBall(m,eyeX,eyeY,eyeZ,2.1,2.1,2.1,core,.85);
  }
}
function nearEncounterCue(){
  let best=null, nearest=172*172;
  for(const cage of cages.values()){
    if(!cage.hp)continue;
    const d2=(cage.x-rabbit.x)**2+(cage.y-rabbit.y)**2;
    if(d2<nearest){best=cage;nearest=d2;}
  }
  if(best)return best;
  nearest=138*138;
  for(const p of streetProps.values()){
    if(p.flight || !p.special)continue;
    const d2=(p.x-rabbit.x)**2+(p.y-rabbit.y)**2;
    if(d2<nearest){best=p;nearest=d2;}
  }
  return best;
}
function encounterCallout(label,detail,x,y,color){
  const main=labelSprite(label,color),sub=labelSprite(detail,'#fff2d5');
  const width=Math.max(main.width/LABEL_SIZE*14,sub.width/LABEL_SIZE*12)+11;
  const left=clamp(x-width*.5,5,Math.max(5,w-width-5));
  ctx.fillStyle='#19283aef';
  ctx.beginPath();ctx.roundRect(left,y-24,width,39,8);ctx.fill();
  ctx.strokeStyle='#fff4d56b';ctx.lineWidth=1;ctx.stroke();
  paintLabel(label,color,left+width*.5,y-13,14);
  paintLabel(detail,'#fff2d5',left+width*.5,y+3,12);
}
function drawEncounterLabels(cue){
  if(state!=='play')return;
  if(cue){
    const a=P(cue.x,cue.y,(cue.style?.height||cue.def.height)+25);
    if(a.x>-30 && a.x<w+30 && a.y>35 && a.y<h-37){
      if(cue.style)encounterCallout(cue.style.title,cue.hp<cue.style.hits?cue.style.tip:cue.style.help,a.x,a.y,cue.style.color);
      else encounterCallout(cue.def.shape==='shed'?'可拆小屋':cue.reward?'补给道具':'可破坏',cue.hp===cue.def.hits?'甩耳或推撞':'再撞一下',a.x,a.y,'#ffd798');
    }
  }
  for(const p of people){
    if(p.type!==4 || p.hp<=0 || !nearWorld(p.x,p.y,400,760))continue;
    const a=P(p.x,p.y,p.sc*57+p.z);
    if(a.x<18 || a.x>w-18 || a.y<32 || a.y>h-42)continue;
    paintLabel('Boss','#ff9d93',a.x,a.y-13,12);
    ctx.fillStyle='#281f2e';ctx.beginPath();ctx.roundRect(a.x-23,a.y-4,46,6,3);ctx.fill();
    ctx.fillStyle='#fc7b75';ctx.fillRect(a.x-21,a.y-2,42*p.hp/p.hp0,2);
  }
}
