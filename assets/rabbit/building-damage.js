'use strict';

// Only touched façades have state. Keys survive eviction of streamed street rows.
const damagedLots=new Map();
function lotAddress(b){return b.row+'/'+b.slot+'/'+b.side;}
function strikeFacade(b,x,y,height){
  if(!b || b.kind===undefined || state!=='play')return false;
  const cx=clamp(x,b.x0,b.x1),cy=clamp(y,b.y0,b.y1);
  const across=Math.min(Math.abs(x-b.x0),Math.abs(x-b.x1))<=Math.min(Math.abs(y-b.y0),Math.abs(y-b.y1));
  const lo=across?b.y0:b.x0,hi=across?b.y1:b.x1;
  const bays=Math.max(1,Math.round((hi-lo)/48)),width=(hi-lo)/bays;
  const index=clamp(Math.floor(((across?cy:cx)-lo)/width),0,bays-1);
  const outside=across?(x<(b.x0+b.x1)/2?-1:1):(y<(b.y0+b.y1)/2?-1:1);
  const along=lo+(index+.5)*width;
  // Upper floors and shop wings can sit back from the lot edge. Anchor damage to
  // the nearest actual wall at the contact height, including its real elevation.
  if(!b.facades)bakeLot(b,true);
  const edge=across?(outside<0?b.x0:b.x1):(outside<0?b.y0:b.y1);
  let best=null,bestScore=Infinity;
  for(const face of b.facades){
    const range=across?face.y:face.x;
    if(along<range[0] || along>range[1])continue;
    const depth=across?face.x:face.y;
    const surface=depth[Number(outside>0)],setback=Math.abs(edge-surface);
    const vertical=Math.max(0,face.base-height,height-face.top);
    const score=setback*1.6+vertical;
    if(score<bestScore){bestScore=score;best={face,surface};}
  }
  if(!best)return false;
  const floor=clamp(Math.floor(clamp(height,best.face.base,best.face.top-.01)/55),0,5);
  const level=clamp(floor*55+22,best.face.base+8,best.face.top-5)-22;
  const key=(across?'x':'y')+outside+'/'+index+'/'+floor,address=lotAddress(b);
  let scars=damagedLots.get(address);
  if(!scars){scars=new Map();damagedLots.set(address,scars);}
  let scar=scars.get(key);
  if(!scar){
    scar={across,outside,width,x:across?best.surface:along,
      y:across?along:best.surface,level,hits:0,next:-1,
      strength:4+Number(b.kind===3 || b.kind===5)+Number(b.y1-b.y0>150)};
    scars.set(key,scar);
  }
  if(scar.hits>=scar.strength || gtime<scar.next)return false;
  scar.next=gtime+.27;scar.hits++;
  lotMeshes.delete(b);
  const dx=across?outside:0,dy=across?0:outside,fx=cx+dx*7,fy=cy+dy*7;
  rubbleBurst(scar,fx,fy,scar.level+22);
  sfx.prop(TM===3?'wood':'thump',scar.hits===scar.strength);
  return true;
}
function rubbleBurst(scar,x,y,z){
  const final=scar.hits===scar.strength;
  dust(x,y,z,final?7:3);
  const count=final?5:2;
  if(looseDebris.length+count>35)looseDebris.splice(0,looseDebris.length+count-35);
  for(let i=0;i<count;i++){
    const forward=scar.outside*rnd(23,59),lateral=rnd(-30,30);
    looseDebris.push({x,y,dx:scar.across?forward:lateral,dy:scar.across?lateral:forward,
      startZ:z,height:rnd(6,19),angle:rnd(0,TAU),gold:false,color:i%2?'#ad8270':'#e3bd98',
      t:0,life:final?12:3,scale:final?rnd(4,7):rnd(2,4)});
  }
}
function facadeRay(x,y,ux,uy,reach,height){
  const origin={x,y},end={x:x+ux*reach,y:y+uy*reach};
  const wall=Street.firstWall(origin,end,0);
  if(!wall)return false;
  const t=Street.clipEar(origin,end,0);
  return strikeFacade(wall,x+ux*reach*t,y+uy*reach*t,height);
}
function slapFacades(){
  if(Math.abs(rabbit.x)<68)return;
  for(const ear of ears){
    // Use the same clearance as the ear solver to find the contacted façade.
    for(let i=EN-1;i>=3;i--){
      const p=ear.pts[i];
      if(p.sp<150)continue;
      const wall=Street.block(p.x,p.y,earWallPadding()+4);
      if(wall && strikeFacade(wall,p.x,p.y,p.h))break;
    }
  }
}

// Split the original wall, glazing and trim in mesh space. The unbroken material,
// neighbouring bays, roof and raised foundation retain their own geometry.
function subtractBox(box,cut){
  const lo=[0,1,2].map(i=>Math.max(box[i],cut[i]));
  const hi=[0,1,2].map(i=>Math.min(box[i+3],cut[i+3]));
  if(lo.some((value,i)=>value>=hi[i]))return [box];
  const core=box.slice(),pieces=[];
  for(let i=0;i<3;i++){
    if(lo[i]>core[i]+.12){const piece=core.slice();piece[i+3]=lo[i];pieces.push(piece);}
    if(hi[i]<core[i+3]-.12){const piece=core.slice();piece[i]=hi[i];pieces.push(piece);}
    core[i]=lo[i];core[i+3]=hi[i];
  }
  return pieces;
}
function facadeCuts(scars){
  const cuts=[];
  for(const scar of scars.values()){
    const {across,outside,x,y,hits,width,level}=scar;
    const progress=hits/scar.strength;
    function notch(offset,halfWidth,low,high,depth){
      const axis=across?x:-y,normal=across?outside:-outside,along=(across?-y:x)+offset;
      const inner=axis-normal*depth,outer=axis+normal*23;
      const lo=Math.min(inner,outer),hi=Math.max(inner,outer);
      const bounds=across?[lo,level+low,along-halfWidth,hi,level+high,along+halfWidth]:
        [along-halfWidth,level+low,lo,along+halfWidth,level+high,hi];
      bounds.axis=across?0:2;bounds.normal=normal;cuts.push(bounds);
    }
    const half=2+width*.40*progress,depth=2+progress*26;
    notch(0,half,Math.max(4,19-15*progress),25+progress*12,depth);
    notch(-half*.35,half*.50,24,30+progress*15,depth*.71);
    notch(half*.57,half*.32,12-progress*6,22,depth*.78);
  }
  return cuts;
}
function carveBuildingBatch(batch,start,cuts){
  const original=batch.data.slice(start*STRIDE,batch.n*STRIDE);
  batch.n=start;
  for(let at=0;at<original.length;at+=STRIDE){
    const m=original.subarray(at,at+STRIDE);
    if(m[1] || m[2] || m[4] || m[6] || m[8] || m[9]){
      const dst=slot(batch);batch.data.set(m,dst);continue;
    }
    const box=[m[12]-m[0]/2,m[13]-m[5]/2,m[14]-m[10]/2,m[12]+m[0]/2,m[13]+m[5]/2,m[14]+m[10]/2];
    let pieces=[box];
    for(const cut of cuts){
      if(box[3]<=cut[0] || box[0]>=cut[3] || box[4]<=cut[1] || box[1]>=cut[4] || box[5]<=cut[2] || box[2]>=cut[5])continue;
      pieces=pieces.flatMap(piece=>subtractBox(piece,cut));
    }
    for(const p of pieces){
      const dst=slot(batch),data=batch.data;
      data.set(m,dst);
      for(let i=0;i<3;i++){data[dst+i*5]=p[i+3]-p[i];data[dst+12+i]=(p[i+3]+p[i])*.5;}
      if(batch!==BB.bld)continue;
      for(const cut of cuts){
        const axis=cut.axis,span=2-axis,n=cut.normal;
        const back=cut[axis+(n>0?0:3)];
        if(Math.abs(p[axis+(n>0?3:0)]-back)>.01)continue;
        const left=Math.max(cut[span],p[span]),right=Math.min(cut[span+3],p[span+3]);
        const bottom=Math.max(cut[1],p[1]),top=Math.min(cut[4],p[4]);
        if(right-left<1 || top-bottom<1)continue;
        const face=(a,b,z,h,color,offset)=>{
          if(axis===0)pushBox(batch,back+n*offset,z,(a+b)/2,.22,h,b-a,color,false);
          else pushBox(batch,(a+b)/2,z,back+n*offset,b-a,h,.22,color,false);
        };
        face(left,right,(bottom+top)/2,top-bottom,rgb('#594847'),.25);
        for(let row=Math.floor(bottom/7);row*7<top;row++){
          const y0=Math.max(bottom,row*7+.65),y1=Math.min(top,row*7+6.3);
          if(y1-y0<1)continue;
          const offset=(row%2)*6;
          for(let col=Math.floor((left-offset)/13);col*13+offset<right;col++){
            const a=Math.max(left,col*13+offset+.6),b=Math.min(right,col*13+offset+12.3);
            if(b-a>1)face(a,b,(y0+y1)/2,y1-y0,(row+col)%3?rgb('#b58068'):rgb('#cb9c7c'),.57);
          }
        }
      }
    }
  }
}
