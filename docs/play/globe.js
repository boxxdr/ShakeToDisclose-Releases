"use strict";
(()=> {
const canvas=document.getElementById('scene'), gl=canvas.getContext('webgl',{alpha:false,antialias:true,premultipliedAlpha:false});
const err=document.getElementById('err');
if(!gl){err.textContent='WebGL unavailable on this device.';return;}
const V=(x=0,y=0,z=0)=>[x,y,z], add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(...a), unit=a=>mul(a,1/(len(a)||1)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), rand=(a,b)=>a+Math.random()*(b-a);
function compile(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
const vs='attribute vec3 aPos,aNorm;attribute vec2 aUV;uniform mat4 uVP,uModel;uniform mat3 uNormal;varying vec3 p,n;varying vec2 uv;void main(){vec4 w=uModel*vec4(aPos,1.);p=w.xyz;n=normalize(uNormal*aNorm);uv=aUV;gl_Position=uVP*w;}';
const fs=`precision mediump float;
varying vec3 p,n;varying vec2 uv;
uniform vec3 eye,color,camRight,camUp;
uniform vec2 resolution;
uniform float mode,roomTime;
uniform sampler2D tex;
vec3 env(vec3 r){
 float sky=smoothstep(-.55,.95,r.y);
 vec3 c=mix(vec3(.075,.045,.029),vec3(.32,.29,.23),sky);
 float fire=pow(max(0.,dot(r,normalize(vec3(-.68,-.14,-.65)))),8.);
 float warm=pow(max(0.,dot(r,normalize(vec3(-.65,.32,.66)))),14.);
 float tree=pow(max(0.,dot(r,normalize(vec3(.70,.35,-.65)))),6.);
 float key=pow(max(0.,dot(r,normalize(vec3(-.48,.84,.42)))),24.);
 float rim=pow(max(0.,dot(r,normalize(vec3(.83,.35,.42)))),32.);
 float flicker=1.+.045*sin(roomTime*3.1)+.025*sin(roomTime*7.3);
 c+=vec3(1.30,.48,.11)*fire*flicker+vec3(.86,.57,.26)*warm+vec3(.13,.36,.16)*tree;
 c+=vec3(1.6,1.38,.98)*key+vec3(.95,.78,.49)*rim;
 for(int i=0;i<5;i++){
  float f=float(i);
  vec3 d=normalize(vec3(.62+.08*sin(f*2.2),-.35+f*.23,-.77));
  c+=vec3(.85,.49,.12)*pow(max(0.,dot(r,d)),85.)*.55;
 }
 return c;
}
void main(){
 if(mode==6.){gl_FragColor=texture2D(tex,uv);return;}
 if(mode==7.){float a=pow(max(0.,1.-length(uv*2.-1.)),2.1)*.65;gl_FragColor=vec4(.045,.022,.013,a);return;}
 vec3 N=normalize(n),E=normalize(eye-p);
 if(!gl_FrontFacing&&mode!=2.&&mode!=5.&&mode!=9.&&mode!=10.&&mode!=11.)N=-N;
 vec3 R=reflect(-E,N);
 float diff=max(0.,dot(N,normalize(vec3(-.48,.83,.54))));
 float facing=clamp(dot(N,E),0.,1.);
 float fr=pow(1.-facing,4.);
 if(mode==2.){
  // A transparent, reflective shell. Never sample a framebuffer.
  vec3 reflection=clamp(env(R),0.,1.);
  float xx=dot(N,camRight),yy=dot(N,camUp);
  float rim=pow(1.-facing,2.7);
  float fineRim=pow(1.-facing,10.);
  // Curved softbox reflection: a long bright crescent on the upper left.
  float leftPath=-.70+.46*pow(yy-.13,2.);
  float leftBand=exp(-pow((xx-leftPath)/.070,2.))*smoothstep(-.48,-.13,yy)*(1.-smoothstep(.62,.92,yy));
  float leftCore=exp(-pow((xx-leftPath+.013)/.022,2.))*smoothstep(-.12,.14,yy)*(1.-smoothstep(.58,.79,yy));
  // A narrower cool reflection at the opposite side, and a warm low reflection.
  float rightPath=.82-.22*pow(yy+.06,2.);
  float rightBand=exp(-pow((xx-rightPath)/.036,2.))*smoothstep(-.56,-.28,yy)*(1.-smoothstep(.38,.68,yy));
  float warmBand=exp(-pow((xx+.89)/.080,2.))*smoothstep(-.76,-.45,yy)*(1.-smoothstep(-.12,.18,yy));
  float key=pow(max(0.,dot(R,normalize(vec3(-.48,.84,.42)))),30.);
  float topGlint=exp(-pow((yy-.80)/.09,2.)-pow((xx+.16)/.33,2.));
  float shine=clamp(.55*leftBand+.37*leftCore+.46*rightBand+.34*warmBand+.24*key+.20*topGlint,0.,1.);
  // Reflection strength is localized. The centre stays almost clear.
  float opacity=clamp(.021+.43*rim+.17*fineRim+shine*.72,.021,.78);
  vec3 base=mix(vec3(.64,.78,.88),reflection,.34);
  vec3 highlight=mix(vec3(.88,.96,1.),vec3(1.,.73,.40),clamp(warmBand*.85,0.,1.));
  vec3 glassColor=mix(base,highlight,clamp(shine*1.7+fineRim*.40,0.,1.));
  gl_FragColor=vec4(glassColor,opacity);
 }else if(mode==11.){
  // Glass/liquid interface: a much weaker secondary reflection than the
  // air/glass boundary. Its separate radius produces a real inner rim.
  float xx=dot(N,camRight),yy=dot(N,camUp);
  float edge=pow(1.-facing,4.2);
  float line=exp(-pow((xx-(-.70+.46*pow(yy-.13,2.)))/.032,2.))*smoothstep(-.48,-.13,yy)*(1.-smoothstep(.62,.92,yy));
  vec3 tint=mix(vec3(.72,.84,.91),clamp(env(R),0.,1.),.20);
  gl_FragColor=vec4(tint,clamp(.004+.29*edge+.15*line,.004,.43));
 }else if(mode==12.){
  // Keep the maker's mark readable even in the underside shadow.
  vec3 t=texture2D(tex,uv).rgb;
  gl_FragColor=vec4(t*(.90+.10*facing)+env(R)*.016,1.);
 }else if(mode==5.){
  // The small air/liquid interface has a brighter narrow edge and glint.
  vec3 reflection=env(R);
  float edge=pow(1.-facing,2.5);
  float spec=pow(max(0.,dot(R,normalize(vec3(-.5,.8,.45)))),22.);
  gl_FragColor=vec4(mix(vec3(.91,.96,1.),clamp(reflection,0.,1.),.22),clamp(.025+.64*edge+.50*spec,.025,.83));
 }else if(mode==10.){
  float edge=pow(1.-facing,2.);
  float glint=pow(max(0.,dot(R,normalize(vec3(-.45,.8,.42)))),16.);
  gl_FragColor=vec4(vec3(.92,.97,1.),clamp(.018+.78*edge+.75*glint,.018,.91));
 }else if(mode==9.){
  // Background-only lens pass, BEFORE rendering any solid object or paper.
  // The already available festive texture is safe to sample on all devices.
  // Unlike v1.5, this never replaces the rendered contents of the globe.
  vec2 screenUV=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
  vec2 radial=vec2(dot(N,camRight)*resolution.y/resolution.x,-dot(N,camUp));
  float lens=pow(1.-facing,1.45);
  vec2 displaced=clamp(screenUV-radial*(.012+.021*lens),vec2(.001),vec2(.999));
  vec3 through=texture2D(tex,displaced).rgb;
  float edgeFade=smoothstep(.035,.25,facing);
  gl_FragColor=vec4(through*vec3(.985,.995,1.015),edgeFade*.92);
 }else if(mode==3.){
  vec4 t=texture2D(tex,uv);float lit=.49+.43*abs(dot(N,normalize(vec3(-.48,.83,.54))))+.12*abs(N.y);
  gl_FragColor=vec4(t.rgb*lit,t.a);
 }else if(mode==4.){gl_FragColor=texture2D(tex,uv);}
 else if(mode==1.){
  float grain=.5+.5*sin(p.x*99.+sin(p.y*113.)+p.z*87.);
  vec3 r=env(normalize(mix(R,N,.05+grain*.035)));
  vec3 c=color*(r*1.11+diff*.16+.095)+fr*.085;
  gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.88)),1.);
 }else if(mode==8.){
  vec3 t=texture2D(tex,uv).rgb;
  float coat=pow(max(0.,dot(R,normalize(vec3(-.5,.8,.42)))),18.);
  gl_FragColor=vec4(t*(.49+.51*diff)+env(R)*.085+vec3(.44,.27,.13)*coat*.24,1.);
 }else{
  float grain=.95+.05*sin(p.y*100.+sin(p.x*16.+p.z*9.));
  gl_FragColor=vec4(color*(.37+.63*diff)*grain+env(R)*.055,1.);
 }
}`;
const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,vs));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const attr=['aPos','aNorm','aUV'].map(x=>gl.getAttribLocation(prog,x));const U={};['uVP','uModel','uNormal','eye','color','mode','tex','camRight','camUp','resolution','roomTime'].forEach(x=>U[x]=gl.getUniformLocation(prog,x));
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mat(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r;}
function perspective(f,a,n,fz){let t=1/Math.tan(f/2);return [t/a,0,0,0,0,t,0,0,0,0,(fz+n)/(n-fz),-1,0,0,2*fz*n/(n-fz),0];}
function look(e,t){let z=unit(sub(e,t)),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1];}
function model(p,x,y,z){return [...x,0,...y,0,...z,0,...p,1];}
function normal(m){const a=m.slice(0,3),b=m.slice(4,7),c=m.slice(8,11);const d=dot(a,cross(b,c))||1;return [...mul(cross(b,c),1/d),...mul(cross(c,a),1/d),...mul(cross(a,b),1/d)];}
function mesh(data,dynamic=false){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return {b,count:data.length/8};}
function vertex(p,n,u,v){return [...p,...n,u,v];}
// Generated, decimated geometry from the artists' CC0 original STL.
function unpack64(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;}
function assetMesh(asset){
 const raw=new Float32Array(unpack64(asset.vertices)),ind=new Uint16Array(unpack64(asset.indices)),data=new Float32Array(raw.length/6*8);
 for(let i=0,j=0;i<raw.length;i+=6,j+=8){data.set(raw.subarray(i,i+6),j);}
 let m=mesh(data);m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ind,gl.STATIC_DRAW);m.indexCount=ind.length;return m;
}
function surface(rows,cols,fn){let d=[];for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=fn(i/rows,j/cols),b=fn((i+1)/rows,j/cols),c=fn((i+1)/rows,(j+1)/cols),e=fn(i/rows,(j+1)/cols);d.push(...a,...b,...c,...a,...c,...e);}return mesh(d);}
const sphere=surface(24,36,(v,u)=>{let t=Math.PI*v,a=2*Math.PI*u,n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];return vertex(n,n,u,v);});
const glassSphere=surface(48,72,(v,u)=>{let t=Math.PI*v,a=2*Math.PI*u,n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];return vertex(n,n,u,v);});
const cylinder=surface(1,40,(v,u)=>{let a=2*Math.PI*u,n=[Math.cos(a),0,Math.sin(a)];return vertex([n[0],v*2-1,n[2]],n,u,v);});
let cubeData=[];for(const [n,x,y] of [[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]]){for(let [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])cubeData.push(...vertex(add(n,add(mul(x,u*2-1),mul(y,v*2-1))),n,u,v));}
const cube=mesh(cubeData),quad=mesh([ ...vertex([-1,-1,0],[0,0,1],0,1),...vertex([1,-1,0],[0,0,1],1,1),...vertex([1,1,0],[0,0,1],1,0),...vertex([-1,-1,0],[0,0,1],0,1),...vertex([1,1,0],[0,0,1],1,0),...vertex([-1,1,0],[0,0,1],0,0)]);
function texCanvas(w,h,paint){let c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d');paint(ctx,w,h);let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
// Original, offline festive room backdrop. No photo or network dependency.
const roomLights=[],flameSeeds=[];
const FIRE_WIDTH=1.53,TREE_WIDTH=1.32,TREE_CENTER=519,TREE_SHIFT=-13;
const treeX=x=>TREE_CENTER+TREE_SHIFT+(x-TREE_CENTER)*TREE_WIDTH;
const lightColors=['#ff303b','#25d4ff','#39ef66','#ffce32','#bd64ff','#ff8a24','#f5f5ff'];
const STAR_Y=112;
function starShimmer(t){return .12+.88*Math.pow(Math.max(0,Math.sin(t*1.35+.55)),12);}
const roomBase=document.createElement('canvas');roomBase.width=640;roomBase.height=1100;
function paintRoom(c,w,h){
 const X=x=>x*w/640,Y=y=>y*h/1100;
 c.save();c.scale(w/640,h/1100);
 let bg=c.createLinearGradient(0,0,640,1100);bg.addColorStop(0,'#a5a2a0');bg.addColorStop(.5,'#8c8b8a');bg.addColorStop(1,'#554a43');c.fillStyle=bg;c.fillRect(0,0,640,1100);
 // Architectural detail: crown moulding, a framed winter print, wall panels.
 c.fillStyle='#beb8b0';c.fillRect(0,65,640,13);c.fillStyle='#706965';c.fillRect(0,78,640,5);
 c.fillStyle='#c7c2bb';c.fillRect(0,94,640,3);
 c.fillStyle='#48382f';c.fillRect(0,765,640,26);
 for(let j=0;j<4;j++){c.strokeStyle='#836b5860';c.lineWidth=3;c.strokeRect(250+j*100,545,85,200);}
 // A framed landscape above the mantel, with a warm brass frame.
 c.fillStyle='#34251e';c.fillRect(70,118,196,158);c.fillStyle='#bd9565';c.fillRect(73,118,189,150);
 c.fillStyle='#806043';c.fillRect(80,125,175,136);c.fillStyle='#d2c1a3';c.fillRect(87,131,161,122);
 let art=c.createLinearGradient(0,139,0,244);art.addColorStop(0,'#829b9b');art.addColorStop(1,'#d0c5ae');c.fillStyle=art;c.fillRect(94,139,147,106);
 c.fillStyle='#a5b0a8';c.beginPath();c.moveTo(94,205);c.lineTo(139,164);c.lineTo(173,203);c.lineTo(205,173);c.lineTo(241,211);c.lineTo(241,245);c.lineTo(94,245);c.closePath();c.fill();
 c.fillStyle='#e2dbcc';c.fillRect(94,218,147,27);
 for(let j=0;j<5;j++){let x=105+j*28,y=215+(j%2)*5;c.fillStyle='#465b4b';c.beginPath();c.moveTo(x,y-35);c.lineTo(x-12,y+8);c.lineTo(x+12,y+8);c.closePath();c.fill();}
 let rng=0x9157;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
 function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
 function ellipse(x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}
 function star(x,y,r){c.beginPath();for(let k=0;k<10;k++){let a=k*Math.PI/5-Math.PI/2,d=k%2?r*.42:r;let xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d;if(!k)c.moveTo(xx,yy);else c.lineTo(xx,yy);}c.closePath();c.fillStyle='#fbd488';c.fill();}
 // Upholstered reading chair, mostly behind the wider fireplace.
 c.fillStyle='#44362d';c.fillRect(252,722,13,44);c.fillRect(400,722,13,44);
 c.fillStyle='#675448';c.beginPath();c.moveTo(249,699);c.lineTo(243,571);c.quadraticCurveTo(243,507,301,507);c.lineTo(360,507);c.quadraticCurveTo(411,510,413,575);c.lineTo(421,699);c.closePath();c.fill();
 c.fillStyle='#806958';c.beginPath();c.moveTo(267,625);c.lineTo(267,577);c.quadraticCurveTo(269,531,306,530);c.lineTo(355,530);c.quadraticCurveTo(391,531,393,577);c.lineTo(393,625);c.closePath();c.fill();
 c.fillStyle='#94765e';c.fillRect(267,640,125,39);
 c.fillStyle='#6b5545';c.fillRect(237,623,33,91);c.fillRect(392,623,33,91);
 c.fillStyle='#9b7d61';c.fillRect(242,618,25,12);c.fillRect(395,618,26,12);
 c.fillStyle='#604b40';c.fillRect(257,681,148,43);
 // Fireplace deliberately placed left of centre, with recognizable masonry,
 // mantel, opening, logs and individually drawn flames.
 c.save();c.scale(FIRE_WIDTH,1);
 glow(92,565,260,'#d4813860');
 c.fillStyle='#a58b73';c.fillRect(-45,340,278,407);
 for(let row=0;row<11;row++)for(let j=-1;j<6;j++){
  const x=j*57-(row%2)*28,y=352+row*35;
  if(x>220)continue;c.fillStyle=['#855744','#946451','#9f6a53','#ac7961'][Math.floor(rand()*4)];c.fillRect(x,y,53,31);
 }
 c.fillStyle='#5c3d2d';c.fillRect(-28,363,274,18);
 c.fillStyle='#c49b75';c.fillRect(-30,332,279,18);
 c.fillStyle='#77513b';c.fillRect(-24,353,262,10);
 c.beginPath();c.moveTo(17,704);c.lineTo(17,493);c.quadraticCurveTo(99,395,180,493);c.lineTo(180,704);c.closePath();c.fillStyle='#201611';c.fill();
 glow(96,646,115,'#ef7c3299');
 for(let j=0;j<7;j++){let x=26+j*23,y=665+rand()*14,ht=55+rand()*98;flameSeeds.push({x,y,ht,phase:j*1.73});}
 c.save();c.translate(96,685);c.rotate(-.10);c.fillStyle='#4a2817';c.fillRect(-72,-7,144,15);c.rotate(.26);c.fillStyle='#6b3c23';c.fillRect(-63,0,126,14);c.restore();
 for(let j=0;j<18;j++)ellipse(32+rand()*133,693+rand()*8,2+rand()*5,2,'#f4a050');
 c.fillStyle='#91755f';c.fillRect(-25,728,271,20);
 // Garland and warm fairy lights over the mantel.
 c.strokeStyle='#203c26';c.lineWidth=18;c.beginPath();c.moveTo(-20,333);c.quadraticCurveTo(106,385,239,331);c.stroke();
 for(let j=0;j<18;j++){let x=j*14-7,y=335+20*Math.sin(j/17*Math.PI);glow(x,y,11,'#ffd68b85');ellipse(x,y,2.8,3.3,'#ffe6ad');}
 c.restore();
 // Christmas tree with tiered evergreen boughs and ornaments, visible
 // from the star at top to the branches at the edge of the globe.
 c.save();c.translate(TREE_CENTER+TREE_SHIFT,0);c.scale(TREE_WIDTH,1);c.translate(-TREE_CENTER,0);
 const cx=TREE_CENTER,top=126,base=765;
 c.fillStyle='#573827';c.fillRect(cx-19,base-35,38,65);
 for(let tier=0;tier<9;tier++){
  const y=top+tier*54,half=36+tier*13.3,depth=145;
  c.beginPath();c.moveTo(cx,y);
  for(let j=0;j<=8;j++){let t=j/8;c.lineTo(cx-half*t+(j%2?9:0),y+depth*t);}
  c.quadraticCurveTo(cx,y+depth+12,cx+half,y+depth);
  for(let j=8;j>=0;j--){let t=j/8;c.lineTo(cx+half*t-(j%2?9:0),y+depth*t);}
  c.closePath();let g=c.createLinearGradient(cx-half,y,cx+half,y+depth);g.addColorStop(0,'#558568');g.addColorStop(.32,'#356d4a');g.addColorStop(.68,'#174a32');g.addColorStop(1,'#102c20');c.fillStyle=g;c.fill();
  c.strokeStyle='#183d2c';c.lineWidth=1.5;c.stroke();
  // Layer fine light and dark needle clusters inside each bough. Independent
  // seeded generator means the existing fire and light animation is unchanged.
  c.save();c.clip();
  const nr=paperRandom(27831+tier*6553);
  for(let j=0;j<80;j++){
   const v=.14+nr()*.86,x=cx+(nr()*2-1)*half*v,yy=y+v*depth;
   const side=x<cx?-1:1;
   c.strokeStyle=j%3===0?'#8fb29875':j%3===1?'#0b30239c':'#54896c88';
   c.lineWidth=1.1+nr()*1.7;c.beginPath();c.moveTo(x,yy);c.lineTo(x+side*(4+nr()*11),yy+3+nr()*6);c.stroke();
  }
  c.restore();
 }
 // A dense evergreen leader and golden socket visibly connect the topper.
 c.fillStyle='#2d6946';c.beginPath();c.moveTo(cx-10,166);c.lineTo(cx-7,131);c.lineTo(cx,112);c.lineTo(cx+8,131);c.lineTo(cx+11,166);c.closePath();c.fill();
 c.strokeStyle='#77a388';c.lineWidth=2;c.beginPath();c.moveTo(cx-5,163);c.lineTo(cx,124);c.stroke();
 c.fillStyle='#b98532';c.fillRect(cx-4,124,8,20);c.fillStyle='#f5ce74';c.fillRect(cx-3,124,3,18);
 glow(cx,STAR_Y,44,'#ffca5a60');star(cx,STAR_Y,29);
 // Individual facets give the topper a metallic 3D appearance.
 for(let k=0;k<10;k++){
  const a=k*Math.PI/5-Math.PI/2,b=a+Math.PI/5;
  const r=k%2?12.18:29,r2=k%2?29:12.18;
  c.beginPath();c.moveTo(cx,STAR_Y);c.lineTo(cx+Math.cos(a)*r,STAR_Y+Math.sin(a)*r);c.lineTo(cx+Math.cos(b)*r2,STAR_Y+Math.sin(b)*r2);c.closePath();
  c.fillStyle=['#fff1b5','#d89e39','#ffdf85','#a77326','#fbd17b'][k%5];c.fill();
 }
 for(let j=0;j<112;j++){
  let y=top+65+rand()*(base-top-78),spread=22+(y-top)*.21,x=cx+(rand()*2-1)*spread*.82;
  const col=lightColors[j%lightColors.length],r=2.8+rand()*3.8;
  // An unlit bulb is dark glass, not a permanent colored halo.
  ellipse(x,y,r*.72,r*.72,'#293a31');
  const rng=paperRandom(91873+j*13337),on=rng()<.72;
  roomLights.push({x:treeX(x),y,r,col,rng,on,level:on?1:0,next:.12+rng()*1.8});
  if(j%8===0){ellipse(x+5,y+12,8,9,j%16?'#c79c49':'#a93932');ellipse(x+2,y+9,2,2,'#f5c891');}
 }
 c.restore();
 // Wrapped gifts peeking out beneath the tree.
 for(let j=0;j<3;j++){let x=440+j*58,y=744-(j%2)*17;c.fillStyle=['#8f332d','#a38a45','#3d624e'][j];c.fillRect(x,y,48,47);c.fillStyle='#e0bc78';c.fillRect(x+20,y,7,47);c.fillRect(x,y+16,48,6);}
 let table=c.createLinearGradient(0,793,0,1100);table.addColorStop(0,'#76523a');table.addColorStop(.5,'#432d21');table.addColorStop(1,'#241b18');c.fillStyle=table;c.fillRect(0,793,640,307);
 for(let j=0;j<26;j++){c.fillStyle='#291b1325';c.fillRect(0,798+j*12,640,1);}
 // Light defocus, not an unrecognizable smear.
 let vign=c.createRadialGradient(320,490,130,320,490,700);vign.addColorStop(0,'#00000000');vign.addColorStop(1,'#100b0870');c.fillStyle=vign;c.fillRect(0,0,640,1100);
 c.restore();
 const copy=document.createElement('canvas');copy.width=w;copy.height=h;copy.getContext('2d').drawImage(c.canvas,0,0);
 c.filter='blur(2.5px)';c.drawImage(copy,-3,-3,w+6,h+6);c.filter='none';
}
paintRoom(roomBase.getContext('2d'),640,1100);
// Refresh only the modest background texture at 18 Hz. The glass samples
// the very same animated texture, so the background lens stays synchronized.
const roomCanvas=document.createElement('canvas');roomCanvas.width=640;roomCanvas.height=1100;
const roomCtx=roomCanvas.getContext('2d');
let lastLightTime=0;
function updateTreeLights(t){
 // Time restarts every hour in the existing room animation; preserve states
 // across the wrap and after a suspended app.
 const dt=t>=lastLightTime?Math.min(.25,t-lastLightTime):.055;
 if(t<lastLightTime)for(const l of roomLights)l.next=t+l.rng()*1.8;
 lastLightTime=t;
 for(const l of roomLights){
  if(t>=l.next){
   l.on=!l.on;
   l.next=t+(l.on?.65+l.rng()*2.45:.25+l.rng()*1.45);
  }
  const target=l.on?1:0;
  l.level+= (target-l.level)*Math.min(1,dt*18);
 }
}
function paintAnimatedRoom(t){
 const c=roomCtx;c.clearRect(0,0,640,1100);c.drawImage(roomBase,0,0);
 function glow(x,y,r,col,alpha){c.save();c.globalAlpha=alpha;let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
 const flicker=.86+.09*Math.sin(t*3.3)+.05*Math.sin(t*7.4);
 c.save();c.scale(FIRE_WIDTH,1);
 glow(96,620,190,'#d98b4290',.21*flicker);
 c.save();
 c.beginPath();c.moveTo(20,704);c.lineTo(20,493);c.quadraticCurveTo(99,401,177,493);c.lineTo(177,704);c.closePath();c.clip();
 c.filter='blur(2px)';
 for(const f of flameSeeds){
  const x=f.x+Math.sin(t*2.7+f.phase)*4,y=f.y;
  const ht=f.ht*(.84+.19*Math.sin(t*3.7+f.phase)+.10*Math.sin(t*6.3-f.phase));
  const lean=8*Math.sin(t*2.1+f.phase);
  c.beginPath();c.moveTo(x-12,y);c.bezierCurveTo(x-27,y-ht*.38,x+lean+17,y-ht*.67,x+lean,y-ht);
  c.bezierCurveTo(x+lean+30,y-ht*.52,x+23,y-ht*.19,x+12,y);c.closePath();
  let g=c.createLinearGradient(0,y,0,y-ht);g.addColorStop(0,'#fff0b3');g.addColorStop(.32,'#ffc26b');g.addColorStop(.76,'#ed782e');g.addColorStop(1,'#c1491a80');c.fillStyle=g;c.fill();
  c.beginPath();c.moveTo(x-5,y);c.quadraticCurveTo(x+9,y-ht*.26,x+lean*.45,y-ht*.61);c.quadraticCurveTo(x+20,y-ht*.23,x+5,y);c.closePath();c.fillStyle='#fff2bf99';c.fill();
 }
 c.restore();
 c.restore();
 // Independently randomized dwell times; bulbs actually go dark, then
 // relight at full saturation. No global strobe or synchronized pattern.
 updateTreeLights(t);
 for(const l of roomLights){
  const a=l.level;
  if(a<.015)continue;
  glow(l.x,l.y,l.r*4.2,l.col,a*.65);
  glow(l.x,l.y,l.r*2.2,l.col,a*.98);
  c.save();c.globalAlpha=a;
  c.fillStyle=l.col;c.beginPath();c.ellipse(l.x,l.y,l.r*.83,l.r*.83,0,0,Math.PI*2);c.fill();
  c.fillStyle='#fff9eb';c.beginPath();c.ellipse(l.x-.4,l.y-.4,l.r*.30,l.r*.30,0,0,Math.PI*2);c.fill();c.restore();
 }
 // Slow gold pulse with occasional elegant, short-lived diffraction sparkle.
 const sx=treeX(TREE_CENTER),sy=STAR_Y,sh=starShimmer(t);
 glow(sx,sy,53,'#ffd57db0',.26+.23*sh);
 glow(sx,sy,17,'#fff5c9d0',.34+.54*sh);
 function glint(x,y,r,a){
  c.save();c.globalAlpha=a;c.fillStyle='#fff8d6';c.beginPath();
  c.moveTo(x,y-r);c.quadraticCurveTo(x+2,y-3,x+r*.72,y);
  c.quadraticCurveTo(x+2,y+3,x,y+r);c.quadraticCurveTo(x-2,y+3,x-r*.72,y);
  c.quadraticCurveTo(x-2,y-3,x,y-r);c.closePath();c.fill();c.restore();
 }
 glint(sx,sy,9+sh*24,sh*.85);
 const secondary=Math.pow(Math.max(0,Math.sin(t*.94+2.1)),18);
 glint(sx-22,sy-12,5+secondary*9,secondary*.72);
}
paintAnimatedRoom(0);
const festive=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,festive);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,roomCanvas);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
let lastRoom=-Infinity;
function updateRoom(t){
 if(t-lastRoom<1000/18)return;
 lastRoom=t;paintAnimatedRoom((t*.001)%3600);
 gl.bindTexture(gl.TEXTURE_2D,festive);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,roomCanvas);
}
const walnut=texCanvas(1024,256,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#6f3f24');g.addColorStop(.35,'#472519');g.addColorStop(.70,'#61351f');g.addColorStop(1,'#341b13');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let k=0;k<240;k++){
  let y=k*h/240;
  c.strokeStyle=k%5===0?'#a2714755':k%3===0?'#21100980':'#3b1a115a';
  c.lineWidth=k%7===0?1.8:.65;c.beginPath();
  for(let x=0;x<=w;x+=8){const v=y+Math.sin(x*.019+k*.11)*(1.4+2*Math.sin(k*.22)**2)+Math.sin(x*.043+k*.06)*.7;if(!x)c.moveTo(x,v);else c.lineTo(x,v);}
  c.stroke();
 }
});
// Sixteen fictional redacted document designs. A seeded generator keeps their
// appearance independent of the live physics random-number stream.
function paperRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const paperTex=texCanvas(1024,1024,(c,w,h)=>{
 const rnd=paperRandom(20261209),heads=['CASE FILE','REDACTED','MEMORANDUM','EXHIBIT','REVIEW COPY','DOCUMENT INDEX','FILE RECORD','ATTACHMENT'];
 const stock=['#f2ebd9','#e5dec9','#f8f4e9','#ded4bc','#f1eee4','#e9e3d4'];
 for(let i=0;i<16;i++){
  let x=i%4*256,y=(i>>2)*256;
  c.save();c.translate(x,y);
  c.fillStyle=stock[i%stock.length];c.fillRect(0,0,256,256);
  const g=c.createLinearGradient(0,0,256,256);g.addColorStop(0,'#ffffff25');g.addColorStop(.55,'#ffffff00');g.addColorStop(1,'#745b3229');c.fillStyle=g;c.fillRect(0,0,256,256);
  // Photocopier dust, faint aging and occasional file stamp.
  for(let j=0;j<480;j++){c.fillStyle=j%3?'#453b2d0b':'#ffffff45';c.fillRect(rnd()*256,rnd()*256,.7+rnd()*2,.6+rnd()*2);}
  c.fillStyle='#433e36';c.font='bold 18px serif';c.fillText(heads[i%8],13,23);
  c.font='11px monospace';c.fillText('SATIRICAL COPY • '+String(i+1).padStart(2,'0'),13,41);
  c.fillStyle='#a49b89';c.fillRect(13,47,230,1);
  for(let row=0;row<12;row++){
   let yy=57+row*15;let xx=13+(row%5===0?12:0);
   if((row+i)%4===0){c.fillStyle='#171717';c.fillRect(xx,yy,65+rnd()*138,10);}
   else{
    c.fillStyle='#706c62';for(let j=0;j<5;j++){let ww=13+rnd()*27;c.fillRect(xx,yy+2,ww,2+rnd());xx+=ww+5;if(xx>215)break;}
    if((row+i)%3===0){c.fillStyle='#232221';c.fillRect(125,yy,36+rnd()*65,8);}
   }
  }
  if(i%4===1||i%4===3){c.save();c.translate(174,201);c.rotate(-.16);c.strokeStyle='#913b34b0';c.lineWidth=2;c.strokeRect(-60,-18,120,27);c.fillStyle='#913b34b0';c.font='bold 14px sans-serif';c.textAlign='center';c.fillText(i%4===1?'REDACTED':'FILE COPY',0,1);c.restore();}
  c.strokeStyle='#8b826d70';c.lineWidth=3;c.strokeRect(3,3,250,250);c.restore();
 }
});
const plaque=texCanvas(1024,256,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#efd296');g.addColorStop(.22,'#97703a');g.addColorStop(.72,'#d7ac62');g.addColorStop(1,'#775020');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.fillStyle='#302219';c.fillRect(15,15,w-30,h-30);
 let e=c.createLinearGradient(0,20,0,h-20);e.addColorStop(0,'#483526');e.addColorStop(.55,'#251913');e.addColorStop(1,'#39271b');c.fillStyle=e;c.fillRect(24,24,w-48,h-48);
 c.strokeStyle='#bd9553';c.lineWidth=3;c.strokeRect(29,29,w-58,h-58);
 c.fillStyle='#ecd29b';c.textAlign='center';c.font='bold 27px sans-serif';c.fillText('S H A K E   T O   D I S C L O S E',w/2,209);
});
// Full-size maker's plate, not a screen-space overlay. The lettering is
// vertically elongated to compensate for the existing -.8 radian orbit limit.
const creditsTex=texCanvas(2048,2048,(c,w,h)=>{
 const mid=w/2;
 let g=c.createRadialGradient(mid,mid,80,mid,mid,mid);
 g.addColorStop(0,'#3b2b20');g.addColorStop(.80,'#271b13');g.addColorStop(1,'#180f0a');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 const metal=c.createLinearGradient(0,0,w,h);
 metal.addColorStop(0,'#b58135');metal.addColorStop(.32,'#f6dfa5');metal.addColorStop(.65,'#c3964d');metal.addColorStop(1,'#ebc784');
 c.strokeStyle=metal;c.lineWidth=22;c.beginPath();c.arc(mid,mid,956,0,Math.PI*2);c.stroke();
 c.strokeStyle='#a8824b';c.lineWidth=5;c.beginPath();c.arc(mid,mid,929,0,Math.PI*2);c.stroke();
 function line(text,y,size,weight='normal',max=1430,serif=false,monospace=false){
  c.save();c.translate(mid,y);c.scale(1,1.40);
  c.textAlign='center';c.textBaseline='middle';
  c.font=weight+' '+size+'px '+(monospace?'Courier New, monospace':serif?'Georgia, serif':'Arial, sans-serif');
  c.fillStyle='#0c0805';c.fillText(text,1,3,max);
  c.fillStyle='#f4dba0';c.fillText(text,0,0,max);c.restore();
 }
 function rule(y,half){c.strokeStyle='#b58c48';c.lineWidth=4;c.beginPath();c.moveTo(mid-half,y);c.lineTo(mid+half,y);c.stroke();}
 line('CHRISTMAS 2026',270,65,'bold',960);
 line('Shake to Disclose',408,112,'bold',1370,true);
 rule(500,585);
 line('Original sculpture: Best Friends Forever',573,62,'normal',1510);
 line('The Secret Handshake',690,104,'bold',1550,true);
 line('thesecrethandshake.com',803,77,'bold',1520);
 line('info@thesecrethandshake.com',906,72,'normal',1510);
 line('@thesecrethandshakeofficial',1007,72,'normal',1510);
 rule(1094,670);
 line('DIGITAL DESIGN & DEVELOPMENT',1177,62,'bold',1450);
 line('Greg Martin',1300,118,'bold',1370,true);
 // Extra clearance below the name, with a distinct serifed numeral 1.
 line('boxxdr1@gmail.com',1500,108,'bold',1390,false,true);
 line('Original sculpture model: CC0',1690,58,'normal',1000);
});
// Downward-facing circular face; +Z is the front of the globe, and the
// top of the inscription when viewed from underneath at the front.
const creditsDisk=surface(1,128,(v,u)=>{
 const a=u*Math.PI*2,x=v*Math.cos(a),z=v*Math.sin(a);
 return vertex([x,0,z],[0,-1,0],.5+x*.5,.5-z*.5);
});
const creditsY=-1.922,creditsRadius=1.665;
const label=texCanvas(256,128,(c,w,h)=>{c.fillStyle='#e0d3b4';c.fillRect(0,0,w,h);c.strokeStyle='#a42a25';c.lineWidth=4;c.strokeRect(10,30,w-20,68);c.fillStyle='#a42a25';c.font='bold 32px sans-serif';c.textAlign='center';c.fillText('CLASSIFIED',w/2,74);});
const gold=[.95,.65,.23],goldDark=[.69,.41,.11],wood=[.29,.115,.06],brass=[.85,.56,.18],ivory=[.78,.75,.65];
const objects=[],colliders=[],obstacles=[];
function obj(m,p,s,color,mode=0,texture=null,axes=null){let a=axes||[[s[0],0,0],[0,s[1],0],[0,0,s[2]]];objects.push({m,M:model(p,...a),color,mode,texture});}
function ell(p,s,c=gold,mode=1,collision=false){obj(sphere,p,s,c,mode);if(collision)colliders.push({p,s});}
function box(p,s,c=wood,mode=0){obj(cube,p,s,c,mode);obstacles.push({p,s});}
function limb(a,b,r1,r2=r1,c=gold){let y=unit(sub(b,a)),x=unit(cross(Math.abs(y[1])>.95?[0,0,1]:[0,1,0],y)),z=cross(x,y);obj(sphere,mul(add(a,b),.5),[],c,1,null,[mul(x,r1),mul(y,len(sub(a,b))*.59),mul(z,r2)]);}
function disk(y,r,h,c,mode=0){obj(cylinder,[0,y,0],[r,h,r],c,mode);ell([0,y+h,0],[r,.032,r],c,mode);}
obj(cylinder,[0,-1.63,0],[1.64,.27,1.64],wood,8,walnut);ell([0,-1.36,0],[1.64,.032,1.64],wood);disk(-1.85,1.68,.07,brass,1);disk(-1.36,1.53,.075,brass,1);disk(-1.25,1.37,.075,ivory);
// Curved enamel plate and real extruded title follow the curvature of the base.
const plateRadius=1.665,plateAngle=.60,plateY=-1.60,plateH=.165;
const plate=surface(1,72,(v,u)=>{let a=(u*2-1)*plateAngle,n=[Math.sin(a),0,Math.cos(a)];return vertex([n[0]*plateRadius,plateY+plateH*(1-2*v),n[2]*plateRadius],n,u,v);});
obj(plate,[0,0,0],[1,1,1],brass,4,plaque);
// Metal rim surfaces connect the front plate to the wooden cylinder.
for(let side of [-1,1]){
 const edge=surface(1,72,(v,u)=>{let a=(u*2-1)*plateAngle,r=1.635+v*.030;return vertex([r*Math.sin(a),plateY+side*plateH,r*Math.cos(a)],[0,side,0],u,v);});
 obj(edge,[0,0,0],[1,1,1],brass,1);
}
for(let i=0;i<4;i++){let a=i*1.7+.5,x=Math.cos(a)*1.02,z=Math.sin(a)*.7;box([x,-1.08,z],[.22,.15,.16],ivory);obj(quad,[x,-1.08,z+.163],[.21,.135,1],ivory,4,label);}
// v1.3: use the actual artist-published sculpture, not reconstructed faces.
const assets=window.globeAssets;
if(!assets||!assets.statue||!assets.title){err.textContent='The original statue asset is missing. Rebuild with the asset preparation step.';return;}
for(const part of assets.statue.parts)obj(assetMesh(part),[0,0,0],[1,1,1],[.94,.66,.29],1);
obj(assetMesh(assets.title),[0,0,0],[1,1,1],[1.0,.73,.28],1);
for(const foot of assets.feet){
 box([foot[0],-1.09,foot[1]],[.30,.12,.25],[.70,.67,.58]);
}
for(const c of assets.colliders)colliders.push(c);
function draw(m,M,color,mode,texture){gl.uniformMatrix4fv(U.uModel,false,M);gl.uniformMatrix3fv(U.uNormal,false,normal(M));gl.uniform3fv(U.color,color);gl.uniform1f(U.mode,mode);if(texture)gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(let i=0;i<3;i++){gl.enableVertexAttribArray(attr[i]);gl.vertexAttribPointer(attr[i],i===2?2:3,gl.FLOAT,false,32,[0,12,24][i]);}if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.indexCount,gl.UNSIGNED_SHORT,0);}else gl.drawArrays(gl.TRIANGLES,0,m.count);}
// Actual deck top = -1.25 + .075 + .032 = -1.143. Horizontal paper has b=0.
// R stays the liquid/inner radius, preserving the tested particle physics.
const R=1.68,C=[0,.10,0],floor=-1.142,particles=[],N=300;
// Scale assumption: 180 mm internal diameter, 3 mm glass wall.
const GLASS_THICKNESS=R*3/90,OUTER_R=R+GLASS_THICKNESS;
const PAPER_COLS=4,PAPER_ROWS=5,PAPER_VERTS=PAPER_COLS*PAPER_ROWS;
const buf=new Float32Array(N*PAPER_VERTS*8),pm=mesh(buf,true);
const cell=.115, floorRadius=Math.sqrt((R-.11)**2-(floor-C[1])**2), goldenAngle=Math.PI*(3-Math.sqrt(5));
function support(x,z){let y=floor;for(const o of obstacles){if(Math.abs(x-o.p[0])<o.s[0]+.015&&Math.abs(z-o.p[2])<o.s[2]+.015)y=Math.max(y,o.p[1]+o.s[1]);}return y;}
function key(p){return Math.floor(p[0]/cell)+','+Math.floor(p[2]/cell);}
const initialLayers=new Map();
for(let i=0;i<N;i++){
  let angle=i*goldenAngle+rand(-.085,.085),r=floorRadius*Math.sqrt((i+.5)/N);
  let x=Math.cos(angle)*r,z=Math.sin(angle)*r,base=support(x,z),k=key([x,0,z]),layer=initialLayers.get(k)||0;
  initialLayers.set(k,layer+1);
  const kind=i%20;let w,h;
  if(kind<10){w=rand(.029,.052);h=rand(.070,.115);}
  else if(kind<17){w=rand(.060,.095);h=rand(.052,.090);}
  else {w=rand(.086,.115);h=rand(.115,.145);}
  particles.push({p:[x,base+.012+Math.min(layer,5)*.008,z],v:V(),a:angle+rand(-1,1),b:rand(-.035,.035),spin:rand(-2.4,2.4),w,h,tile:i%16,rest:true,kind,weight:rand(.65,1.35),id:i,phase:rand(0,Math.PI*2),drag:rand(1.15,1.85),target:null,targetAge:0,mixed:false});
}
// Low-poly, double-sided curved paper. Static local mesh per fragment,
// one dynamic indexed draw call for all 300 sheets. Physics is untouched.
const paperIndices=[];
for(let i=0;i<N;i++){
 const p=particles[i],rnd=paperRandom(7319+i*7919),shape=[];
 const kind=p.kind,sign=rnd()<.5?-1:1;
 const curl=(.15+rnd()*.38)*Math.min(p.w,p.h),twist=(rnd()-.5)*.8*Math.min(p.w,p.h);
 const fold=kind>=17||i%7===0,foldAt=rnd()*.8-.4,foldDepth=(.22+rnd()*.6)*Math.min(p.w,p.h);
 const torn=kind>=10&&kind<17;
 for(let row=0;row<PAPER_ROWS;row++){
  const v=row/(PAPER_ROWS-1)*2-1;
  for(let col=0;col<PAPER_COLS;col++){
   const u=col/(PAPER_COLS-1)*2-1;
   let x=p.w*u,y=p.h*v;
   if(torn&&col===0)x+=p.w*(.04+rnd()*.20);
   if(torn&&col===PAPER_COLS-1)x-=p.w*(.04+rnd()*.22);
   if(torn&&(row===0||row===PAPER_ROWS-1))y-=Math.sign(v)*p.h*rnd()*.14;
   let z=sign*curl*(kind<10?v*v:u*u)+twist*u*v;
   if(fold)z+=sign*foldDepth*Math.max(0,u-foldAt)*.9;
   if(i%5===0)z+=curl*Math.max(0,u+v-.6)*.6;
   shape.push({p:[x,y,z],n:[0,0,0],u:(u+1)*.5,v:(v+1)*.5});
  }
 }
 // Anchor the lowest face above the floor when a sheet rests horizontally.
 const maxZ=Math.max(...shape.map(q=>q.p[2]));
 for(const q of shape)q.p[2]-=maxZ;
 function face(a,b,c){
  const n=cross(sub(shape[b].p,shape[a].p),sub(shape[c].p,shape[a].p));
  for(const j of [a,b,c])shape[j].n=add(shape[j].n,n);
  const off=i*PAPER_VERTS;paperIndices.push(off+a,off+b,off+c);
 }
 for(let r=0;r<PAPER_ROWS-1;r++)for(let c=0;c<PAPER_COLS-1;c++){
  let a=r*PAPER_COLS+c,b=a+1,d=a+PAPER_COLS,e=d+1;
  face(a,b,e);face(a,e,d);
 }
 for(const q of shape)q.n=unit(q.n);
 p.paperShape=shape;
 p.paperRadius=Math.max(...shape.map(q=>len(q.p)));
}
pm.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,pm.ib);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(paperIndices),gl.STATIC_DRAW);
pm.indexCount=paperIndices.length;
let yaw=0,pitch=.23,zoom=5.7,eye=[0,.7,5.7],right=[1,0,0],up=[0,1,0],forward=[0,0,1],grav=[0,-1,0],acc=[0,0,0],turb=0,latest=0,impulse=0,mix=0;
function world(v){const c=Math.cos(yaw),s=Math.sin(yaw);return [v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c];}
window.motion=(gx,gy,gz,ax,ay,az)=>{
 if(![gx,gy,gz,ax,ay,az].every(Number.isFinite))return;
 const g=unit(world([-gx,-gy,-gz]));if(len(g)>.1)grav=g;
 const m=Math.hypot(ax,ay,az);acc=m>.25?world([-ax,-ay,-az]):V();
 latest=performance.now();impulse=Math.max(impulse,clamp((m-.30)/5.5,0,3.8));
 // Strong motions sustain an independent volumetric mixing field; light flicks do not.
 if(m>5.5)mix=Math.max(mix,clamp((m-5.5)/7,.12,1));
};
// Choose a temporary destination in one of six vertical bands. These are
// fluid steering targets, not position resets. Across all particles the
// bands receive equal representation; within each band azimuth/depth vary.
function nextTarget(p){
 const band=(p.id*73+Math.floor(rand(0,6))*6)%6;
 for(let attempt=0;attempt<12;attempt++){
  const y=floor+.18+(band+rand(.12,.88))*(C[1]+R-.25-floor-.18)/6;
  const rr=Math.sqrt(Math.max(.01,(R-.20)**2-(y-C[1])**2));
  const angle=rand(0,Math.PI*2),r=Math.sqrt(rand(.02,.91))*rr;
  const q=[Math.cos(angle)*r,y,Math.sin(angle)*r];
  if(y<support(q[0],q[2])+.11)continue;
  if(colliders.some(c=>len(sub(q,c.p).map((x,i)=>x/(c.s[i]+.11)))<1))continue;
  p.target=q;p.targetAge=rand(1.3,3.2);return;
 }
 p.target=[rand(-.5,.5),.95,rand(-.5,.5)];p.targetAge=rand(1.1,2.1);
}
function wake(p,power,local=false){
 p.rest=false;const lift=local?.20+power*.40:.10+power*.52;
 p.v=add(mul(acc,.035),[rand(-.70,.70)*power,lift*rand(.30,1.40),rand(-.70,.70)*power]);
}
function stir(power,center){for(const p of particles){if(center&&len(sub(p.p,center))>.65)continue;if(center||Math.random()<Math.min(1,power*.6))wake(p,power,!!center);}if(!center)turb=Math.max(turb,power);}
function step(dt,time){
 if(time-latest>160)acc=mul(acc,Math.exp(-dt*10));
 let shock=impulse;impulse*=Math.exp(-dt*12);
 turb=Math.min(2.6,turb*Math.exp(-dt*.43)+shock*dt*2.8);
 mix=Math.max(0,mix-dt*.32);
 const force=len(acc),buckets=new Map();
 function addRest(p){let k=key(p.p),list=buckets.get(k);if(!list)buckets.set(k,list=[]);list.push(p);}
 for(const p of particles)if(p.rest)addRest(p);
 for(const p of particles){
  let ground=support(p.p[0],p.p[2]),perched=p.p[1]>ground+.10;
  if(p.rest){
   let rate=perched?shock*22:Math.max(0,shock-.035)*5.5+turb*.22;
   if(mix>.36)rate+=mix*13;
   if(Math.random()<1-Math.exp(-dt*rate)){wake(p,Math.min(3.3,shock+turb*.3));}
   else if(grav[1]>-.72){p.rest=false;p.v=mul(grav,.10);}
   else continue;
  }
  let rel=sub(p.p,C),phase=p.phase,t=time*.001;
  // Signed currents: different layers and individual phases flow both up and down.
  let flow=[Math.sin(rel[1]*3.7+t*1.8+phase)*.65-rel[2]*.35,
    Math.sin(rel[0]*3.2+rel[2]*2.7+t*1.9+phase)*.64+Math.cos(rel[1]*3.1-t*1.2+phase)*.22,
    Math.cos(rel[1]*3.2-t*1.7+phase)*.65+rel[0]*.35];
  let steering=V();
  if(mix>.06){
   p.targetAge-=dt;
   if(!p.target||p.targetAge<=0)nextTarget(p);
   const d=sub(p.target,p.p);
   // Damped, bounded acceleration produces smooth trajectories without teleporting.
   const desired=mul(unit(d),Math.min(3.8,len(d)*4.5));
   steering=mul(sub(desired,p.v),Math.min(7,mix*9));
   p.mixed=true;
  }else if(p.mixed){p.target=null;p.mixed=false;}
  let gravity=mul(grav,.23*p.weight),motion=mul(acc,.13),current=mul(flow,turb*(1-mix*.65));
  p.v=add(p.v,mul(add(add(gravity,motion),add(current,steering)),dt));
  p.v=mul(p.v,Math.exp(-dt*p.drag));
  const speed=len(p.v);if(speed>4.5)p.v=mul(p.v,4.5/speed);
  p.p=add(p.p,mul(p.v,dt));p.a+=dt*(p.spin+turb*.6);p.b+=dt*(p.spin*.69+turb*.7);
  let q=sub(p.p,C),l=len(q),lim=R-.025-p.paperRadius;
  if(l>lim){let n=unit(q);p.p=add(C,mul(n,lim));let k=dot(p.v,n);if(k>0)p.v=sub(p.v,mul(n,1.24*k));}
  ground=support(p.p[0],p.p[2]);
  if(p.p[1]<ground+.012){
   p.p[1]=ground+.012;p.v[1]=Math.max(0,-p.v[1]*.12);p.v[0]*=Math.exp(-dt*9);p.v[2]*=Math.exp(-dt*9);
   if(len(p.v)<.16&&turb<.22&&mix<.06&&force<.30&&grav[1]<-.78){
    const occupied=(buckets.get(key(p.p))||[]).filter(other=>other!==p&&other.rest&&Math.abs(other.p[1]-ground)<.095);
    if(occupied.length>3){let dir=unit([p.p[0],0,p.p[2]]);if(len(dir)<.1)dir=[1,0,0];p.v=add(mul([-dir[2],0,dir[0]],rand(-.15,.15)),mul(dir,-.09));}
    else {p.p[1]=ground+.012+occupied.length*.008;p.rest=true;p.b=rand(-.035,.035);p.v=V();addRest(p);}
   }
  }
  for(const c of colliders){
   let d=sub(p.p,c.p),q=d.map((x,i)=>x/(c.s[i]+.025)),l=len(q);
   if(l<1){
    if(l<.00001){q=[0,1,0];l=1;}
    let n=unit(q.map((x,i)=>x/(c.s[i]+.025)));p.p=add(c.p,q.map((x,i)=>x*(c.s[i]+.025)*1.025/l));
    let k=dot(p.v,n);if(k<0)p.v=sub(p.v,mul(n,k*1.05));
    if(n[1]>.78&&len(p.v)<.18&&turb<.20&&mix<.06&&force<.30){p.rest=true;p.b=0;p.v=V();addRest(p);}
   }
  }
  let bottom=support(p.p[0],p.p[2])+.012;if(p.p[1]<bottom){p.p[1]=bottom;p.v[1]=Math.max(0,p.v[1]);}
 }
}
function renderPaper(){
 let k=0;
 for(const p of particles){
  const ca=Math.cos(p.a),sa=Math.sin(p.a),cb=Math.cos(p.b),sb=Math.sin(p.b);
  const ux=ca,uy=0,uz=sa,vx=-sa*cb,vy=sb,vz=ca*cb,nx=-sa*sb,ny=-cb,nz=ca*sb;
  const tx=p.tile%4/4,ty=(p.tile>>2)/4;
  for(const q of p.paperShape){
   const [x,y,z]=q.p,[a,b,c]=q.n;
   // Last-line containment guard for all actual curved vertices, including
   // resting sheets shifted by contact with the floor, boxes or statues.
   let px=p.p[0]+ux*x+vx*y+nx*z,py=p.p[1]+uy*x+vy*y+ny*z,pz=p.p[2]+uz*x+vz*y+nz*z;
   const dx=px-C[0],dy=py-C[1],dz=pz-C[2],rr=dx*dx+dy*dy+dz*dz,inner=R-.025;
   if(rr>inner*inner){const scale=inner/Math.sqrt(rr);px=C[0]+dx*scale;py=C[1]+dy*scale;pz=C[2]+dz*scale;}
   buf[k++]=px;buf[k++]=py;buf[k++]=pz;
   buf[k++]=ux*a+vx*b+nx*c;buf[k++]=uy*a+vy*b+ny*c;buf[k++]=uz*a+vz*b+nz*c;
   buf[k++]=tx+.004+q.u*.242;buf[k++]=ty+.004+q.v*.242;
  }
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,pm.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,buf);draw(pm,identity,ivory,3,paperTex);
}
function resize(){let d=Math.min(devicePixelRatio||1,1.65),w=Math.round(canvas.clientWidth*d),h=Math.round(canvas.clientHeight*d);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
let last=performance.now(),paused=false;
// Air pocket follows buoyancy toward the upper inner glass. Its short radial
// axis makes it a lens rather than a large free-floating sphere.
// Volume is represented as radius cubed (common 4pi/3 factor cancels).
const AIR_TOTAL=.165*.049*.127;
const air={dir:[0,1,0],micro:[],cool:0,volume:AIR_TOTAL};
const bubbleRng=paperRandom(186417);
function airCenter(){return add(C,mul(air.dir,R-.085));}
function bubbleBasis(d){const x=unit(cross(Math.abs(d[1])>.9?[0,0,1]:[0,1,0],d));return [x,cross(x,d)];}
function updateBubbles(dt){
 let dest=mul(grav,-1);
 // Keep the pocket above the pedestal plane even if inverted.
 if(dest[1]<-.57)dest=unit([dest[0]||.02,-.57,dest[2]]);
 const next=add(mul(air.dir,Math.exp(-dt*3.5)),mul(dest,1-Math.exp(-dt*3.5)));
 air.dir=len(next)>.001?unit(next):dest;
 const shaking=clamp((mix-.24)/.76,0,1),center=airCenter();
 air.cool-=dt;
 if(shaking>.12&&air.cool<=0&&air.micro.length<36&&air.volume>AIR_TOTAL*.15){
  air.cool=.035+.09*(1-shaking);
  const maxTake=Math.min(air.volume-AIR_TOTAL*.12,AIR_TOTAL*(.022+.055*shaking));
  const volume=Math.min(maxTake,(.027+bubbleRng()*.022)**3);
  if(volume>1e-8){
   const r=Math.cbrt(volume),a=bubbleRng()*Math.PI*2,[x,z]=bubbleBasis(air.dir);
   const tangent=add(mul(x,Math.cos(a)),mul(z,Math.sin(a)));
   const offset=add(mul(air.dir,-(.045+r)),mul(tangent,.04+bubbleRng()*.055));
   const kick=add(mul(air.dir,-(.48+shaking*.85)),mul(tangent,.2+bubbleRng()*.45));
   air.micro.push({p:add(center,offset),v:kick,r,volume,age:0,phase:bubbleRng()*6.283});
   air.volume-=volume;
  }
 }
 const remaining=[];
 for(const b of air.micro){
  b.age+=dt;
  const delta=sub(center,b.p),distance=len(delta),buoy=mul(grav,-1);
  // While shaking, the liquid pushes detached bubbles down and around the
  // globe. Afterward buoyancy and gentle wall-following steer them home.
  const rise=.25+b.r*5.8;
  const wobble=[Math.sin(b.age*4+b.phase)*.07,Math.cos(b.age*2+b.phase)*.025,Math.cos(b.age*3.3+b.phase)*.07];
  const home=mul(unit(delta),rise);
  const drift=add(mul(buoy,.11),wobble);
  let desired;
  if(shaking>.10){
   const swirl=[Math.sin(b.p[1]*4+b.age*3+b.phase)*.5,-.38*air.dir[1],Math.cos(b.p[0]*3+b.age*2+b.phase)*.5];
   desired=add(add(mul(buoy,rise*.32),mul(acc,.05)),mul(swirl,shaking));
  }else desired=add(home,mul(drift,Math.min(1,distance*2)));
  const response=shaking>.10?2.1:3.8;
  b.v=add(b.v,mul(sub(desired,b.v),Math.min(1,dt*response)));
  b.p=add(b.p,mul(b.v,dt));
  // Avoid the solid statue and pedestal surfaces using the existing bounds.
  for(const c of colliders){
   const diff=sub(b.p,c.p),scaled=diff.map((v,i)=>v/(c.s[i]+b.r)),l=len(scaled);
   if(l<1&&l>.00001&&shaking>.1){
    b.p=add(c.p,mul(diff,1.01/l));
    const n=unit(diff),inward=dot(b.v,n);if(inward<0)b.v=sub(b.v,mul(n,inward));
   }
  }
  b.p[1]=Math.max(floor+b.r+.025,b.p[1]);
  const rel=sub(b.p,C),l=len(rel),lim=R-b.r-.025;
  if(l>lim){const n=unit(rel);b.p=add(C,mul(n,lim));const outward=dot(b.v,n);if(outward>0)b.v=sub(b.v,mul(n,outward));}
  // Do not evaporate or time out. On contact with the main pocket return
  // the exact detached air volume. The remaining pocket grows visibly.
  if(shaking<.10&&b.age>.65&&len(sub(center,b.p))<.11+b.r){
   air.volume+=b.volume;continue;
  }
  remaining.push(b);
 }
 air.micro=remaining;
 // Slow coalescence between contacting detached bubbles, conserving volume.
 if(shaking<.10){
  for(let i=0;i<air.micro.length;i++){
   const a=air.micro[i];
   for(let j=air.micro.length-1;j>i;j--){
    const b=air.micro[j];
    if(len(sub(a.p,b.p))>(a.r+b.r)*.80||a.volume+b.volume>AIR_TOTAL*.23)continue;
    const vol=a.volume+b.volume;
    a.p=mul(add(mul(a.p,a.volume),mul(b.p,b.volume)),1/vol);
    a.v=mul(add(mul(a.v,a.volume),mul(b.v,b.volume)),1/vol);
    a.volume=vol;a.r=Math.cbrt(vol);air.micro.splice(j,1);
   }
  }
 }
 if(!air.micro.length)air.volume=AIR_TOTAL;
}
function drawBubbles(){
 const d=air.dir,[ax,az]=bubbleBasis(d),p=airCenter();
 const k=Math.cbrt(air.volume/AIR_TOTAL);
 draw(sphere,model(p,mul(ax,.165*k),mul(d,.049*k),mul(az,.127*k)),[1,1,1],5,null);
 // Smaller bubbles have visible edges and one bright glint, with no solid fill.
 for(const b of air.micro)draw(sphere,model(b.p,[b.r,0,0],[0,b.r*1.06,0],[0,0,b.r]),[1,1,1],10,null);
}
function frame(t){
 requestAnimationFrame(frame);if(paused)return;resize();
 let dt=clamp((t-last)/1000,.001,.035);last=t;
 eye=[Math.sin(yaw)*Math.cos(pitch)*zoom,Math.sin(pitch)*zoom-.18,Math.cos(yaw)*Math.cos(pitch)*zoom];
 let target=[0,-.20,0];forward=unit(sub(eye,target));right=unit(cross([0,1,0],forward));up=cross(forward,right);
 step(dt,t);updateBubbles(dt);updateRoom(t);
 gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.045,.065,.088,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(false);
 gl.uniformMatrix4fv(U.uVP,false,identity);gl.uniform3fv(U.eye,eye);gl.uniform1i(U.tex,0);gl.uniform1f(U.roomTime,(t*.001)%3600);
 gl.uniform3fv(U.camRight,right);gl.uniform3fv(U.camUp,up);gl.uniform2f(U.resolution,canvas.width,canvas.height);
 draw(quad,identity,[1,1,1],6,festive);
 const vp=mat(perspective(2*Math.atan(Math.tan(.34)/Math.min(1,canvas.width/canvas.height)),canvas.width/canvas.height,.1,50),look(eye,target));
 gl.uniformMatrix4fv(U.uVP,false,vp);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 // Safe background-only optical pass. Draw it behind all physical objects.
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
 draw(glassSphere,model(C,[OUTER_R,0,0],[0,OUTER_R,0],[0,0,OUTER_R]),[1,1,1],9,festive);
 gl.disable(gl.CULL_FACE);
 // Soft ground contact shadow below the base.
 draw(quad,model([0,-1.928,0],[1.95,0,0],[0,0,-1.77],[0,1,0]),[1,1,1],7,null);
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
 for(const o of objects)draw(o.m,o.M,o.color,o.mode,o.texture);
 // The plaque closes the open underside of the base. Render only from below
 // so the texture cannot appear through the pedestal when viewed from above.
 if(eye[1]<creditsY)draw(creditsDisk,model([0,creditsY,0],[creditsRadius,0,0],[0,1,0],[0,0,creditsRadius]),[1,1,1],12,creditsTex);
 renderPaper();
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
 drawBubbles();
 // Blend the near-side reflective surface over the visible statues and papers.
 // The sphere mesh is inward-wound, so cull FRONT to select its near side.
 gl.cullFace(gl.FRONT);
 // Composite the weak liquid/glass boundary first, then the outer surface.
 draw(glassSphere,model(C,[R,0,0],[0,R,0],[0,0,R]),[1,1,1],11,null);
 draw(glassSphere,model(C,[OUTER_R,0,0],[0,OUTER_R,0],[0,0,OUTER_R]),[1,1,1],2,null);
 gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);
}
let touches=new Map(),drag=false,start=0,lastTap=0,span=0;const hint=document.getElementById('hint');
function dist(){let a=[...touches.values()];return a.length>1?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===1){drag=false;start=performance.now();}else{drag=true;span=dist();}hint.style.opacity='0';startAudio();});
canvas.addEventListener('pointermove',e=>{let old=touches.get(e.pointerId);if(!old)return;let dx=e.clientX-old.x,dy=e.clientY-old.y;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size>1){let s=dist();if(span>0&&s>0)zoom=clamp(zoom*span/s,3.4,8);span=s;return;}if(Math.hypot(dx,dy)>1.5)drag=true;if(drag){yaw-=dx*.008;pitch=clamp(pitch+dy*.006,-.8,1.25);}});
function tap(e){let x=(e.clientX/canvas.clientWidth-.5)*2,y=(.5-e.clientY/canvas.clientHeight)*2;if(Math.abs(x)>.82||Math.abs(y)>.74){if(performance.now()-lastTap<330){yaw=0;pitch=.23;zoom=5.7;}lastTap=performance.now();return;}let p=add(C,add(mul(right,x*zoom*Math.tan(.34)),mul(up,y*zoom*Math.tan(.34)/Math.min(1,canvas.width/canvas.height))));stir(.48,p);bell(.025);}
canvas.addEventListener('pointerup',e=>{if(touches.size===1&&!drag&&performance.now()-start<350)tap(e);touches.delete(e.pointerId);span=dist();});canvas.addEventListener('pointercancel',e=>touches.delete(e.pointerId));
let audio=null,master=null,timer=null,sound=true,idx=0;try{sound=localStorage.getItem('music')!=='off';}catch(e){}
const btn=document.getElementById('sound');function showSound(){btn.textContent=sound?'♫':'♩̸';btn.setAttribute('aria-pressed',String(sound));}showSound();
const melody=[[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[62,1],[62,1],[64,1],[62,2],[67,2],[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1],[65,1],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]];
function note(m,vol=.10){if(!audio||!master||!sound)return;let t=audio.currentTime,f=440*Math.pow(2,(m-69)/12);for(let [ratio,amp,decay] of [[1,1,.65],[2.01,.22,.30],[3.02,.06,.15]]){let o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f*ratio;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol*amp,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.connect(g).connect(master);o.start(t);o.stop(t+decay+.02);}}
function bell(v){note(88,v);}
function tick(){if(!sound||paused||!audio)return;let [n,d]=melody[idx++%melody.length];note(n);if(idx%4===1)note(n-12,.034);timer=setTimeout(tick,d*370);}
function startAudio(){if(!sound||paused)return;try{if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=.6;master.connect(audio.destination);}audio.resume();if(timer===null)tick();}catch(e){}}
function stopAudio(){clearTimeout(timer);timer=null;if(audio)audio.suspend();}
btn.addEventListener('click',()=>{sound=!sound;try{localStorage.setItem('music',sound?'on':'off');}catch(e){}showSound();if(sound)startAudio();else stopAudio();});
window.pauseGlobe=()=>{paused=true;stopAudio();};window.resumeGlobe=()=>{paused=false;last=performance.now();if(audio&&sound)startAudio();};
window.browserControls={startAudio,shake(){stir(2.8);mix=1;impulse=3.2;latest=performance.now();},reset(){yaw=0;pitch=.23;zoom=5.7;},zoomBy(f){zoom=clamp(zoom*f,3.4,8);}};
canvas.addEventListener('wheel',e=>{e.preventDefault();window.browserControls.zoomBy(Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.004));},{passive:false});
setTimeout(()=>hint.style.opacity='0',4000);requestAnimationFrame(frame);
})();