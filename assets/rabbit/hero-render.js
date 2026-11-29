'use strict';

const HERO_VERTEX_INPUT=`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aAmbient;
layout(location=3) in uvec4 aJoints;
layout(location=4) in vec4 aWeights;
uniform mat4 uVP,uHeroRoot,uHeroJoints[${HERO_MESH.boneCount}];
mat4 skinPose(){
  return uHeroJoints[aJoints.x]*aWeights.x+uHeroJoints[aJoints.y]*aWeights.y+
         uHeroJoints[aJoints.z]*aWeights.z+uHeroJoints[aJoints.w]*aWeights.w;
}`;
const HERO_LIT_VS=`#version 300 es
precision highp float;
precision highp int;
${HERO_VERTEX_INPUT}
uniform mat3 uHeroNormal;
uniform vec4 uHeroFur;
out vec3 vLocal;out vec3 vN;out vec3 vW;out vec4 vCol;out vec2 vUV;flat out vec3 vP;
void main(){
  mat4 skin=skinPose();
  vLocal=aPosition/256.;
  vec4 point=uHeroRoot*skin*vec4(vLocal,1.);
  vW=point.xyz;
  vN=normalize(uHeroNormal*mat3(skin)*aNormal);
  vCol=uHeroFur;
  vUV=vec2(aAmbient,0.);
  vP=vec3(0.,.025,-10.);
  gl_Position=uVP*point;
}`;
const HERO_SHADOW_VS=`#version 300 es
precision highp float;
precision highp int;
${HERO_VERTEX_INPUT}
uniform vec3 uL;
void main(){
  vec3 point=(uHeroRoot*skinPose()*vec4(aPosition/256.,1.)).xyz;
  vec3 shadow=point-uL*max(0.,point.y)/uL.y;
  gl_Position=uVP*vec4(shadow.x,.12,shadow.z,1.);
}`;

// Masks are defined on the same sculpt that carries the eyes, cheeks and mouth.
// A blink closes the eyelid aperture while the surrounding fur stays stationary.
const HERO_PIGMENT=`
float heroOval(vec2 delta,vec2 size){
  vec2 q=delta/size;
  float d=dot(q,q);
  float edge=max(.032,fwidth(d)*.62);
  return 1.-smoothstep(1.-edge,1.+edge,d);
}
vec3 heroPigment(vec3 p,vec3 base,out float eyeGloss){
  float x=abs(p.x),y=p.y,z=p.z;
  float front=smoothstep(6.,17.,z);
  float head=smoothstep(42.,48.,y);
  float chest=(1.-smoothstep(.56,1.08,length(vec2(p.x/13.,(y-27.)/21.))))*front*(1.-head);
  float muzzle=exp(-dot(vec2(p.x/13.2,(y-49.8)/7.),vec2(p.x/13.2,(y-49.8)/7.)))*front*head;
  base=mix(base,uBib.rgb,.97*chest+.72*muzzle);

  if(uCoat==1){
    float blaze=4.7+3.6*smoothstep(56.,80.,y)+.8*sin(y*.115);
    float cap=smoothstep(53.,59.,y+x*.25)*smoothstep(blaze-.8,blaze+1.15,x);
    base=mix(base,uMark.rgb,mix(.96,cap,front)*head);
    base=mix(base,uMark.rgb,(1.-head)*(1.-smoothstep(-11.,3.,z))*.64);
  }else if(uCoat==2){
    float stripe=(1.-smoothstep(2.7,5.8,abs(p.x-.9*sin(y*.14))))*smoothstep(56.,66.,y);
    base=mix(base,uBib.rgb,stripe*front);
  }else if(uCoat==3){
    vec2 mask=vec2(p.x/12.5,(y-54.6)/13.6);
    float points=exp(-dot(mask,mask))*front*head;
    float mittens=smoothstep(14.5,21.5,x)*(1.-smoothstep(18.,28.,y));
    base=mix(base,uMark.rgb,max(.72*points,.71*mittens));
  }
  vec2 cheek=vec2((x-17.2)/7.4,(y-53.3)/5.4);
  base=mix(base,uBlush,.44*exp(-dot(cheek,cheek)*1.16)*front*head);

  float foot=(1.-smoothstep(6.9,8.2,y))*smoothstep(11.2,16.2,z)*smoothstep(5.6,7.7,x);
  float toes=1.-smoothstep(.35,1.05,abs(abs(x-11.3)-2.0));
  base*=1.-.13*foot*toes;
  float hand=smoothstep(15.3,21.,x)*smoothstep(8.,12.3,z)*(1.-smoothstep(16.8,20.,y));
  base=mix(base,uBib.rgb,.25*hand);

  const vec2 eyeCenter=vec2(${HERO_MESH.eye[0].toFixed(3)},${HERO_MESH.eye[1].toFixed(3)});
  vec2 eye=vec2(x,y)-eyeCenter;
  float openness=clamp(p.x<0.?uFacePose.x:uFacePose.y,0.,1.16);
  float frown=uFacePose.w;
  eye.y-=eye.x*(.12+frown*.59);
  float face=front*head;
  float eyelid=heroOval(eye,vec2(6.40,1.32+6.89*openness))*face;
  float opening=heroOval(eye-vec2(0.,-.18),vec2(5.98,1.00+6.77*openness))*face*smoothstep(.10,.30,openness);
  vec3 lid=mix(base,vec3(.31,.174,.141),.50);
  base=mix(base,lid,eyelid*.40*smoothstep(.08,.51,openness));
  float blinkLine=(1.-smoothstep(.20,.68,abs(eye.y+.55-.057*eye.x*eye.x)))*(1.-smoothstep(4.1,6.0,abs(eye.x)))*face;
  base=mix(base,vec3(.32,.166,.152),blinkLine*(1.-smoothstep(.10,.44,openness))*.68);

  vec2 iris=vec2((eye.x+.42)/5.73,(eye.y+.16)/7.51);
  float irisRadius=length(iris), irisMask=1.-smoothstep(.91,1.03,irisRadius);
  float lower=1.-smoothstep(-.91,.75,iris.y);
  vec3 lens=mix(vec3(.92,.86,.77),vec3(.67,.52,.45),smoothstep(-.5,.92,eye.y/8.));
  vec3 honey=mix(vec3(.24,.111,.078),vec3(.59,.30,.152),lower);
  honey=mix(honey,vec3(.22,.106,.078),smoothstep(.80,1.,irisRadius));
  lens=mix(lens,honey,irisMask);
  float pupil=heroOval(eye-vec2(-.39,.50),vec2(3.64,5.59));
  lens=mix(lens,vec3(.092,.050,.067),pupil);
  float shine=heroOval(eye-vec2(-1.64,3.24),vec2(1.24,1.55));
  shine=max(shine,heroOval(eye-vec2(2.06,-3.18),vec2(.65,.82))*.77);
  lens=mix(lens,vec3(1.,.974,.922),shine*.95);
  base=mix(base,lens,opening);
  eyeGloss=opening;

  float browY=71.8+frown*eye.x*.66-.078*eye.x*eye.x;
  float brow=heroOval(vec2(eye.x+.2,y-browY),vec2(5.5,.78))*face;
  base=mix(base,mix(base,vec3(.35,.20,.165),.54),brow*abs(frown)*.78);

  float noseY=y-53.20;
  float noseWidth=mix(1.65,3.82,smoothstep(-2.1,1.55,noseY));
  float nose=heroOval(vec2(p.x,noseY),vec2(noseWidth,2.46))*smoothstep(22.,29.1,z);
  vec3 noseColor=mix(vec3(.63,.24,.24),vec3(1.,.62,.55),smoothstep(-2.3,2.55,noseY));
  float noseLight=heroOval(vec2(p.x+.6,noseY-.98),vec2(1.55,.72));
  base=mix(base,mix(noseColor,vec3(1.,.82,.71),noseLight*.62),nose);

  float mouthFront=smoothstep(17.,25.,z)*head;
  float smileY=47.7-1.36*sin(clamp(x/5.65,0.,1.)*3.14159)+.7*max(0.,uFacePose.z)*x/5.;
  float smile=(1.-smoothstep(.31,.81,abs(y-smileY)))*(1.-smoothstep(4.7,6.3,x));
  float philtrum=(1.-smoothstep(.22,.70,x))*smoothstep(47.1,48.05,y)*(1.-smoothstep(50.55,51.5,y));
  base=mix(base,vec3(.43,.215,.193),max(philtrum,smile)*mouthFront*.66);
  float open=uFacePose.z;
  if(open>.025){
    vec2 gap=vec2(p.x,(y-46.8)+.42*open);
    vec2 size=vec2(4.2+2.0*open,.68+3.65*open);
    float cavity=heroOval(gap,size)*smoothstep(.025,.105,open)*mouthFront;
    vec3 inside=mix(vec3(.27,.095,.134),vec3(.72,.30,.35),1.-smoothstep(-size.y,-.2,gap.y));
    float tooth=heroOval(vec2(x-1.04,gap.y-size.y*.59),vec2(1.00,.75))*smoothstep(.19,.50,open);
    base=mix(base,mix(inside,vec3(1.,.955,.87),tooth),cavity);
  }
  return base;
}`;

const heroJoints=new Float32Array(HERO_MESH.boneCount*16);
const heroNormal=new Float32Array(9);
const heroLimbs=HERO_MESH.limbs.map(limb=>{
  const fromRoot=limb.knee.map((value,axis)=>value-limb.root[axis]);
  const span=limb.end.map((value,axis)=>value-limb.root[axis]);
  const spanLength=Math.hypot(...span);
  const axis=span.map(value=>value/spanLength);
  const along=fromRoot[0]*axis[0]+fromRoot[1]*axis[1]+fromRoot[2]*axis[2];
  return {...limb,upper:Math.hypot(...fromRoot),lower:Math.hypot(...limb.end.map((value,i)=>value-limb.knee[i])),
    pole:fromRoot.map((value,i)=>value-along*axis[i])};
});
const heroWork=new Float32Array(16);
let heroGPU;

function initHeroModel(){
  const binary=atob(HERO_MESH.data.replace(/-/g,'+').replace(/_/g,'/'));
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const vertexLength=HERO_MESH.stride*HERO_MESH.vertexCount;
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertexBuffer=gl.createBuffer(), indexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW,0,vertexLength);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bytes,gl.STATIC_DRAW,vertexLength);
  for(const [location,size,type,normalized,offset] of [[0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,1,gl.UNSIGNED_BYTE,true,9],[4,4,gl.UNSIGNED_BYTE,true,14]]){
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,size,type,normalized,HERO_MESH.stride,offset);
  }
  gl.enableVertexAttribArray(3);
  gl.vertexAttribIPointer(3,4,gl.UNSIGNED_BYTE,HERO_MESH.stride,10);
  gl.bindVertexArray(null);
  heroGPU={vao,lit:mkProg(HERO_LIT_VS,LIT_FS,'rabbit model'),shadow:mkProg(HERO_SHADOW_VS,SHD_FS,'rabbit model shadow')};
  heroWork[0]=heroWork[5]=heroWork[10]=heroWork[15]=1;
  heroJoints.set(heroWork);
}

function boneBetween(index, from, end, sx, sy, sz, ex, ey, ez){
  let ax=end[0]-from[0], ay=end[1]-from[1], az=end[2]-from[2];
  let bx=ex-sx, by=ey-sy, bz=ez-sz;
  const aLength=Math.hypot(ax,ay,az),bLength=Math.hypot(bx,by,bz)||1;
  ax/=aLength;ay/=aLength;az/=aLength;bx/=bLength;by/=bLength;bz/=bLength;
  let qx=ay*bz-az*by,qy=az*bx-ax*bz,qz=ax*by-ay*bx,qw=1+ax*bx+ay*by+az*bz;
  if(qw<.00001){
    if(Math.abs(ay)<.93){qx=az;qy=0;qz=-ax;}
    else {qx=0;qy=-az;qz=ay;}
    qw=0;
  }
  const qLength=Math.hypot(qx,qy,qz,qw)||1;
  qx/=qLength;qy/=qLength;qz/=qLength;qw/=qLength;
  const xx=qx*qx,yy=qy*qy,zz=qz*qz,xy=qx*qy,xz=qx*qz,yz=qy*qz,xw=qx*qw,yw=qy*qw,zw=qz*qw;
  const m=heroWork;
  m[0]=1-2*(yy+zz);m[1]=2*(xy+zw);m[2]=2*(xz-yw);
  m[4]=2*(xy-zw);m[5]=1-2*(xx+zz);m[6]=2*(yz+xw);
  m[8]=2*(xz+yw);m[9]=2*(yz-xw);m[10]=1-2*(xx+yy);
  m[12]=sx-m[0]*from[0]-m[4]*from[1]-m[8]*from[2];
  m[13]=sy-m[1]*from[0]-m[5]*from[1]-m[9]*from[2];
  m[14]=sz-m[2]*from[0]-m[6]*from[1]-m[10]*from[2];
  heroJoints.set(m,index*16);
}

function poseHeroLimb(limb,x,y,z,pitch){
  const [rx,ry,rz]=limb.root, [px,py,pz]=limb.pole;
  let dx=x-rx,dy=y-ry,dz=z-rz;
  const length=Math.max(.001,Math.hypot(dx,dy,dz));
  dx/=length;dy/=length;dz/=length;
  const distance=clamp(length,Math.abs(limb.upper-limb.lower)+.10,limb.upper+limb.lower-.12);
  const along=(limb.upper**2-limb.lower**2+distance*distance)/(2*distance);
  const bend=Math.sqrt(Math.max(0,limb.upper**2-along*along));
  const parallel=px*dx+py*dy+pz*dz;
  const nx=px-parallel*dx,ny=py-parallel*dy,nz=pz-parallel*dz;
  const sideLength=Math.hypot(nx,ny,nz)||1;
  const kx=rx+dx*along+nx*bend/sideLength;
  const ky=ry+dy*along+ny*bend/sideLength;
  const kz=rz+dz*along+nz*bend/sideLength;
  const ex=rx+dx*distance,ey=ry+dy*distance,ez=rz+dz*distance;
  boneBetween(limb.first,limb.root,limb.knee,rx,ry,rz,kx,ky,kz);
  boneBetween(limb.first+1,limb.knee,limb.end,kx,ky,kz,ex,ey,ez);
  const [hx,hy,hz]=limb.end;
  // The ankle and wrist follow the chain and can articulate independently.
  const m=xf(heroWork,hy,hz,pitch,0,0,ex-hx,ey-hy,ez-hz);
  heroJoints.set(m,(limb.first+2)*16);
}

function setHeroNormal(matrix){
  const a=matrix[0],b=matrix[1],c=matrix[2],d=matrix[4],e=matrix[5],f=matrix[6],g=matrix[8],h=matrix[9],i=matrix[10];
  const x=e*i-f*h,y=f*g-d*i,z=d*h-e*g;
  const inverseDet=1/(a*x+b*y+c*z);
  heroNormal[0]=x*inverseDet;heroNormal[1]=y*inverseDet;heroNormal[2]=z*inverseDet;
  heroNormal[3]=(h*c-i*b)*inverseDet;heroNormal[4]=(i*a-g*c)*inverseDet;heroNormal[5]=(g*b-h*a)*inverseDet;
  heroNormal[6]=(b*f-c*e)*inverseDet;heroNormal[7]=(c*d-a*f)*inverseDet;heroNormal[8]=(a*e-b*d)*inverseDet;
}

function drawHeroModel(shadow,theme){
  const program=shadow?heroGPU.shadow:heroGPU.lit;
  gl.useProgram(program);
  gl.uniformMatrix4fv(uloc(program,'uHeroRoot'),false,_RW);
  gl.uniformMatrix4fv(uloc(program,'uHeroJoints[0]'),false,heroJoints);
  if(shadow){
    gl.uniformMatrix4fv(uloc(program,'uVP'),false,VP);
    gl.uniform3fv(uloc(program,'uL'),SUN);
    if(program.theme!==theme){gl.uniform4fv(uloc(program,'uShadowCol'),theme.shadow);program.theme=theme;}
  }else{
    setLitUniforms(program);setLaserLight(program);
    setHeroNormal(_RW);
    gl.uniformMatrix3fv(uloc(program,'uHeroNormal'),false,heroNormal);
    gl.uniform4fv(uloc(program,'uHeroFur'),FUR);
  }
  gl.bindVertexArray(heroGPU.vao);
  gl.drawElements(gl.TRIANGLES,HERO_MESH.indexCount,gl.UNSIGNED_SHORT,0);
}
