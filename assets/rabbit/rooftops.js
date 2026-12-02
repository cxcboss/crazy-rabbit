'use strict';

// The stairs and roof use the same lot-space profile for walking, drawing and landing.
function terraceHeight(lot,x,y,pad=0){
  if(!lot || x<lot.x0-pad || x>lot.x1+pad || y<lot.y0-pad || y>lot.y1+pad)return 0;
  const t=lot.terrace;
  if(y>t.laneEnd-pad)return t.height;
  const u=(x-t.entrance)*lot.side;
  return t.height*Math.max(0,Math.min(1,u/t.run));
}

function reachesStreet(){return rabbit.elevation<31;}

function moveAcrossTerrace(body,dx,dy,radius,fixtures){
  const lot=Street.terraceNear(body.x,body.y,radius+Math.abs(dx)+Math.abs(dy)+12);
  const x0=body.x,y0=body.y;
  const wall=Street.move(body,dx,dy,radius,reachesStreet()?fixtures:null,lot);
  if(!lot){
    body.surfaceHeight=0;
    body.terraceLot=null;
    return wall;
  }
  // Sweep in short pieces so rolls can climb a flight or leave its lip in a single frame.
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(body.x-x0),Math.abs(body.y-y0))/7));
  const sx=(body.x-x0)/steps,sy=(body.y-y0)/steps;
  body.x=x0;body.y=y0;
  const pad=radius*.57,t=lot.terrace;
  function blocked(x,y,run){
    const reach=body.elevation+Math.abs(run)*t.height/t.run+.55;
    const height=terraceHeight(lot,x,y,pad);
    // A falling rabbit can continue away even while its paws overlap the lip.
    if(height<=reach)return false;
    return height>terraceHeight(lot,body.x,body.y,pad)+.01 || terraceHeight(lot,x,y)>reach;
  }
  for(let i=0;i<steps;i++){
    if(sx && blocked(body.x+sx,body.y,sx)){wall.nx=-Math.sign(sx);wall.blocker=lot;}
    else body.x+=sx;
    if(sy && blocked(body.x,body.y+sy,sx)){wall.ny=-Math.sign(sy);wall.blocker=lot;}
    else body.y+=sy;
    const support=terraceHeight(lot,body.x,body.y);
    if(!body.falling){
      if(body.elevation-support>Math.max(6,Math.abs(sx)*t.height/t.run+1)){
        body.falling=true;
        body.roofDrop=body.visitedRoof===lot && support===0;
        body.visitedRoof=null;
        body.fallSpeed=SK.q>0?0:Math.min(121,70+Math.hypot(body.vx,body.vy)*.15);
      }else{
        body.elevation=support;
        if(support<t.height)body.visitedRoof=null;
        else if(SK.h<1)body.visitedRoof=lot;
      }
    }
    body.surfaceHeight=support;
  }
  body.terraceLot=body.surfaceHeight>0 || body.falling?lot:null;
  return wall;
}

function tickLedgeFall(body,dt){
  if(body.falling){
    body.fallSpeed-=840*dt;
    body.elevation+=body.fallSpeed*dt;
    if(body.elevation>body.surfaceHeight)return;
    body.elevation=body.surfaceHeight;
    body.falling=false;
    body.fallSpeed=0;
    body.springV=Math.max(body.springV,2.6);
    if(body.surfaceHeight===0)body.terraceLot=null;
    else body.roofDrop=false;
    dust(body.x,body.y,body.surfaceHeight+3,3);
    sfx.foot(0,.85);
  }
  if(body.roofDrop && body.surfaceHeight===0 && SK.q<=0){
    body.roofDrop=false;
    recordRooftopLanding();
  }
}

const TERRACE_PALETTES=[
  ['#90ab9f','#c7d3bb','#f4dbaf','#4d766e','#f5b657'],
  ['#506379','#8290a2','#d6c6c1','#43475d','#6cddd1'],
  ['#83b0a7','#d3bc96','#ffe6aa','#468c90','#ffab5f'],
  ['#9baabb','#b6c8cd','#f3f5ef','#6c8290','#f7ba71'],
  ['#a08c86','#bba59b','#e7c798','#6d616d','#ffbf66']
];

function buildTerraceLot(lot,detailed){
  const t=lot.terrace,side=lot.side,face=t.entrance;
  const [wall,deck,edge,frame,signal]=TERRACE_PALETTES[TM].map(rgb);
  const width=lot.x1-lot.x0,h=t.height,midY=(lot.y0+lot.y1)*.5;
  const fullDepth=lot.y1-lot.y0, stairsDepth=t.laneEnd-lot.y0, stairsY=lot.y0+stairsDepth*.5;
  function box(u,y,z,w,d,height,color,batch=BB.box){
    pushBox(batch,face+side*u,z,-y,w,height,d,color,false);
  }
  function arrow(u,y,z,length){
    // Two inset chevrons, legible from both the road and the low front approach.
    for(const sign of [-1,1]){
      const l=length*.72,angle=side*sign*.66;
      box(u,y+sign*length*.20,z,l,3.7,1.1,signal);
      const at=(BB.box.n-1)*STRIDE,data=BB.box.data,c=Math.cos(angle),s=Math.sin(angle);
      data[at]=c*l; data[at+2]=s*l;
      data[at+8]=-s*3.7; data[at+10]=c*3.7;
    }
  }
  // An occupied single-storey market hall with an open, walkable roof and rear stair tower.
  const hall=width-t.run,rear=fullDepth-stairsDepth;
  box(t.run+hall*.5,midY,(h-4)*.5,hall,fullDepth,h-4,wall,BB.bld);
  box(t.run+hall*.5,midY,h-2,hall,fullDepth,4,deck);
  box(t.run*.5,t.laneEnd+rear*.5,(h-4)*.5,t.run,rear,h-4,wall,BB.bld);
  box(t.run*.5,t.laneEnd+rear*.5,h-2,t.run,rear,4,deck);
  const tread=t.run/t.steps;
  for(let i=0;i<t.steps;i++){
    const top=(i+.5)*h/t.steps+1, u=(i+.5)*tread;
    box(u,stairsY,top*.5,tread+.08,stairsDepth,top,deck);
    box(u-tread*.36,stairsY,top+.25,2,stairsDepth,1,edge);
  }
  box(t.run+hall*.5,lot.y0-.3,h-6,hall,2.8,4,edge);
  box(width,midY,h-5,2.5,fullDepth,4,edge);
  if(!detailed)return;
  const bays=Math.max(2,Math.floor(hall/34)),bay=hall/bays;
  for(let i=0;i<bays;i++){
    const u=t.run+(i+.5)*bay;
    box(u,lot.y0-1,29,bay-6,2.5,33,frame);
    box(u,lot.y0-2.4,33,bay-10,1.4,20,wall);
    box(u,lot.y0-3.2,32,2,1.5,23,edge);
  }
  const outerBays=4;
  for(let i=0;i<outerBays;i++){
    const y=lot.y0+(i+.5)*fullDepth/outerBays;
    box(width+.7,y,27,2.5,fullDepth/outerBays-9,29,frame);
  }
  // The back-side handrail leaves the landing and front lip open.
  for(const i of [0,3,6,9,11]){
    const u=(i+.5)*tread, z=(i+.5)*h/t.steps+1;
    box(u,lot.y0+3,z+6,2.8,2.8,12,frame);
  }
  const railLen=Math.hypot(t.run-tread,h*(1-1/t.steps)),ang=Math.atan2(h,t.run)*side;
  box(t.run*.5,lot.y0+3,h*.5+13,railLen,3.2,3.2,edge);
  const at=(BB.box.n-1)*STRIDE,data=BB.box.data,c=Math.cos(ang),s=Math.sin(ang);
  data[at]=c*railLen;data[at+1]=s*railLen;data[at+4]=-s*3.2;data[at+5]=c*3.2;
  // Inlaid markings run from the entry to an unguarded drop on the loading side.
  for(const u of [-28,-9])arrow(u,stairsY,.9,16);
  for(const u of [t.run+15,width-16])arrow(u,stairsY,h+1.2,18);
  const signY=t.laneEnd+rear*.5;
  box(-2,signY,29,5,rear*.78,32,frame);
  for(let i=0;i<3;i++)box(-4.8,signY+side*(i-1)*5,24+i*4,1.2,5.2,3,signal);
}

const terraceShadow=new Float32Array(18*3*7);
const terraceShadowCircle=Array.from({length:18},(_,i)=>[Math.cos(i*Math.PI/9),Math.sin(i*Math.PI/9)]);
function drawTerraceShadow(){
  const r=rabbit,b=r.terraceLot;
  if(!b || r.surfaceHeight<=0)return;
  let count=0;
  const alpha=.32-.14*Math.min(1,(SK.h+r.elevation-r.surfaceHeight)/100);
  const radius=(29-.037*SK.h)*r.size;
  const t=b.terrace;
  function vertex(x,y,height,opacity){
    // Raise the smooth stair profile above the top of each drawn tread.
    const z=height+(height<t.height?2+t.height/(2*t.steps):.65);
    const at=count++*7;
    terraceShadow[at]=x;terraceShadow[at+1]=z;terraceShadow[at+2]=-y;
    terraceShadow[at+3]=.12;terraceShadow[at+4]=.16;terraceShadow[at+5]=.18;terraceShadow[at+6]=opacity;
  }
  for(let i=0;i<terraceShadowCircle.length;i++){
    const a=terraceShadowCircle[i],c=terraceShadowCircle[(i+1)%terraceShadowCircle.length];
    const ax=r.x+a[0]*radius,ay=r.y+a[1]*radius*.72,cx=r.x+c[0]*radius,cy=r.y+c[1]*radius*.72;
    const az=terraceHeight(b,ax,ay),cz=terraceHeight(b,cx,cy);
    if(!az || !cz || Math.max(Math.abs(az-r.surfaceHeight),Math.abs(cz-r.surfaceHeight))>27)continue;
    vertex(r.x,r.y,r.surfaceHeight,alpha);vertex(ax,ay,az,0);vertex(cx,cy,cz,0);
  }
  if(count)drawFlat(terraceShadow,count,gl.TRIANGLES);
}
