'use strict';

// The beam and the light spill share the exact eye and impact positions.
const laserArt={
  rays:new Float32Array(12), source:new Float32Array(4), impact:new Float32Array(4),
  history:Array.from({length:9},()=>({time:0,rays:new Float32Array(12)})),
  next:0,count:0,last:-Infinity
};
const laserClipStart={x:0,y:0},laserClipEnd={x:0,y:0};
const laserVertices=new Float32Array(650*7), laserIndices=new Uint32Array(2500);
const beamRails=[-1,-.55,-.17,0,.17,.55,1], beamOpacity=[0,.15,.65,.97,.65,.15,0];
const laserPink=[1,.22,.52],laserCoral=[1,.53,.65],laserWhite=[1,.95,.78];
const haloRing=Array.from({length:17},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
let laserVertexCount=0,laserIndexCount=0;

function resetEyeTrail(){
  laserArt.count=laserArt.next=0;
  laserArt.last=-Infinity;
}
function prepareEyeRays(){
  const art=laserArt;
  if(!beam.on || state!=='play'){
    art.source[3]=0;
    resetEyeTrail();
    return;
  }
  const m=_RH, sweepWidth=9.4*rabbit.size, pupil=HERO_MESH.eye;
  for(let eye=0;eye<2;eye++){
    const side=eye*2-1,offset=eye*6,x=side*pupil[0],y=pupil[1],z=pupil[2];
    const sx=m[0]*x+m[4]*y+m[8]*z+m[12], sy=m[1]*x+m[5]*y+m[9]*z+m[13], sz=m[2]*x+m[6]*y+m[10]*z+m[14];
    const ex=beam.bx+side*beam.uy*sweepWidth,ez=-(beam.by-side*beam.ux*sweepWidth);
    const ey=Math.min(sy,Math.max(12,sy-Math.hypot(ex-sx,ez-sz)*.21));
    laserClipStart.x=sx;laserClipStart.y=-sz;laserClipEnd.x=ex;laserClipEnd.y=-ez;
    const fraction=Street.clipEar(laserClipStart,laserClipEnd,1,rabbit.terraceLot);
    art.rays[offset]=sx;art.rays[offset+1]=sy;art.rays[offset+2]=sz;
    art.rays[offset+3]=sx+(ex-sx)*fraction;
    art.rays[offset+4]=sy+(ey-sy)*fraction;
    art.rays[offset+5]=sz+(ez-sz)*fraction;
  }
  for(let axis=0;axis<3;axis++){
    art.source[axis]=(art.rays[axis]+art.rays[6+axis])*.5;
    art.impact[axis]=(art.rays[3+axis]+art.rays[9+axis])*.5;
  }
  const flare=1-sstep(.065,.36,beam.age);
  art.source[3]=(.90+.35*flare)*sstep(0,.10,beam.age);
  art.impact[3]=beam.blocked?1:.34;
  if(rabbit.spin>0 && gtime-art.last>=.012){
    const sample=art.history[art.next];
    sample.rays.set(art.rays);sample.time=gtime;
    art.next=(art.next+1)%art.history.length;
    art.count=Math.min(art.count+1,art.history.length);
    art.last=gtime;
  }
}
function setLaserLight(program){
  const active=laserArt.source[3]>0;
  if(!active && program.beamActive===false)return;
  gl.uniform4fv(uloc(program,'uLaserSource'),laserArt.source);
  gl.uniform4fv(uloc(program,'uLaserImpact'),laserArt.impact);
  program.beamActive=active;
}

function laserVertex(x,y,z,color,alpha){
  const index=laserVertexCount++,i=index*7;
  laserVertices[i]=x;laserVertices[i+1]=y;laserVertices[i+2]=z;
  laserVertices[i+3]=color[0];laserVertices[i+4]=color[1];laserVertices[i+5]=color[2];laserVertices[i+6]=alpha;
  return index;
}
function laserTriangle(a,b,c){
  laserIndices[laserIndexCount++]=a;laserIndices[laserIndexCount++]=b;laserIndices[laserIndexCount++]=c;
}
function laserQuad(a,b,c,d){laserTriangle(a,b,c);laserTriangle(a,c,d);}

function beamRibbon(rays,i){
  const sx=rays[i],sy=rays[i+1],sz=rays[i+2],dx=rays[i+3]-sx,dy=rays[i+4]-sy,dz=rays[i+5]-sz;
  const ex=EYE[0]-sx,ey=EYE[1]-sy,ez=EYE[2]-sz;
  let nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
  const n=Math.hypot(nx,ny,nz)||1;
  nx/=n;ny/=n;nz/=n;
  const stations=12,columns=beamRails.length;
  const width=(8.6+(1-sstep(.07,.30,beam.age))*5)*Math.sqrt(rabbit.size);
  const minimalMotion=reducedMotion.matches;
  for(let k=0;k<=stations;k++){
    const t=k/stations,x=sx+dx*t,y=sy+dy*t,z=sz+dz*t;
    const crest=Math.max(0,Math.cos(TAU*(t*2.6-beam.age*5.3+i*.04)));
    const pulse=minimalMotion?.78:.69+.31*crest**3;
    const radius=width*(1-.30*t)*(.87+.19*pulse);
    const intensity=(1-.37*sstep(.79,1,t))*pulse;
    const start=laserVertexCount;
    for(let col=0;col<columns;col++){
      const edge=beamRails[col]*radius,inner=Math.abs(col-3);
      laserVertex(x+nx*edge,y+ny*edge,z+nz*edge,inner<=1?laserWhite:inner===2?laserCoral:laserPink,beamOpacity[col]*intensity);
      if(k>0 && col>0){
        const right=start+col;
        laserQuad(right-columns-1,right-1,right,right-columns);
      }
    }
  }
}
function beamHalo(x,y,z,radius,opacity){
  const center=laserVertex(x,y,z,laserWhite,opacity);
  // View-plane billboards stay circular when the camera changes angle.
  for(let ring=1;ring<=2;ring++){
    const start=laserVertexCount;
    for(const [rx,ry] of haloRing){
      const size=radius*(ring===1?.29:1);
      laserVertex(x+(VIEW[0]*rx+VIEW[1]*ry)*size,y+VIEW[5]*ry*size,z+(VIEW[8]*rx+VIEW[9]*ry)*size,
        ring===1?laserCoral:laserPink,ring===1?opacity*.52:0);
    }
    for(let j=0;j<haloRing.length-1;j++){
      if(ring===1)laserTriangle(center,start+j,start+j+1);
      else laserQuad(start+j,start+j+1,start+j+1-haloRing.length,start+j-haloRing.length);
    }
  }
}
function trailVertex(ray,eye,t,alpha){
  const x=ray[eye],y=ray[eye+1],z=ray[eye+2];
  return laserVertex(x+(ray[eye+3]-x)*t,y+(ray[eye+4]-y)*t,z+(ray[eye+5]-z)*t,laserCoral,alpha);
}
function trailQuad(current,previous,eye,inner,outer,innerAlpha,outerAlpha){
  const a=trailVertex(current,eye,inner,innerAlpha);
  const b=trailVertex(current,eye,outer,outerAlpha);
  const c=trailVertex(previous,eye,outer,outerAlpha*.70);
  const d=trailVertex(previous,eye,inner,innerAlpha*.70);
  laserQuad(a,b,c,d);
}
function drawEyeLaserGL(){
  if(laserArt.source[3]<=0)return;
  laserVertexCount=laserIndexCount=0;
  const {rays,history}=laserArt;
  for(let eye=0;eye<12;eye+=6){
    let previous=rays;
    for(let i=1;i<=laserArt.count;i++){
      const sample=history[(laserArt.next+history.length-i)%history.length];
      const age=gtime-sample.time;
      if(age>.17)break;
      if(age<.006)continue;
      const fade=(1-age/.17)**2;
      trailQuad(previous,sample.rays,eye,.15,.46,0,.22*fade);
      trailQuad(previous,sample.rays,eye,.46,.82,.22*fade,.27*fade);
      trailQuad(previous,sample.rays,eye,.82,1,.27*fade,0);
      previous=sample.rays;
    }
    beamRibbon(rays,eye);
    const charge=1-sstep(.07,.38,beam.age);
    beamHalo(rays[eye],rays[eye+1],rays[eye+2],(16+charge*14)*Math.sqrt(rabbit.size),.86);
    beamHalo(rays[eye+3],rays[eye+4],rays[eye+5],beam.blocked?15:8,beam.blocked?.76:.53);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  gl.depthMask(false);
  drawFlat(laserVertices,laserVertexCount,gl.TRIANGLES,laserIndices,laserIndexCount);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}
