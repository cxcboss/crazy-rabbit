'use strict';

// Painted once into the same atlas as the shop signs. A whole window bay is
// one instance, including its recess, transom, shutters and window bars.
function paintDistrictWindows(g){
  const colors=[
    ['#436a60','#82a89a','#e6d4ac','#82a298'],
    ['#354354','#bf9e8e','#77818e','#667d92'],
    ['#62817d','#aacac1','#e8d8b7','#88aea6'],
    ['#69594d','#c9a980','#ae8c6c','#947a60'],
    ['#465e63','#9cb8b5','#b7c5bc','#728b87']
  ];
  for(let district=0;district<colors.length;district++)for(let door=0;door<2;door++){
    const id=20+district*2+door,[ink,glass,frame,shutter]=colors[district];
    g.save();g.translate((id%4)*256,Math.floor(id/4)*64);
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
    rect(0,0,256,64,frame);rect(5,3,246,56,ink);
    if(district===4 && door){
      rect(9,5,238,50,'#a9bcb4');
      for(let y=10;y<53;y+=7)rect(10,y,236,2,'#839992');
      rect(32,15,44,11,'#667f80');rect(83,15,44,11,'#667f80');
      rect(8,54,240,5,'#636f69');rect(203,39,17,3,'#596f70');
    }else{
      const shuttered=!door && (district===0 || district===2);
      const left=shuttered?42:12,right=256-left;
      const panes=door?2:district===1 || district===4?4:3;
      const bay=(right-left)/panes;
      for(let p=0;p<panes;p++){
        const x=left+p*bay;
        rect(x+3,7,bay-6,47,glass);
        rect(x+3,7,bay-6,8,shutter);
        rect(x+3,26,bay-6,2,frame);
        if(door){
          rect(x+3,40,bay-6,14,shutter);
          rect(x+bay*(p?.28:.72),30,4,8,frame);
        }
      }
      if(shuttered)for(const x of [9,right+2]){
        rect(x,7,32,47,shutter);
        for(let y=10;y<53;y+=6)rect(x+3,y,26,2,ink);
      }
      if(district===3)rect(0,56,256,8,'#e0e4df');
    }
    g.restore();
  }
}

function facadePanel(x,y,z,width,height,depth,tile){
  pushBox(BB.box,x,y,z,width,height,depth,WHITE,false);
  // addBuildings adds the building-occlusion offset of two to each instance.
  BB.box.data[(BB.box.n-1)*STRIDE+23]=8+tile;
}
function markRoofFinish(){BB.box.data[(BB.box.n-1)*STRIDE+23]=4;}

// Koon Seng Road shopfronts: a party wall separates each narrow address,
// with a shaded five-foot way and paired shutters facing the street.
function shophouseUpper(lot,x,y,z,w,d,wall,trim,roof,detailed){
  const side=lot.side,street=x-side*w*.5,upper=29+lot.scale*9;
  const count=d>145?3:2,span=d/count;
  const ledge=(cx,cy,cz,ww,h,dd,c)=>pushBox(BB.box,cx,cy,cz,ww,h,dd,c,false);
  const plaster=[wall,mixC(wall,trim,.24),mixC(wall,rgb('#a1b9a3'),.23)];
  for(let i=0;i<count;i++){
    const zz=z-d*.5+span*(i+.5),rise=i===1?5:0,top=y+upper+rise,c=plaster[i];
    pushBox(BB.bld,x,(y+top)*.5,zz,w,top-y,span-.7,c,false);
    ledge(x,top+1,zz,w+3,3,span-.4,trim);
    ledge(x,top+3,zz,w-4,2,span-3,roof);markRoofFinish();
    if(i===1){
      ledge(street+side*2,top+6,zz,6,8,span*.68,c);
      ledge(street+side*2,top+10,zz,7,2,span*.70,trim);
    }
    if(!detailed)continue;
    facadePanel(street-side*.8,y+upper*.54,zz,2.2,upper*.65,span*.74,20);
    ledge(street-side,top-7,zz,3,2.2,span,trim);
    ledge(street-side*6,27,zz,15,4,span,trim);
    for(const edge of [-1,1]){
      ledge(street-side*12,13,zz+edge*(span*.5-2),3.6,26,3.8,trim);
    }
  }
  if(detailed){
    for(const s of [-1,1])facadePanel(x+s*w*.205,y+upper*.53,z+d*.5+.8,w*.34,upper*.63,2,20);
    ledge(x,y+upper*.13,z+d*.5+.8,w*.89,2,3.4,trim);
  }
}

// Sloping steel members share the cached box batch with the rest of a crane.
function harborGirder(ax,ay,az,bx,by,bz,size,color){
  const dx=bx-ax,dy=by-ay,dz=bz-az,len=Math.hypot(dx,dy,dz);
  const horizontal=Math.hypot(dx,dz);
  if(horizontal<.01){
    pushBox(BB.box,ax,(ay+by)*.5,az,size,Math.abs(dy),size,color,false);return;
  }
  pushBox(BB.box,(ax+bx)*.5,(ay+by)*.5,(az+bz)*.5,1,1,1,color,false);
  const at=(BB.box.n-1)*STRIDE,m=BB.box.data;
  m[at]=dz/horizontal*size;m[at+2]=-dx/horizontal*size;
  m[at+4]=dx;m[at+5]=dy;m[at+6]=dz;
  m[at+8]=dx*dy/(len*horizontal)*size;m[at+9]=-horizontal/len*size;m[at+10]=dz*dy/(len*horizontal)*size;
}

function harborCrane(x,y,z,span,depth,rise,side){
  const steel=rgb('#b57a55'),joints=rgb('#846c58'),dark=rgb('#586f70'),h=y+rise;
  const beam=(cx,cy,cz,w,h,d,c)=>pushBox(BB.box,cx,cy,cz,w,h,d,c,false);
  for(const dz of [-1,1]){
    const zz=z+dz*depth*.5;
    for(const dx of [-1,1]){
      const xx=x+dx*span*.5;
      harborGirder(xx,y,zz,x+dx*span*.34,h,zz,6,steel);
      beam(xx,y+3,zz,11,6,11,joints);
    }
    beam(x-side*span*.19,h,zz,span*1.39,7,8,steel);
  }
  for(const dx of [-.34,.34])beam(x+dx*span,h,z,7,6,depth,steel);
  const cab=x-side*span*.70;
  const mast=x+side*span*.12,top=h+rise*.34;
  for(const dz of [-1,1]){
    const zz=z+dz*depth*.5;
    harborGirder(mast,top,zz,x-side*span*.78,h+3,zz,3.3,steel);
    harborGirder(mast,top,zz,x+side*span*.39,h+3,zz,3.3,steel);
  }
  beam(mast,top,z,5,4,depth+2,steel);
  beam(cab,h,z,6,5,depth+2,steel);
  beam(cab,h-6,z,span*.14,11,depth*.58,dark);
  beam(cab,h+1,z,span*.18,3,depth*.65,steel);
  const cable=x-side*span*.82;
  beam(cable,h,z,5,4,depth+2,steel);
  beam(cable,h-rise*.20,z,1.7,rise*.4,1.7,dark);
  beam(cable,h-rise*.40,z,12,3,5,joints);
  beam(cable,h-rise*.40-5,z,span*.15,8,depth*.29,rgb('#b7b99d'));
}

function buildHarborLot(b,detailed){
  const side=b.side,total=b.x1-b.x0,w=total-b.wing,d=b.y1-b.y0;
  const lotX=(b.x0+b.x1)*.5,x=lotX-side*b.wing*.5,z=-(b.y0+b.y1)*.5;
  const street=x-side*w*.5,front=z+d*.5,wall=BLD_COL(4)[b.paint],trim=rgb(THEME.trim);
  const glass=rgb(THEME.glass),steel=rgb(THEME.roof),orange=rgb('#ba865f'),shade=rgb('#607577');
  const box=(cx,y,cz,ww,h,dd,c)=>pushBox(BB.box,cx,y,cz,ww,h,dd,c,false);
  const body=(cx,y,cz,ww,h,dd,c)=>pushBox(BB.bld,cx,y,cz,ww,h,dd,c,false);
  const drum=(cx,y,cz,ww,h,dd,c)=>pushBox(BB.drum,cx,y,cz,ww,h,dd,c,false);
  const signs=[17,18,16,19,16,19];
  const h=[39,32,41,27,37,32][b.kind]+b.scale*8;
  body(x,h*.5,z,w,h,d,wall);
  box(x,3,z,w+2,6,d+2,shade);
  box(x,h,z,w+4,4,d+4,steel);markRoofFinish();
  if(b.wing>0){
    const xx=x+side*(w+b.wing)*.5,eh=22+b.scale*11;
    body(xx,eh*.5,z,b.wing,eh,d,wall);
    box(xx,eh+1,z,b.wing+2,4,d,steel);markRoofFinish();
    if(detailed)facadePanel(xx,eh*.52,front+.8,b.wing*.66,eh*.77,2,29);
  }
  if(detailed){
    const bayCount=d>145?3:2;
    for(let i=0;i<bayCount;i++){
      const bayZ=z-d*.5+(i+.5)*d/bayCount;
      facadePanel(street-side*.8,h*.46,bayZ,2.2,h*.75,d/bayCount*.76,b.kind===2?28:29);
    }
    facadePanel(x+w*.18,h*.51,front+1,w*.42,h*.63,2.5,b.kind===2?28:29);
    facadePanel(x-w*.22,h*.66,front+1,w*.42,Math.min(15,h*.46),2.5,signs[b.kind]);
    box(x-w*.22,9,front+1,w*.44,2.6,2.5,orange);
  }
  if(b.kind===0){ // Cold store, with a curved insulated roof and rooftop condensers.
    const rise=w*.22;
    pushBox(BB.vault,x,h+rise*.5,z,w+1,rise,d,trim,false);
    for(const s of [-.43,0,.43])pushBox(BB.vault,x,h+rise*.5,z+d*s,w+3,rise+1,3,steel,false);
    for(const s of [-.22,.22]){
      box(x,h+rise+4,z+d*s,w*.30,8,d*.23,steel);
      drum(x,h+rise+8,z+d*s,w*.19,2,w*.19,shade);
    }
  }else if(b.kind===1){ // Food ingredients are received into a pair of ringed silos.
    const diam=Math.min(w*.66,d*.41),rise=48+b.scale*20;
    for(const s of [-.25,.25]){
      const zz=z+d*s;
      drum(x,h+rise*.5,zz,diam,rise,diam,trim);
      for(const t of [.25,.77,1])drum(x,h+rise*t,zz,diam+2.6,2.5,diam+2.6,steel);
      drum(x,h+rise+3,zz,diam*.74,5,diam*.74,trim);
      drum(x,h+rise+7,zz,diam*.22,4,diam*.22,steel);
    }
    box(x,h+rise+11,z,4,4,d*.54,steel);
  }else if(b.kind===2){ // A stepped food laboratory with a curved glazed end.
    const ww=w*.77,dd=d*.73,xx=x+side*w*.065;
    for(let floor=0;floor<2;floor++){
      const yy=h+floor*25,shrink=floor?.83:1;
      body(xx,yy+12.5,z,ww*shrink,25,dd*shrink,trim);
      box(xx,yy+12,z,ww*shrink+1,11,dd*shrink+1,glass);
      drum(xx,yy+12.5,z+dd*shrink*.46,ww*shrink,24,dd*.34,trim);
      drum(xx,yy+12,z+dd*shrink*.46,ww*shrink+1,11,dd*.34+1,glass);
      box(xx,yy+25,z,ww*shrink+4,3,dd*shrink+4,trim);
    }
    box(xx,h+53,z-dd*.20,ww*.45,5,dd*.32,steel);
  }else if(b.kind===3){ // Working gantry on top of the enclosed loading gallery.
    harborCrane(x+side*w*.10,h+2,z,w*.79,d*.58,66+b.scale*18,side);
  }else if(b.kind===4){ // North-light processing hall with parallel sawtooth ridges.
    const span=w/3,rise=19+b.scale*8;
    for(let i=0;i<3;i++){
      const xx=x-w*.5+span*(i+.5);
      box(xx-side*span*.32,h+rise*.48,z,span*.30,rise*.96,d-3,glass);
      const left=xx-side*span*.50,right=xx+side*span*.50;
      const slope=Math.atan2(-side*rise,span),length=Math.hypot(span,rise);
      box((left+right)*.5,h+rise*.5,z,length,4,d+2,steel);
      markRoofFinish();
      const at=(BB.box.n-1)*STRIDE,m=BB.box.data;
      m[at]=Math.cos(slope)*length;m[at+1]=Math.sin(slope)*length;
      m[at+4]=-Math.sin(slope)*4;m[at+5]=Math.cos(slope)*4;
    }
  }else{ // Container depot. Ribbing and corner castings follow each container.
    for(let i=0;i<3;i++){
      const xx=x+(i===1?.20:-.20)*w,zz=z+(i===2?.11:0)*d,yy=h+(i===2?29:10);
      const cw=w*.37,cd=d*(i===2?.59:.78),color=[steel,orange,wall][i];
      box(xx,yy,zz,cw,18,cd,color);
      if(detailed){
        for(const end of [-1,1])box(xx,yy,zz+end*cd*.48,cw+2,20,2,trim);
        for(let k=-2;k<=2;k++)box(xx-side*cw*.50,yy,zz+cd*k*.15,1.8,15,2.1,trim);
      }
    }
  }
}

function buildHarborSkyline(j,side,z,a,b){
  const x=side*(ROADB+122+a*70),kind=((j%3)+3)%3,steel=rgb(THEME.roof),trim=rgb(THEME.trim);
  // Pier fingers join the shore beneath the outer receiving sheds and gantries.
  const quayEdge=side*(Street.edge-3),pierEnd=x+side*110;
  pushBox(BB.box,(quayEdge+pierEnd)*.5,1,z,Math.abs(pierEnd-quayEdge),4,220,rgb('#b1afa0'),false);
  if(kind===0){
    harborCrane(x,0,z,184,100,160+54*b,side);
  }else if(kind===1){
    for(const s of [-1,1]){
      const zz=z+s*58,diam=79+14*a,h=134+48*b;
      pushBox(BB.drum,x,h*.5,zz,diam,h,diam,trim,false);
      pushBox(BB.drum,x,h,zz,diam+4,6,diam+4,steel,false);
      pushBox(BB.drum,x,h+8,zz,diam*.53,11,diam*.53,trim,false);
    }
  }else{
    const h=52+31*a;
    pushBox(BB.bld,x,h*.5,z,173,h,194,trim,true);
    pushBox(BB.vault,x,h+15,z,177,30,198,steel,false);
  }
}

function drawHarborFreight(shape,box,ball,rod,paint){
  const trim=rgb('#d6c9a7'),wood=rgb('#806d58'),dark=rgb('#536465');
  if(shape==='pallet'){
    box(0,4,0,43,6,37,wood);
    for(const s of [-1,1]){
      box(s*10,16,0,19,20,32,paint);
      box(s*10,26.5,0,3,1.5,32,trim);
      box(s*10,16,16.2,3,20,1.5,trim);
    }
  }else{
    box(0,6,0,29,3,33,paint);
    for(const s of [-1,1]){
      for(const t of [-1,1])ball(s*11,3,t*12,2.4,3.2,3.2,dark);
      rod(s*13,7,-15,s*13,40,-15,1.6,paint);
      rod(s*13,7,15,s*13,31,15,1.4,paint);
      rod(s*13,29,-15,s*13,29,15,1.3,paint);
    }
    rod(-13,40,-15,13,40,-15,1.8,paint);
    box(0,14,0,22,13,26,trim);box(1,24,-4,17,8,17,wood);
  }
}
