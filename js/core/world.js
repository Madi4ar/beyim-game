/* 3D-мир: рендер, изгиб мира, небо и смена суток, дорога, декор, фоны карт, частицы,
   фабрики игровых объектов (монеты, препятствия, бусты, ворота). Герой бежит в z=0, мир едет к +z. */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var T=THREE,W=Z.W={},rnd=Math.random,PI=Math.PI;
var WINTER=true;                          // зима на обеих картах; false — вернуть лето
W.LANE=2.2;W.TILE=10;W.NT=16;W.FAR=150;

/* === 1. РЕНДЕР === */
var cv=document.getElementById('gl');
W.ok=true;
try{W.R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});}catch(e){W.ok=false;return;}
var R=W.R,scene=W.scene=new T.Scene();
W.cam=new T.PerspectiveCamera(62,1,.1,600);
W.quality=1;
var DPR=window.matchMedia&&matchMedia('(pointer:coarse)').matches?1.5:2;      // на телефоне плотность выше 1.5 почти не видна, а стоит дорого
W.resize=function(){
 var w=window.innerWidth,h=window.innerHeight;
 R.setPixelRatio(Math.min(window.devicePixelRatio||1,DPR)*W.quality);
 R.setSize(w,h,false);W.cam.aspect=w/h;
 W.cam.fov=w<h?70:58;                     // в портрете шире угол, чтобы дорога помещалась
 W.baseFov=W.cam.fov;W.cam.updateProjectionMatrix();
};
window.addEventListener('resize',W.resize);

/* === 2. ИЗГИБ МИРА: вершины вдали смещаются по квадрату расстояния === */
var CURVE={value:new T.Vector2(0,-.0012)};
W.curve=CURVE.value;W.curveTarget=new T.Vector2(0,-.0012);
function curved(m){
 m.onBeforeCompile=function(sh){
  sh.uniforms.uCurve=CURVE;
  sh.vertexShader='uniform vec2 uCurve;\n'+sh.vertexShader.replace('#include <project_vertex>',
   'vec4 mvPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\n'+
   'vec4 wpC=modelMatrix*mvPosition;float dC=max(0.0,-wpC.z);\nwpC.x+=uCurve.x*dC*dC;wpC.y+=uCurve.y*dC*dC;\n'+
   'mvPosition=viewMatrix*wpC;\ngl_Position=projectionMatrix*mvPosition;');
 };
 m.customProgramCacheKey=function(){return 'curve';};
 return m;
}
W.curved=curved;
// Смещение точки так же, как в шейдере (для экранных координат)
W.bend=function(v){var d=Math.max(0,-v.z);v.x+=CURVE.value.x*d*d;v.y+=CURVE.value.y*d*d;return v;};

var MC={};
function mat(c,o){                       // общий кэш материалов
 var key=c+'|'+(o?JSON.stringify(o):'');
 if(MC[key])return MC[key];
 var m=new T.MeshLambertMaterial({color:c});
 if(o){if(o.e)m.emissive=new T.Color(o.e);if(o.ei!==undefined)m.emissiveIntensity=o.ei;
  if(o.op!==undefined){m.transparent=true;m.opacity=o.op;m.depthWrite=false;}}
 return MC[key]=curved(m);
}
function basic(c,o){var m=new T.MeshBasicMaterial({color:c});
 if(o){if(o.op!==undefined){m.transparent=true;m.opacity=o.op;m.depthWrite=false;}if(o.add)m.blending=T.AdditiveBlending;if(o.map)m.map=o.map;if(o.side)m.side=o.side;if(o.fog===false)m.fog=false;}
 return curved(m);}
W.mat=mat;W.basic=basic;
function flat(g){g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g;}
W.flat=flat;
function mesh(g,m,x,y,z,p){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(p)p.add(o);return o;}
W.mesh=mesh;
var G={box:new T.BoxGeometry(1,1,1)};
W.G=G;
function box(w,h,d,m,x,y,z,p){var o=mesh(G.box,m,x,y,z,p);o.scale.set(w,h,d);return o;}
W.box=box;
// Склейка: все сетки группы с одним материалом становятся одной — меньше команд отрисовки
// paint — цвет материалов уходит в вершины, и вся группа рисуется одной сеткой
function bake(g,paint){
 g.updateMatrixWorld(true);
 var inv=new T.Matrix4().copy(g.matrixWorld).invert(),mats=[],parts=[];
 g.traverse(function(o){if(!o.isMesh)return;var om=paint||o.material,k=mats.indexOf(om);if(k<0){k=mats.push(om)-1;parts.push([]);}
  var q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));parts[k].push(paint?tinted(q,o.material.color,0,0,0):q);});
 while(g.children.length)g.remove(g.children[0]);
 parts.forEach(function(l,k){mesh(join(l,['position','normal',paint?'color':'uv']),mats[k],0,0,0,g).frustumCulled=false;});
 return g;
}
function join(l,names){
 var r=new T.BufferGeometry();
 names.forEach(function(n){var sz=l[0].attributes[n].itemSize,len=0,at=0;l.forEach(function(q){len+=q.attributes[n].array.length;});
  var a=new Float32Array(len);l.forEach(function(q){a.set(q.attributes[n].array,at);at+=q.attributes[n].array.length;});r.setAttribute(n,new T.BufferAttribute(a,sz));});
 return r;
}
// Геометрия одного цвета (c — цвет, a — прозрачность, если нужна) для склейки с другими
function tinted(g,c,x,y,z,a){var q=g.index?g.toNonIndexed():g.clone(),n=q.attributes.position.count,k=a===undefined?3:4,C=new Float32Array(n*k);
 for(var i=0;i<n;i++){C[i*k]=c.r;C[i*k+1]=c.g;C[i*k+2]=c.b;if(k===4)C[i*k+3]=a;}
 q.setAttribute('color',new T.BufferAttribute(C,k));q.translate(x,y,z);return q;}

/* === 3. ТЕКСТУРЫ ИЗ CANVAS (картинки с диска WebGL не берёт) === */
function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 var t=new T.CanvasTexture(c);t.anisotropy=R.capabilities.getMaxAnisotropy();return t;}
W.canvasTex=canvasTex;
var radialTex=canvasTex(128,128,function(g,w){var gr=g.createRadialGradient(64,64,0,64,64,64);
 gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,w);});
var shadowTex=canvasTex(128,128,function(g,w){var gr=g.createRadialGradient(64,64,0,64,64,64);
 gr.addColorStop(0,'rgba(0,0,0,.5)');gr.addColorStop(.6,'rgba(0,0,0,.25)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,w);});
W.radialTex=radialTex;
var shadowMat=curved(new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
var shadowGeo=new T.PlaneGeometry(1,1);shadowGeo.rotateX(-PI/2);
W.shadow=function(sx,sz,p){var s=mesh(shadowGeo,shadowMat,0,.03,0,p);s.scale.set(sx,1,sz);s.renderOrder=1;return s;};

/* === 4. ПАЛИТРЫ КАРТ: в «Дала» всегда день, в «Түнгі қала» — ночь === */
function pal(o){var r={};for(var k in o)r[k]=new T.Color(o[k]);return r;}
var DALA=pal({top:'#2f8fdc',bot:'#cfeefa',fog:'#bfe3f2',sun:'#fff4c0',hemi:'#ffffff',gnd:'#7a9a5a',dir:'#fff6e0',gA:'#8fcb68',gB:'#84c05f',rA:'#bfb5a2',rB:'#b3a994',mtn:'#8aa6c8',mtn2:'#6f93b8',hill:'#78b56a',cloud:'#ffffff',ed:'#fdfbf5'});
var CITY=pal({top:'#040c34',bot:'#4c4fa8',fog:'#232a6a',sun:'#e8eeff',hemi:'#6a70c0',gnd:'#202040',dir:'#a0a8ff',gA:'#21483a',gB:'#1d4134',rA:'#4e557c',rB:'#484e73',mtn:'#1c2250',mtn2:'#1c2250',hill:'#1a2a40',cloud:'#2a3270',ed:'#b1beed'});
if(WINTER){
 Object.assign(DALA,pal({top:'#4f93cc',bot:'#dce9f3',fog:'#cfdfec',sun:'#fff8e0',gnd:'#8fa3bb',dir:'#fff8ee',gA:'#bac8da',gB:'#b0c0d4',rA:'#a9afb9',rB:'#9ea5b0',mtn:'#93abc8',mtn2:'#7f9abb',hill:'#afc0d8'}));
 Object.assign(CITY,pal({top:'#06123c',bot:'#5a68b4',fog:'#2c3674',gA:'#98a5d0',gB:'#8c99c6'}));
}
var C={};for(var k0 in DALA)C[k0]=new T.Color();
W.C=C;W.night=0;

/* === 5. НЕБО, СВЕТ, ТУМАН === */
scene.fog=new T.Fog(0xbfe3f2,45,W.FAR);
var hemi=new T.HemisphereLight(0xffffff,0x7a9a5a,.6);scene.add(hemi);
var sun=new T.DirectionalLight(0xffffff,.8);sun.position.set(-6,12,5);scene.add(sun);
var amb=new T.AmbientLight(0xffffff,.06);scene.add(amb);
var skyU={top:{value:new T.Color()},bot:{value:new T.Color()}};
var sky=new T.Mesh(new T.SphereGeometry(500,24,12),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying float vY;void main(){vY=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform vec3 top;uniform vec3 bot;varying float vY;void main(){float t=clamp(vY*2.2+.08,0.0,1.0);gl_FragColor=vec4(mix(bot,top,pow(t,.8)),1.0);}'}));
sky.renderOrder=-10;scene.add(sky);

// Фон не изгибается: он «бесконечно далеко» и движется вместе с камерой
var back=W.back=new T.Group();scene.add(back);
var sunM=new T.Mesh(new T.CircleGeometry(9,32),new T.MeshBasicMaterial({color:0xfff4c0,fog:false}));
var sunGlow=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({map:radialTex,color:0xfff0b0,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
sunM.add(sunGlow);sunGlow.position.z=-1;back.add(sunM);
var moon=new T.Mesh(new T.CircleGeometry(6,32),new T.MeshBasicMaterial({color:0xf1f4ff,fog:false,transparent:true}));
var moonGlow=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshBasicMaterial({map:radialTex,color:0x9fb0ff,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
moon.add(moonGlow);moonGlow.position.z=-1;moon.position.set(-90,95,-380);back.add(moon);
var starGeo=new T.BufferGeometry(),sp=[];
for(var i=0;i<420;i++){var a=rnd()*PI*2,e=.08+rnd()*.9,r=450;sp.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r-50);}
starGeo.setAttribute('position',new T.Float32BufferAttribute(sp,3));
var starMat=new T.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false});
back.add(new T.Points(starGeo,starMat));
// Облака
var cloudMat=new T.MeshLambertMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.55,fog:false,transparent:true,opacity:.95});
var clouds=[],cg=flat(new T.IcosahedronGeometry(1,0));
for(i=0;i<9;i++){var cl=new T.Group();for(var j=0;j<4;j++){var s=mesh(cg,cloudMat,j*4-6+rnd()*2,rnd()*2,rnd()*2,cl);var sc=4+rnd()*3;s.scale.set(sc,sc*.6,sc*.8);}
 bake(cl);cl.position.set(-260+i*65+rnd()*30,45+rnd()*45,-260-rnd()*80);cl.userData.v=.6+rnd()*1.2;back.add(cl);clouds.push(cl);}

/* --- Фон «Дала»: горы со снежными шапками и холмы --- */
var dalaBack=new T.Group();back.add(dalaBack);
var mtnMat=[new T.MeshLambertMaterial({color:0x8aa6c8,fog:false}),new T.MeshLambertMaterial({color:0x6f93b8,fog:false})];
var snowMat=new T.MeshLambertMaterial({color:0xffffff,fog:false});
var hillMat=new T.MeshLambertMaterial({color:0x78b56a,fog:false});
for(i=0;i<16;i++){var far=i%2===0,mh=far?50+rnd()*45:30+rnd()*25,mr=far?45+rnd()*25:30+rnd()*15;
 var seg=5+((rnd()*3)|0),m=new T.Mesh(flat(new T.ConeGeometry(mr,mh,seg)),mtnMat[far?0:1]);
 m.position.set(-330+i*44+rnd()*20,mh/2-14,far?-360-rnd()*40:-300-rnd()*30);m.rotation.y=rnd()*PI;dalaBack.add(m);
 if(far){var cap=new T.Mesh(flat(new T.ConeGeometry(mr*.36,mh*.36,seg)),snowMat);
  cap.position.set(0,mh/2-mh*.18+.3,0);cap.scale.setScalar(1.02);m.add(cap);}}
for(i=0;i<12;i++){var hl=new T.Mesh(flat(new T.SphereGeometry(1,7,4)),hillMat);var hr=40+rnd()*40;
 hl.scale.set(hr,12+rnd()*10,hr*.6);hl.position.set(-300+i*55,-12,-230-rnd()*30);dalaBack.add(hl);}
bake(dalaBack);

/* --- Фон «Түнгі қала»: небоскрёбы с окнами --- */
var cityBack=new T.Group();back.add(cityBack);
function windowsTex(seed,cols,rows,warm){return canvasTex(128,256,function(g,w,h){
 g.fillStyle='#000';g.fillRect(0,0,w,h);var cw=w/cols,rh=h/rows;
 for(var y=0;y<rows;y++)for(var x=0;x<cols;x++){var q=Math.sin(seed*91.7+x*12.9+y*78.2)*43758.5;q-=Math.floor(q);
  if(q>.42){g.fillStyle=q>.85?'#9fd8ff':(warm?'#ffd98a':'#ffe9b0');g.globalAlpha=.55+q*.45;g.fillRect(x*cw+cw*.2,y*rh+rh*.22,cw*.6,rh*.5);}}
 g.globalAlpha=1;});}
var WT=[windowsTex(1,6,16,true),windowsTex(2,5,20,false),windowsTex(3,8,14,true),windowsTex(4,4,18,false)];
W.WT=WT;
var skyCols=[0x1a2156,0x232b6b,0x15194a,0x2b2f74];
var towerM=skyCols.map(function(c,k){return new T.MeshLambertMaterial({color:c,emissive:0xffffff,emissiveMap:WT[k],emissiveIntensity:.9,fog:false});});
for(i=0;i<44;i++){var bw=10+rnd()*16,bh=20+rnd()*75,bd=10+rnd()*10;
 var b=new T.Mesh(G.box,towerM[i%4]);b.scale.set(bw,bh,bd);var bx=-330+i*15+rnd()*8;
 b.position.set(bx,bh/2-12,-290-rnd()*70);cityBack.add(b);}
bake(cityBack);

/* === 6. ДОРОГА: одна сетка на карту; узор повторяется через две плитки, поэтому она просто сдвигается по кругу === */
var gGrass=new T.PlaneGeometry(90,W.TILE,1,4);gGrass.rotateX(-PI/2);
var gRoad=new T.PlaneGeometry(7.2,W.TILE,1,4);gRoad.rotateX(-PI/2);
// две полосы, симметричные относительно дороги, одной сеткой
function pair(w,l,x,seg){var a=new T.PlaneGeometry(w,l,1,seg);a.rotateX(-PI/2);return twice(a,x);}
function twice(a,x){var q=new T.BufferGeometry(),P=[],N=[],U=[],I=[];
 [-x,x].forEach(function(dx,k){var p=a.attributes.position,m=a.attributes.normal,u=a.attributes.uv,n=p.count;
  for(var i=0;i<n;i++){P.push(p.getX(i)+dx,p.getY(i),p.getZ(i));N.push(m.getX(i),m.getY(i),m.getZ(i));U.push(u.getX(i),u.getY(i));}
  for(i=0;i<a.index.count;i++)I.push(a.index.getX(i)+k*n);});
 q.setAttribute('position',new T.Float32BufferAttribute(P,3));q.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 q.setAttribute('uv',new T.Float32BufferAttribute(U,2));q.setIndex(I);return q;}
var gStreet=pair(3.75,W.TILE,9.4,4),gStreetDash=pair(.1,3,9.4,1),gStreetWalk=pair(3,W.TILE,12.8,4),
 gCurb=twice(new T.BoxGeometry(.32,.16,W.TILE),3.76),gDash=pair(.12,3.2,W.LANE/2,1),gWalk2=pair(3,W.TILE,5.45,4);
function roadMesh(city){
 var p=city?CITY:DALA,l=[];function col(c){return new T.Color(c);}
 for(var i=0;i<W.NT+2;i++){var odd=i&1,z=(1-i)*W.TILE,walk=col(WINTER?(odd?'#8d92ba':'#8489b2'):odd?'#6c698f':'#645f86');
  l.push(tinted(gGrass,odd?p.gA:p.gB,0,0,z),tinted(gRoad,odd?p.rA:p.rB,0,.02,z),tinted(gCurb,odd?p.ed:col('#c8443a'),0,.08,z),tinted(gDash,col('#ffffff'),0,.05,z-2));
  // тротуары и боковая улица с разметкой — только в «Түнгі қала»
  if(city)l.push(tinted(gWalk2,walk,0,.03,z),tinted(gStreet,col('#3a3d5c'),0,.025,z),tinted(gStreetDash,col('#ffffff'),0,.045,z-2),tinted(gStreetWalk,walk,0,.03,z));}
 var m=mesh(join(l,['position','normal','color']),roadM,0,0,0,scene);m.frustumCulled=false;return m;
}
var roadM=curved(new T.MeshLambertMaterial({vertexColors:true})),roads=[roadMesh(false),roadMesh(true)],roadZ=0;
/* === 7. ДЕКОР ВДОЛЬ ДОРОГИ (пулы по видам) === */
var trunkM=mat('#7a5232'),leafD=mat('#3f8f44'),leafL=mat('#62b356');
var gIco=flat(new T.IcosahedronGeometry(1,0)),gCyl=new T.CylinderGeometry(1,1,1,8),gCone=flat(new T.ConeGeometry(1,1,8));
W.gIco=gIco;W.gCyl=gCyl;W.gCone=gCone;
function scaled(g,m,sx,sy,sz,x,y,z,p){var o=mesh(g,m,x,y,z,p);o.scale.set(sx,sy,sz);return o;}
W.scaled=scaled;
var bollM=basic('#ffe7a3'),bulbM=basic('#fff2b8'),haloM=basic('#ffd27a',{op:.35,add:true});
// мягкое свечение: плоскость с радиальной текстурой (r — радиус) и пятно света на земле
var glowM=basic('#ffc870',{map:radialTex,op:.75,add:true,side:T.DoubleSide}),poolM=basic('#ffb860',{map:radialTex,op:.34,add:true}),gPlane=new T.PlaneGeometry(1,1);
function glow(r,x,y,z,p){var o=mesh(gPlane,glowM,x,y,z,p);o.scale.set(r*2,r*2,1);return o;}
function pool(r,x,z,p){var o=mesh(gPlane,poolM,x,.07,z,p);o.scale.set(r*2,r*2,1);o.rotation.x=-PI/2;return o;}
var PROTO={
 tree:function(){var g=new T.Group();scaled(gCyl,trunkM,.18,1.6,.18,0,.8,0,g);
  scaled(gIco,leafD,1.2,1.1,1.2,0,2.2,0,g);scaled(gIco,leafL,.8,.8,.8,.5,2.8,.2,g);scaled(gIco,leafD,.75,.7,.75,-.55,1.9,.1,g);return g;},
 yurt:function(){var g=new T.Group();
  scaled(new T.CylinderGeometry(1,1,1,12),mat('#f6f0e2'),2,1.3,2,0,.65,0,g);
  scaled(flat(new T.ConeGeometry(1,1,12)),mat('#efe6d2'),2.15,1.1,2.15,0,1.85,0,g);
  scaled(new T.CylinderGeometry(1,1,1,12),mat('#c8443a'),2.03,.22,2.03,0,1.12,0,g);
  scaled(new T.CylinderGeometry(1,1,1,12),mat('#e0b04a'),2.04,.08,2.04,0,.95,0,g);
  box(.6,.95,.1,mat('#b36a2a'),0,.48,1.98,g);
  scaled(gCyl,mat('#8a5a34'),.35,.08,.35,0,2.42,0,g);return g;},
 bush:function(){var g=new T.Group();scaled(gIco,leafD,.6,.45,.6,0,.35,0,g);scaled(gIco,leafL,.45,.4,.45,.4,.3,.1,g);
  scaled(gIco,mat('#ff8fb1'),.08,.08,.08,.2,.7,.3,g);scaled(gIco,mat('#ffe066'),.08,.08,.08,-.2,.65,.35,g);return g;},
 lamp:function(){var g=new T.Group(),pm=mat('#3d4256');scaled(gCyl,pm,.07,3.6,.07,0,1.8,0,g);box(.9,.08,.08,pm,-.42,3.6,0,g);
  var b=scaled(new T.SphereGeometry(1,8,6),bulbM,.16,.12,.16,-.82,3.5,0,g);var h=scaled(new T.SphereGeometry(1,8,6),haloM,.8,.8,.8,-.82,3.5,0,g);
  g.userData.halo=h;g.userData.flip=true;return g;},
 horse:function(){var g=new T.Group(),c=rnd()<.5?'#8a5a34':'#e8e0d0',hm=mat(c),dm=mat('#3a2a20');
  box(1.5,.6,.55,hm,0,1.05,0,g);var n=box(.35,.7,.35,hm,.75,1.45,0,g);n.rotation.z=-.6;box(.6,.28,.3,hm,1.05,1.2,0,g);
  [[-.55,.2],[-.55,-.2],[.55,.2],[.55,-.2]].forEach(function(q){box(.15,.8,.15,hm,q[0],.4,q[1],g);});
  box(.3,.5,.12,dm,.6,1.6,0,g).rotation.z=-.6;box(.08,.6,.1,dm,-.8,.95,0,g);g.scale.setScalar(.9);g.userData.flip=true;return g;},
 flowers:function(){var g=new T.Group(),cs=['#ff6b8a','#ffd84d','#ffffff','#b57bff'];
  for(var k=0;k<6;k++){scaled(gIco,mat(cs[k%4]),.1,.1,.1,(rnd()-.5)*1.4,.15,(rnd()-.5)*1.4,g);}return g;},
 cypress:function(){var g=new T.Group();scaled(gCyl,mat('#3a2a20'),.1,.5,.1,0,.25,0,g);
  scaled(flat(new T.SphereGeometry(1,7,5)),mat('#1d4434'),.55,1.5,.55,0,1.8,0,g);return g;},
 bollard:function(){var g=new T.Group();scaled(gCyl,mat('#2b2e3d'),.12,.8,.12,0,.4,0,g);
  scaled(gCyl,bollM,.1,.25,.1,0,.65,0,g);glow(.6,0,.65,.12,g);g.userData.yaw=0;return g;},
 building:function(){var g=new T.Group(),h=10+rnd()*22,w=6+rnd()*5,d=6+rnd()*6;
  var m=curved(new T.MeshLambertMaterial({color:skyCols[(rnd()*4)|0],emissive:0xffffff,emissiveMap:WT[(rnd()*4)|0],emissiveIntensity:.85}));
  box(w,h,d,m,0,h/2,0,g);box(w+.4,.4,d+.4,mat(WINTER?'#c3cdea':'#3a3f70'),0,h,0,g);
  if(rnd()<.4){box(.15,3,.15,mat('#888'),0,h+1.5,0,g);scaled(new T.SphereGeometry(1,6,4),basic('#ff4040'),.15,.15,.15,0,h+3,0,g);}
  return g;}
};

/* --- Готовые модели (js/models/scenery.js): одна модель или группа — одна сетка --- */
var SC=Z.SCENERY,geoms={},propM=propMat(),litM=curved(new T.MeshBasicMaterial({vertexColors:true}));
// Цвет больше 2 — светящееся окно или фара: такие грани рисуются без освещения той же сеткой
function propMat(){
 var m=curved(new T.MeshLambertMaterial({vertexColors:true})),bend=m.onBeforeCompile;
 m.onBeforeCompile=function(sh){bend(sh);
  // снег ложится на грани, которые смотрят вверх
  sh.vertexShader='varying float vSn;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSn='+(WINTER?'smoothstep(.3,.65,normal.y)*.94':'0.0')+';');
  sh.fragmentShader='varying float vSn;\n'+sh.fragmentShader
  .replace('#include <color_fragment>','float dryK=step(3.5,vColor.r),litK=step(1.5,vColor.r)-dryK;diffuseColor.rgb*=mix(vColor-2.0*litK-4.0*dryK,vec3(.84,.89,.96),vSn*(1.0-litK)*(1.0-dryK));')
  .replace('#include <envmap_fragment>','outgoingLight=mix(outgoingLight,diffuseColor.rgb,litK);\n#include <envmap_fragment>');};
 m.customProgramCacheKey=function(){return 'prop';};return m;
}
function b64(s){var r=atob(s),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a.buffer;}
var palC=SC?SC.pal.map(function(c){var k=new T.Color(c.slice(0,7));k.lit=c.length>7;return k;}):[];
// Геометрия модели: {body, lit}; lit — светящиеся окна
// Иней: зелёные грани растений становятся бело-голубыми, хвоя — лишь слегка
var FROST={birch1:.8,birch2:.8,tree1:.8,tree2:.8,willow:.8,shrub:.7,berries:.6,grass:.75,rock1:.8,rock2:.8,pine1:.3,pine2:.3};
function frost(n,c){var k=WINTER&&FROST[n];if(k&&c.g>c.r&&c.g>c.b){var l=.6+.45*c.g;c=c.clone().lerp(new T.Color(l*.86,l*.95,l*1.04),k);}return c;}
function geom(n){
 if(geoms[n])return geoms[n];
 if(Z.KAZAKH&&Z.KAZAKH[n])return geoms[n]=baked(Z.KAZAKH[n]);
 var m=SC.m[n],p=new Int16Array(b64(m.p)),c=new Uint16Array(b64(m.c)),o=[{p:[],c:[]},{p:[],c:[]}];
 for(var f=0;f<c.length;f++){var k=palC[c[f]],t=o[k.lit?1:0];k=frost(n,k);
  for(var v=0;v<9;v++)t.p.push(p[f*9+v]*m.q);for(v=0;v<3;v++)t.c.push(k.r,k.g,k.b);}
 function g(t){if(!t.p.length)return null;var q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(t.p,3));
  q.setAttribute('color',new T.Float32BufferAttribute(t.c,3));q.computeVertexNormals();return q;}
 return geoms[n]={body:g(o[0]),lit:g(o[1])};
}
// Модель из Blender: свой цвет у каждой вершины, мягкие тени уже внутри цвета
function baked(m){
 var p=new Int16Array(b64(m.p)),c=new Uint8Array(b64(m.c)),P=new Float32Array(p.length),C=new Float32Array(c.length),q=new T.BufferGeometry();
 for(var i=0;i<p.length;i++){P[i]=p[i]*m.q;C[i]=c[i]/255;}
 q.setAttribute('position',new T.BufferAttribute(P,3));q.setAttribute('color',new T.BufferAttribute(C,3));q.computeVertexNormals();
 return {body:q,lit:null};
}
var PNC=['position','normal','color'];
function lit2(g){return shift(g,2);}
function shift(g,d){var q=g.clone(),a=q.attributes.color.array;for(var i=0;i<a.length;i++)a[i]+=d;return q;}
var DRY={dastarkhan:1,kazan:1};                       // цвет больше 4 — снег не ложится: накрытый стол и казан на огне
// Модель вместе со светящимися частями; extra — что ещё приклеить
function whole(n,extra){var k='whole_'+n;if(geoms[k])return geoms[k];var m=geom(n),l=[m.body];if(m.lit)l.push(lit2(m.lit));if(extra)l.push(extra);
 return geoms[k]=l.length>1?join(l,PNC):m.body;}
/* Упрощённая модель для дальнего плана: близкие вершины сливаются, пустые грани выбрасываются */
var LOD_Z=-55;
function simple(n){
 var k='simple_'+n;if(geoms[k])return geoms[k];
 var g=geom(n).body,p=g.attributes.position.array,c=g.attributes.color.array,cnt=p.length/9,best=g;
 g.computeBoundingBox();var sz=g.boundingBox.getSize(new T.Vector3()),cell=Math.max(sz.x,sz.y,sz.z)*.03;
 for(var step=0;step<12;step++,cell*=1.25){
  var ids={},sum=[],id=[],i,j,seen={},P=[],C=[];
  for(i=0;i<p.length;i+=3){var key=Math.round(p[i]/cell)+','+Math.round(p[i+1]/cell)+','+Math.round(p[i+2]/cell);j=ids[key];
   if(j===undefined){j=ids[key]=sum.length;sum.push([0,0,0,0]);}var q=sum[j];q[0]+=p[i];q[1]+=p[i+1];q[2]+=p[i+2];q[3]++;id.push(j);}
  for(i=0;i<id.length;i+=3){var a=id[i],b=id[i+1],d=id[i+2];if(a===b||b===d||a===d)continue;
   var lo=Math.min(a,b,d),h=a===lo?a+'_'+b+'_'+d:b===lo?b+'_'+d+'_'+a:d+'_'+a+'_'+b;if(seen[h])continue;seen[h]=1;
   for(j=0;j<3;j++){var v=sum[id[i+j]];P.push(v[0]/v[3],v[1]/v[3],v[2]/v[3]);C.push(c[(i+j)*3],c[(i+j)*3+1],c[(i+j)*3+2]);}}
  if(P.length/9>cnt*.35)continue;
  best=new T.BufferGeometry();best.setAttribute('position',new T.Float32BufferAttribute(P,3));best.setAttribute('color',new T.Float32BufferAttribute(C,3));best.computeVertexNormals();break;
 }
 return geoms[k]=best;
}
function lodMesh(hi,lo,g){var a=mesh(hi,propM,0,0,0,g);a.frustumCulled=false;if(lo)g.userData.lod={m:a,hi:hi,lo:lo};return g;}
function setLod(o){var l=o.userData.lod;if(l)l.m.geometry=o.position.z<LOD_Z?l.lo:l.hi;}
// far — у модели есть упрощённый вид для дальнего плана
function prop(n,far){return lodMesh(whole(n),far?simple(n):null,new T.Group());}
// Несколько моделей одной сеткой; список: [имя, x, z, поворот, масштаб]. Готовая сетка хранится под именем key
function cluster(key,list){
 var k='cluster_'+key;
 if(!geoms[k]){var m4=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  geoms[k]=[function(n){return geom(n).body;},simple].map(function(f){return join(list().map(function(e){var s=e[4]||1;
   return shift(f(e[0]),DRY[e[0]]?4:0).applyMatrix4(m4.compose(new T.Vector3(e[1],0,e[2]),q.setFromAxisAngle(up,e[3]||0),new T.Vector3(s,s,s)));}),PNC);});}
 return lodMesh(geoms[k][0],geoms[k][1],new T.Group());
}
// Случайные россыпи: три готовых варианта по очереди, чтобы не собирать сетку на бегу
var turn={};
function vary(key,make){var i=turn[key]=((turn[key]||0)+1)%3,k=key+i,l=null;return cluster(k,function(){return l||(l=make());});}
function pick(a){return a[(rnd()*a.length)|0];}
function around(n,r,f){var l=[];for(var i=0;i<n;i++){var a=i/n*PI*2+rnd()*.6,d=r*(.55+rnd()*.45);l.push([f(i),Math.cos(a)*d,Math.sin(a)*d,rnd()*PI*2,.85+rnd()*.3]);}return l;}

/* --- Живые животные: ноги, шея и хвост гнутся в шейдере, походка и поведение — в moveHerds ---
   hip — высота, ниже которой ноги; neck — [z,y] точки сгиба шеи; from — где по z начинается голова;
   tail — где начинается хвост; step — длина шага, v — скорость, gap — расстояние до соседа */
var BEASTS={
 horse:{hip:.95,neck:[.5,1.35],from:[.4,.85,1.05],tail:-1.1,step:1.7,v:1.05,gap:2.3,bend:1.3,tint:[[1,1,1],[1.7,1.45,1.1],[.55,.5,.5],[2,2.75,2.95]]},
 cow:{hip:.75,neck:[.6,1.4],from:[.5,.95,.95],tail:-1.42,step:1.4,v:.7,gap:2.6,bend:1.15,tint:[[1,1,1],[1,.8,.62]]},
 sheep:{hip:.42,neck:[.35,.88],from:[.32,.52,.6],tail:-9,step:.75,v:.6,gap:1.15,bend:1.05,tint:[[1,1,1],[.93,.87,.78]]},
 dog:{hip:.3,neck:[.2,.55],from:[.2,.42,.5],tail:-9,step:1.0,v:2.3,gap:.8,bend:.5,turn:1,tint:[[1,1,1],[.95,.72,.45]]}
};
function smooth(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);}
function beastGeom(n){
 var k='beast_'+n;if(geoms[k])return geoms[k];
 var B=BEASTS[n],g=geom(n).body.clone();if(B.turn)g.rotateY(-PI/2);      // собака в файле смотрит вдоль x
 var q=g.attributes.position,a=[];
 for(var i=0;i<q.count;i++){var x=q.getX(i),y=q.getY(i),z=q.getZ(i);
  a.push(Math.max(0,B.hip-y),x*(z>-.2*B.hip?1:-1)>0?0:PI,smooth(B.from[0],B.from[1],z)*smooth(B.from[2]-.2,B.from[2]+.15,y),z<B.tail&&y>.62?Math.max(0,1.5-y):0);}
 g.setAttribute('aAnim',new T.Float32BufferAttribute(a,4));return geoms[k]=g;
}
function beastMat(B){
 var m=curved(new T.MeshLambertMaterial({vertexColors:true})),bend=m.onBeforeCompile,u={uA:{value:new T.Vector4()},uN:{value:new T.Vector2(B.neck[0],B.neck[1])}};
 m.onBeforeCompile=function(sh){bend(sh);sh.uniforms.uA=u.uA;sh.uniforms.uN=u.uN;
  // uA: фаза шага, размах, наклон шеи, время
  sh.vertexShader='attribute vec4 aAnim;uniform vec4 uA;uniform vec2 uN;\n'+sh.vertexShader.replace('#include <begin_vertex>',
   'vec3 transformed=position;float lp=uA.x+aAnim.y;transformed.z+=sin(lp)*aAnim.x*.5*uA.y;transformed.y+=max(0.0,cos(lp))*aAnim.x*.2*uA.y;\n'+
   'float na=aAnim.z*uA.z;vec2 nq=(transformed.zy-uN)*(1.0+aAnim.z*max(0.0,uA.z)*.2);float nc=cos(na),ns=sin(na);\n'+
   'vec2 nr=uN+vec2(nq.x*nc+nq.y*ns,nq.y*nc-nq.x*ns);transformed.zy=mix(transformed.zy,nr,step(.001,aAnim.z));\n'+
   'transformed.x+=sin(uA.w*2.6)*aAnim.w*.3;');};
 m.customProgramCacheKey=function(){return 'beast';};
 var c=pick(B.tint);m.color.setRGB(c[0],c[1],c[2]);m.userData.a=u.uA.value;return m;
}
// Зверь гуляет в круге (cx, cz, r) внутри своей группы; ring — бегает по кругу; calm — чаще пасётся
function beast(n,cx,cz,r,g,o){
 o=o||{};var B=BEASTS[n],m=beastMat(B),b=mesh(beastGeom(n),m,cx+(rnd()-.5)*r*1.6,0,cz+(rnd()-.5)*r*1.6,g);b.frustumCulled=false;
 b.rotation.y=rnd()*PI*2;b.scale.setScalar(.88+rnd()*.22);
 var s={o:b,B:B,a:m.userData.a,cx:cx,cz:cz,r:r,ring:o.ring,calm:o.calm||1,walk:false,t:rnd()*5,tx:cx,tz:cz,amt:0,gr:rnd()<.6?1:0,want:0,ph:rnd()*6,tm:rnd()*9,sp:0};
 s.want=s.gr;(g.userData.herd||(g.userData.herd=[])).push(s);return s;
}
function stepBeast(s,dt,herd){
 var o=s.o.position,B=s.B,k,d;s.tm+=dt;s.t-=dt;
 if(s.ring){var a=Math.atan2(o.z-s.cz,o.x-s.cx)+.5;s.walk=true;s.tx=s.cx+Math.cos(a)*s.r;s.tz=s.cz+Math.sin(a)*s.r;}
 else if(s.t<=0){s.walk=!s.walk;
  if(s.walk){var q=rnd()*PI*2;d=s.r*Math.sqrt(rnd());s.tx=s.cx+Math.cos(q)*d;s.tz=s.cz+Math.sin(q)*d;s.t=7;s.want=0;}
  else{s.t=(2.5+rnd()*5)*s.calm;s.want=rnd()<.75?1:-.12;}}
 var dx=s.tx-o.x,dz=s.tz-o.z,dist=Math.sqrt(dx*dx+dz*dz),v=0;
 if(s.walk&&!s.ring&&dist<.35){s.t=0;}
 else if(s.walk){var da=Math.atan2(dx,dz)-s.o.rotation.y;da-=PI*2*Math.round(da/(PI*2));
  s.o.rotation.y+=Math.max(-1.8*dt,Math.min(1.8*dt,da))*(s.ring?2:1);v=B.v*Math.max(.15,Math.cos(da));}
 s.sp+=(v-s.sp)*Math.min(1,dt*4);
 o.x+=Math.sin(s.o.rotation.y)*s.sp*dt;o.z+=Math.cos(s.o.rotation.y)*s.sp*dt;
 for(k=0;k<herd.length;k++){var h=herd[k];if(h===s)continue;                                  // не проходят друг сквозь друга
  dx=o.x-h.o.position.x;dz=o.z-h.o.position.z;d=Math.sqrt(dx*dx+dz*dz)||.01;var gap=(B.gap+h.B.gap)/2;
  if(d<gap){var f=Math.min(gap-d,.9*dt)/d;o.x+=dx*f;o.z+=dz*f;}}
 s.amt+=(Math.min(1,s.sp/B.v*1.2)-s.amt)*Math.min(1,dt*6);s.ph+=s.sp/B.step*PI*2*dt;s.gr+=(s.want-s.gr)*Math.min(1,dt*2.2);
 o.y=Math.abs(Math.sin(s.ph))*.03*s.amt;
 s.a.set(s.ph,s.amt,(s.gr+(s.gr>.5?Math.sin(s.tm*5)*.05:Math.sin(s.tm*.9)*.04))*B.bend,s.tm);
}
W.stepHerd=function(g,dt){var h=g.userData.herd;for(var j=0;j<h.length;j++)stepBeast(h[j],dt,h);};
var animT=0;
function moveHerds(dt){animT+=dt;for(var i=0;i<decLive.length;i++){var u=decLive[i].userData;if(u.herd)W.stepHerd(decLive[i],dt);if(u.anim)u.anim(animT);}}
var ROWS=[[],[]];
if(SC){
 // аул сделан в Blender (tools/blender/kazakh.py)
 function fire(x,z,g){var f=mesh(geom('flame').body,litM,x,0,z,g),ph=rnd()*9;f.frustumCulled=false;     // пламя дрожит
  g.userData.anim=function(t){t+=ph;f.scale.set(1+Math.sin(t*9)*.08,1+Math.sin(t*13)*.14+Math.sin(t*7.3)*.12,1+Math.cos(t*11)*.08);f.rotation.y=Math.sin(t*2)*.4;};return g;}
 PROTO.yurt=function(){var g=cluster('yurt',function(){return [['yurt',0,0],['kazan',-3,2.6],['dastarkhan',2.9,3.7,-.35],['cart',3.8,.3,.5]];});fire(-3,2.6,g);
  if(rnd()<.75)beast('dog',-.4,4.6,.7,g);if(rnd()<.75)beast('horse',-4.6,.6,.7,g,{calm:2});
  g.userData.yaw=1;return g;};
 PROTO.birch=function(){return prop(pick(['birch1','birch2']),true);};
 PROTO.tree=function(){return prop(pick(['tree1','tree2']),true);};
 PROTO.pine=function(){return prop(pick(['pine1','pine2']),true);};
 PROTO.willow=function(){return prop('willow',true);};
 PROTO.bush=function(){return prop(pick(['shrub','berries','shrub']),true);};
 PROTO.rocks=function(){return vary('rocks',function(){return [['rock1',0,0,rnd()*6,1.1],['rock2',1.1,.5,rnd()*6],['grass',-.8,.5,0,1.2],['grass',.5,.9,1,1.2]];});};
 PROTO.flowers=function(){return vary('flowers',function(){return around(9,1.6,function(i){return i%4===3?'grass':'tulip'+(1+i%3);});});};
 PROTO.wheat=function(){return vary('wheat',function(){return around(11,1.7,function(){return 'wheat';});});};
 // сугроб: несколько пологих холмиков
 PROTO.drift=function(){var g=new T.Group(),m=mat('#d9e4f0'),q=new T.SphereGeometry(1,12,8);for(var i=0;i<3;i++){var r=.7+rnd()*.8;scaled(q,m,r*1.3,r*.42,r,(i-1)*1.1,0,(rnd()-.5)*.9,g);}return bake(g,roadM);};
 PROTO.log=function(){return cluster('log',function(){return [['log',0,0,.3],['stump',1.5,.7,0],['grass',.7,-.4,1,1.2]];});};
 function herd(n,k,r){var g=new T.Group();for(var i=0;i<k;i++)beast(n,0,0,r,g);
  for(var q=0;q<60;q++)g.userData.herd.forEach(function(s){stepBeast(s,.1,g.userData.herd);});return g;}      // успели разойтись до появления
 PROTO.horses=function(){return herd('horse',2+((rnd()*2)|0),3.2);};
 PROTO.sheep=function(){var g=herd('sheep',5,2.3);beast('dog',0,0,3.5,g,{ring:true});return g;};
 PROTO.cows=function(){return herd('cow',2,2.8);};
 PROTO.camp=function(){return fire(1.9,1.5,cluster('camp',function(){return [['tent',0,0,.4],['kazan',1.9,1.5],['cart',-1.9,.9,-.6]];}));};
 PROTO.altybakan=function(){var g=prop('altybakan'),s=mesh(geom('swing').body,propM,0,3.3,0,g),ph=rnd()*9;s.frustumCulled=false;
  g.userData.anim=function(t){s.rotation.x=Math.sin(t*1.7+ph)*.42;};g.userData.yaw=1;return g;};
 PROTO.fence=function(){var g=new T.Group(),w=mat('#a9713f'),w2=mat('#8a5a34');for(var i=0;i<4;i++)box(.16,1.05,.16,w2,0,.52,-4.5+i*3,g);
  box(.08,.13,9.4,w,.08,.86,0,g);box(.08,.13,9.4,w,.08,.48,0,g);bake(g,propM);g.userData.yaw=0;return g;};
 // Түнгі қала
 var HOUSES=['houseA','houseB','houseC','houseD','houseE','houseF','houseG','houseH'];
 HOUSES.forEach(function(n){PROTO[n]=function(){var g=prop(n);g.userData.yaw=1;g.userData.fix=1;return g;};});
 // фары и стоп-сигналы — одна сетка с цветом по вершинам
 var carLights=(function(){var P=[],C=[];[[-.58,.72,2.13,'#fff3cf'],[.58,.72,2.13,'#fff3cf'],[-.58,.78,-2.13,'#ff3b30'],[.58,.78,-2.13,'#ff3b30']].forEach(function(l){
   var q=new T.BoxGeometry(.36,.15,.08).toNonIndexed(),a=q.attributes.position,c=new T.Color(l[3]);for(var i=0;i<a.count;i++){P.push(a.getX(i)+l[0],a.getY(i)+l[1],a.getZ(i)+l[2]);C.push(c.r,c.g,c.b);}});
  var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();return g;})();
 carLights=lit2(carLights);
 PROTO.car=function(){var g=lodMesh(whole('car'+((rnd()*5)|0),carLights),null,new T.Group());pool(2.2,0,4,g).scale.y=6;return g;};
 // Фонари стоят через 15 м: весь ряд — одна сетка столбов и одна сетка света, едет по кругу
 var lampRow=new T.Group();scene.add(lampRow);
 (function(){
  var body=whole('streetlight'),glows=[],posts=[],gc=new T.Color('#ffc870'),pc=new T.Color('#ffb860'),gl=new T.PlaneGeometry(2.3,2.3),pg=new T.PlaneGeometry(6,6);pg.rotateX(-PI/2);
  body.computeBoundingBox();var b=body.boundingBox,x=Math.abs(b.max.x>-b.min.x+.01?b.max.x-.3:b.min.x+.3);
  for(var i=0;i<12;i++)[-4.5,4.5].forEach(function(sx){var z=15-i*15;posts.push(body.clone().translate(sx,0,z));
   glows.push(tinted(gl,gc,sx-x,4.25,z+.15,.75),tinted(gl,gc,sx+x,4.25,z+.15,.75),tinted(pg,pc,sx,.07,z,.34));});
  var gm=basic('#ffffff',{map:radialTex,op:1,add:true,side:T.DoubleSide});gm.vertexColors=true;
  mesh(join(posts,PNC),propM,0,0,0,lampRow).frustumCulled=false;mesh(join(glows,['position','normal','uv','color']),gm,0,0,0,lampRow).frustumCulled=false;
 })();
 PROTO.traffic=function(){var g=prop('traffic');g.userData.yaw=1;g.userData.fix=1;return g;};
 PROTO.bench=function(){var g=prop('bench');g.userData.yaw=1;g.userData.fix=1;return g;};
 PROTO.hydrant=function(){var g=prop('hydrant');g.userData.yaw=1;g.userData.fix=1;return g;};
 PROTO.dumpster=function(){var g=prop('dumpster');g.userData.yaw=1;g.userData.fix=1;return g;};
 // Ряды: k — виды, x — расстояние от оси, gap — шаг вдоль дороги; w — шаг по ширине дома
 ROWS=[
  [{k:['birch','tree','birch','pine','willow'],x:[19,34],gap:[5,10]}],
  [{k:HOUSES,x:[19.5,19.5],w:true},{k:['building'],x:[34,44],gap:[13,20]}]
 ];
}
var DECOR=SC?[
 [{k:'birch',x:[8,14],w:2.4},{k:'tree',x:[8,14],w:1.6},{k:'pine',x:[10,16],w:1},{k:'willow',x:[10,15],w:.6},{k:'yurt',x:[12,17],w:1.1},{k:'bush',x:[5.4,8],w:2},
  {k:'flowers',x:[5.6,9],w:2.6},{k:'rocks',x:[5.6,10],w:1.2},{k:'horses',x:[10,15],w:1.2},{k:'sheep',x:[10,14],w:1.1},{k:'cows',x:[10,15],w:.6},
  {k:'wheat',x:[7,12],w:.8},{k:'log',x:[6.5,10],w:.7},{k:'camp',x:[10,14],w:.4},{k:'altybakan',x:[9,13],w:.7},{k:'fence',x:[5.6,5.6],w:.9}],
 [{k:'bollard',x:[7.1,7.1],w:2},{k:'pine',x:[12.8,13.4],w:2},{k:'bush',x:[12.2,13.6],w:1.6},{k:'bench',x:[6.4,6.4],w:1.6},{k:'hydrant',x:[4.6,4.6],w:.7},
  {k:'traffic',x:[7,7],w:.8},{k:'dumpster',x:[13,13.4],w:.5}]
]:[
 [{k:'tree',x:[6,12],w:4},{k:'yurt',x:[11,18],w:1.2},{k:'bush',x:[4.6,7],w:3},{k:'lamp',x:[4.6,4.6],w:1.5},{k:'horse',x:[8,15],w:.8},{k:'flowers',x:[5,10],w:2}],
 [{k:'lamp',x:[4.4,4.4],w:2},{k:'bollard',x:[7.2,7.2],w:2},{k:'cypress',x:[8.2,9.5],w:2.5},{k:'building',x:[15,24],w:2.2},{k:'bush',x:[7.5,9],w:1}]
];
if(WINTER&&SC){        // цветы и пшеница зимой не растут — вместо них сугробы
 DECOR[0]=DECOR[0].filter(function(d){return d.k!=='flowers'&&d.k!=='wheat';}).concat({k:'drift',x:[6.4,13],w:3.2});
 DECOR[1].push({k:'drift',x:[12.6,13.6],w:1.2});
}
var decPool={},decLive=[];
function getDec(k){var p=decPool[k]||(decPool[k]=[]);for(var i=0;i<p.length;i++)if(!p[i].userData.used)return p[i];
 var o=PROTO[k]();o.userData.kind=k;scene.add(o);p.push(o);return o;}
function pickDec(){var list=DECOR[W.map],sum=0,i;for(i=0;i<list.length;i++)sum+=list[i].w;
 var r=rnd()*sum;for(i=0;i<list.length;i++){r-=list[i].w;if(r<=0)return list[i];}return list[0];}
var decAcc=0;
// Сколько места занимает предмет: чтобы дерево не выросло посреди ковра
var ROOM={yurt:6,altybakan:3.2,horses:4,sheep:3.5,cows:3.8,camp:3.2};
function busy(k,x,z){for(var i=0;i<decLive.length;i++){var o=decLive[i],p=o.position,r=(ROOM[k]||1.2)+(ROOM[o.userData.kind]||1.2);
 if(o.userData.kind!=='fence'&&(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z)<r*r)return true;}return false;}
function placeDec(z,row,sd){
 var d,side,x,n=0;
 do{d=row?{k:pick(row.k),x:row.x}:pickDec();side=sd||(rnd()<.5?-1:1);x=side*(d.x[0]+rnd()*(d.x[1]-d.x[0]));}while(!row&&W.map===0&&d.k!=='fence'&&busy(d.k,x,z)&&++n<8);
 if(n>=8)return null;
 var o=getDec(d.k);o.visible=o.userData.used=true;o.position.set(x,0,z);
 var yaw=o.userData.yaw;                 // 0 — вдоль дороги, 1 — лицом к дороге, 2 — выносом к дороге
 o.rotation.y=yaw===0?0:yaw===1?-side*PI/2:yaw===2?(side<0?PI:0):o.userData.flip?(side<0?0:PI):rnd()*PI*2;
 if(d.k==='building')o.rotation.y=0;
 var s=o.userData.fix||d.k==='building'||d.k==='lamp'||d.k==='bollard'||d.k==='fence'?1:.85+rnd()*.35;o.scale.setScalar(d.k==='horse'?.9*s:s);
 setLod(o);decLive.push(o);return d.k;
}
// Ряды с каждой стороны: q[side] — сколько метров осталось до следующего предмета
function rowStep(row,k){if(row.w){var a=SC.m[k];if(!a.w){var g=geom(k).body;g.computeBoundingBox();a.w=g.boundingBox.max.x-g.boundingBox.min.x;}return a.w;}
 return (row.gap[0]+rnd()*(row.gap[1]-row.gap[0]))*Math.max(1,W.decGap/6);}
function runRows(scroll){ROWS[W.map].forEach(function(r){[-1,1].forEach(function(s){
 r[s]-=scroll;while(r[s]<=0){
  if(!r.w){placeDec(-W.FAR-r[s],r,s);r[s]+=rowStep(r);continue;}
  var h=nextHouse(r,s),w=rowStep(r,h);placeDec(-W.FAR-r[s]-w/2,{k:[h],x:r.x},s);r[s]+=w+.6;}});});}
function nextHouse(r,s){var k;do{k=pick(r.k);}while(k===r['last'+s]);r['last'+s]=k;return k;}
// Машины на боковых улицах ездят по кругу: справа — от нас, слева — навстречу
var cars=[];
function placeCars(){cars.forEach(function(c){c.visible=false;});if(!SC||W.map!==1)return;
 for(var i=0;i<12;i++){var c=cars[i]||(cars[i]=PROTO.car()),s=i%2?1:-1;if(!c.parent)scene.add(c);
  c.visible=true;c.userData.v=s>0?-5.5:7;c.rotation.y=s>0?PI:0;c.position.set(s*9.4,.03,14-(i>>1)*28-rnd()*12);}}
function moveCars(dt,scroll){if(W.map!==1)return;for(var i=0;i<cars.length;i++){var c=cars[i].position,L=W.FAR+18;
 c.z+=scroll+cars[i].userData.v*dt;if(c.z>18)c.z-=L;else if(c.z<18-L)c.z+=L;}}
// Беркуты кружат над степью
var eagles=[];
function eagle(){var g=new T.Group(),br=mat('#5a3820'),lt=mat('#8a5a30'),dk=mat('#2f1d12'),wings=[];
 scaled(gIco,br,.26,.24,.8,0,0,0,g);scaled(gIco,mat('#c9a066'),.19,.18,.24,0,.06,.82,g);
 var bk=scaled(gCone,mat('#ffc02e'),.07,.2,.07,0,.02,1.1,g);bk.rotation.x=PI/2;box(.5,.05,.6,dk,0,0,-.95,g);
 [-1,1].forEach(function(s){var a=new T.Group(),c=new T.Group();a.position.set(s*.18,.08,.1);g.add(a);box(1.1,.07,.72,br,s*.55,0,0,a);box(1.05,.05,.26,lt,s*.55,.02,.26,a);
  c.position.x=s*1.1;a.add(c);box(1.0,.05,.56,br,s*.48,0,-.04,c);for(var i=0;i<4;i++)box(.5,.04,.1,dk,s*1.12,0,.17-i*.15,c).rotation.y=s*(i*.12-.1);wings.push([a,c,s]);});
 g.userData.wings=wings;
 wings.forEach(function(w){w[0].remove(w[1]);g.remove(w[0]);bake(w[1],roadM);bake(w[0],roadM);});bake(g,roadM);       // пять подвижных частей — пять сеток
 wings.forEach(function(w){w[0].add(w[1]);g.add(w[0]);});return g;}
if(SC)for(i=0;i<2;i++){var eg=eagle();eg.userData.a=i*2.6;eg.scale.setScalar(1.15);scene.add(eg);eagles.push(eg);}
function moveEagles(dt){for(var i=0;i<eagles.length;i++){var e=eagles[i],a=e.userData.a+=dt*(.28+i*.07),r=13+i*6;e.visible=W.map===0;if(!e.visible)continue;
 e.position.set(Math.cos(a)*r+(i?12:-8),13+i*3+Math.sin(a*2)*1.2,-42-i*14+Math.sin(a)*r);e.rotation.set(0,-a,0);e.rotation.z=.3;
 var f=Math.max(0,Math.sin(a*1.7+i))*Math.sin(a*22)*.45+.12;                                    // то парит, то машет
 e.userData.wings.forEach(function(w){w[0].rotation.z=w[2]*f;w[1].rotation.z=w[2]*(f*.8-.1);});}}
W.clearDecor=function(){for(var i=0;i<decLive.length;i++)decLive[i].visible=decLive[i].userData.used=false;decLive.length=0;
 for(var z=-6;z>-W.FAR;z-=W.decGap){placeDec(z);if(rnd()<.6)placeDec(z-rnd()*3);}decAcc=0;
 ROWS[W.map].forEach(function(r){r[-1]=r[1]=0;});runRows(W.FAR+12);placeCars();};
W.decGap=6;

/* Прогрев карты: предметы, препятствия и бусты создаются и уходят в видеопамять заранее, а не посреди забега */
var warmed={};
function warm(){
 if(warmed[W.map]||!SC)return;warmed[W.map]=true;
 var list=DECOR[W.map],sum=0,tmp=new T.Group(),shown=[];list.forEach(function(d){sum+=d.w;});
 function show(o){o.visible=o.userData.used=true;shown.push(o);}
 list.forEach(function(d){for(var i=Math.ceil(d.w/sum*70)+1;i>0;i--)show(getDec(d.k));});
 ROWS[W.map].forEach(function(r){r.k.forEach(function(k){for(var i=0;i<4;i++)show(getDec(k));});});
 for(var k in W.OBST)for(var v=0;v<W.obstVariants(k);v++)tmp.add(W.makeObst(k,v));
 ['magnet','shield','x2','heart'].forEach(function(p){tmp.add(W.makePower(p));});tmp.add(W.makeCoin());
 scene.add(tmp);shown.forEach(function(o){o.position.set(0,0,-20);});tmp.position.z=-20;W.render();
 scene.remove(tmp);shown.forEach(function(o){o.visible=o.userData.used=false;});
}

/* === 8. ЧАСТИЦЫ: пул точек, без аллокаций === */
function PSys(n,size,blend){
 var g=new T.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3);
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 var m=curved(new T.PointsMaterial({size:size,vertexColors:true,transparent:true,depthWrite:false,blending:blend||T.AdditiveBlending}));
 var pts=new T.Points(g,m);pts.frustumCulled=false;scene.add(pts);
 var P=[];for(var i=0;i<n;i++){P.push({on:false,x:0,y:-99,z:0,vx:0,vy:0,vz:0,l:0,m:1,gr:0,c:new T.Color(),drag:0});pos[i*3+1]=-99;}
 var idx=0;
 this.spawn=function(x,y,z,vx,vy,vz,life,c,gr,drag){var p=P[idx];idx=(idx+1)%n;
  p.on=true;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.l=p.m=life;p.c.set(c);p.gr=gr||0;p.drag=drag||0;};
 this.update=function(dt,scroll){
  for(var i=0;i<n;i++){var p=P[i];if(!p.on)continue;p.l-=dt;
   if(p.l<=0){p.on=false;pos[i*3+1]=-99;continue;}
   p.vy+=p.gr*dt;var dr=1-p.drag*dt;p.vx*=dr;p.vy*=dr;p.vz*=dr;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.vz+scroll)*dt;
   var f=Math.min(1,p.l/p.m*1.8);pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;
   col[i*3]=p.c.r*f;col[i*3+1]=p.c.g*f;col[i*3+2]=p.c.b*f;}
  g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;};
 this.clear=function(){for(var i=0;i<n;i++){P[i].on=false;pos[i*3+1]=-99;}};
}
W.fx=new PSys(500,.22);W.fxBig=new PSys(160,.5);
var CONF=['#ff4f8b','#ffd84d','#4dc3ff','#7ad860','#ff8a3d','#b57bff'];
W.CONF=CONF;
W.burst=function(x,y,z,n,cols,spd,big,gr,life){var s=big?W.fxBig:W.fx;
 for(var i=0;i<n;i++){var a=rnd()*PI*2,b=rnd()*PI-PI/2,v=spd*(.35+rnd()*.65);
  s.spawn(x,y,z,Math.cos(a)*Math.cos(b)*v,Math.abs(Math.sin(b))*v+spd*.3,Math.sin(a)*Math.cos(b)*v,(life||.8)*(.6+rnd()*.6),cols[(rnd()*cols.length)|0],gr===undefined?-12:gr,1.5);}};

/* === СНЕГОПАД: одна команда отрисовки, падение и ветер считает шейдер. Выключить: W.snow.visible=false === */
var snowU={uT:{value:0},uZ:{value:0},uX:{value:0},uPx:{value:800},map:{value:canvasTex(64,64,function(g){
 g.translate(32,32);g.strokeStyle='#ffffff';g.lineCap='round';g.lineWidth=5;
 for(var i=0;i<6;i++){g.beginPath();g.moveTo(0,0);g.lineTo(0,-27);g.moveTo(-8,-23);g.lineTo(0,-15);g.lineTo(8,-23);g.stroke();g.rotate(PI/3);}})}};
W.snow=(function(){
 var n=420,p=[],s=[],g=new T.BufferGeometry();
 for(var i=0;i<n;i++){p.push(rnd()*32,rnd()*15,rnd()*46);s.push(.07+rnd()*.1,1.3+rnd()*1.4,rnd()*PI*2);}      // размер, скорость падения, фаза
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aS',new T.Float32BufferAttribute(s,3));
 var m=new T.ShaderMaterial({uniforms:snowU,transparent:true,depthWrite:false,
  vertexShader:'attribute vec3 aS;uniform float uT,uZ,uX,uPx;varying float vA;varying vec2 vR;void main(){'+
   'vec3 p=vec3(mod(position.x+uT*.5-uX,32.0)-16.0+uX+sin(uT*1.3+aS.z)*.35,mod(position.y-uT*aS.y,15.0)-.5,mod(position.z+uZ,46.0)-40.0);'+
   'vec4 mv=viewMatrix*vec4(p,1.0);float d=max(.1,-mv.z);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uPx*aS.x/d,2.0,uPx*.035);'+
   'vA=smoothstep(.6,2.2,d)*(1.0-smoothstep(28.0,44.0,d))*.95;float a=aS.z+uT*(aS.y-2.0);vR=vec2(cos(a),sin(a));}',
  fragmentShader:'uniform sampler2D map;varying float vA;varying vec2 vR;void main(){vec2 q=gl_PointCoord-.5;q=vec2(q.x*vR.x-q.y*vR.y,q.x*vR.y+q.y*vR.x)+.5;'+
   'gl_FragColor=vec4(1.0,1.0,1.0,texture2D(map,q).a*vA);}'});
 var o=new T.Points(g,m);o.frustumCulled=false;o.renderOrder=5;o.visible=WINTER;scene.add(o);return o;
})();
function moveSnow(dt,scroll){snowU.uT.value=(snowU.uT.value+dt)%3600;snowU.uZ.value=(snowU.uZ.value+scroll)%46;snowU.uX.value=W.cam.position.x;
 snowU.uPx.value=R.domElement.height*.5*W.cam.projectionMatrix.elements[5];}

/* === 9. ИГРОВЫЕ ОБЪЕКТЫ === */
// Монета: золотой тиын с канвас-рисунком на гранях
var coinFace=canvasTex(128,128,function(g){
 var gr=g.createRadialGradient(50,44,8,64,64,64);gr.addColorStop(0,'#fff6a8');gr.addColorStop(.6,'#ffd84d');gr.addColorStop(1,'#d9961a');
 g.fillStyle=gr;g.beginPath();g.arc(64,64,62,0,7);g.fill();g.strokeStyle='#b97a08';g.lineWidth=7;g.beginPath();g.arc(64,64,48,0,7);g.stroke();
 g.fillStyle='#b97a08';g.font='900 64px Nunito,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.translate(64,64);g.rotate(-PI/2);g.fillText('₸',0,4);});
var coinMats=[mat('#e0a520',{e:'#7a4a00',ei:.6}),curved(new T.MeshLambertMaterial({map:coinFace,emissive:0x664400,emissiveIntensity:.5})),null];
coinMats[2]=coinMats[1];
var gCoin=new T.CylinderGeometry(.34,.34,.08,20);gCoin.rotateX(PI/2);
W.makeCoin=function(){var g=new T.Group(),c=new T.Mesh(gCoin,coinMats);c.position.y=.75;g.add(c);g.userData.spin=c;W.shadow(.55,.55,g);return g;};

// Препятствия: h — высота (перепрыгнуть можно до 1 м), y0 — низ (балка — подкат), len — длина по z
W.OBST={rock:{y0:0,h:.95,len:.5},log:{y0:0,h:.65,len:.45},beam:{y0:1.05,h:2.6,len:.35},cart:{y0:0,h:2.4,len:1.8}};
var stoneM=mat('#878c99'),stoneL=mat('#a9aebb'),woodM=mat('#8a5a34'),woodL=mat('#e3bf8f'),redM=mat('#c8443a'),goldM=mat('#e8b23a'),darkM=mat('#4a3020');
// Препятствия из готовых моделей; [имя, x, y, z, поворот x, y, z, масштаб]. Для каждой карты — свои варианты
function stack(list,p){
 var key='stack_'+JSON.stringify(list);if(geoms[key]){mesh(geoms[key],propM,0,0,0,p).frustumCulled=false;return p;}
 var o=[],e=new T.Euler(),q=new T.Quaternion(),m=new T.Matrix4();
 list.forEach(function(a){var g=geom(a[0]).body.clone(),s=a[7]||1;
  g.applyMatrix4(m.compose(new T.Vector3(a[1],a[2],a[3]),q.setFromEuler(e.set(a[4]||0,a[5]||0,a[6]||0)),new T.Vector3(s,s,s)));o.push(g);});
 mesh(geoms[key]=join(o,PNC),propM,0,0,0,p).frustumCulled=false;return p;
}
var stripeTex=canvasTex(256,32,function(g,w,h){g.fillStyle='#ffffff';g.fillRect(0,0,w,h);g.fillStyle='#e5352f';
 for(var i=-1;i<8;i++){g.beginPath();g.moveTo(i*40,h);g.lineTo(i*40+20,h);g.lineTo(i*40+40,0);g.lineTo(i*40+20,0);g.fill();}});
var stripeM=curved(new T.MeshLambertMaterial({map:stripeTex,emissive:0xffffff,emissiveMap:stripeTex,emissiveIntensity:.25})),lampM=curved(new T.MeshBasicMaterial({color:0xffb02e}));
var bannerTex=canvasTex(512,128,function(g,w,h){g.fillStyle='#b3262e';g.fillRect(0,0,w,h);g.fillStyle='#ffd35a';g.fillRect(0,0,w,9);g.fillRect(0,h-9,w,9);
 g.strokeStyle='#ffd35a';g.lineWidth=9;g.lineCap='round';
 for(var i=0;i<5;i++){var x=w*(i+.5)/5;g.beginPath();g.moveTo(x,102);g.lineTo(x,46);g.stroke();
  [-1,1].forEach(function(s){g.beginPath();g.arc(x+s*19,46,19,s>0?PI:0,s>0?PI*2.3:-PI*1.3,s<0);g.stroke();});}});
var bannerM=curved(new T.MeshLambertMaterial({map:bannerTex}));
var OB=[{
 rock:[function(g){stack([['rock1',-.2,0,0,0,.4,0,.93],['rock2',.62,0,.2,0,1.2,0,.9]],g);W.shadow(2.1,1.4,g);},
  function(g){stack([['crate',-.45,0,0,0,.15],['barrel',.5,0,.05,0,.5]],g);W.shadow(2.1,1.3,g);}],
 log:[function(g){stack([['log',0,0,0,0,PI/2,0,1.12]],g);W.shadow(2.3,1,g);},
  function(g){stack([['wall',0,0,0,0,PI/2]],g);W.shadow(2.3,.9,g);}],
 beam:[function(g){stack([['log',-1.05,1.3,-.3,PI/2,0,0,1.38],['log',1.05,1.3,-.3,PI/2,0,0,1.38],['log',0,1.8,0,0,PI/2,0,1.38]],g);
  mesh(new T.BoxGeometry(1.8,.75,.08),bannerM,0,1.45,.38,g);W.shadow(2.6,.8,g);}],
 cart:[function(g){stack([['crate',-.55,0,.55,0,.05,0,1.25],['crate',.55,0,.5,0,-.06,0,1.25],['crate',-.55,0,-.6,0,0,0,1.25],['crate',.55,0,-.6,0,.1,0,1.25],['crate',-.3,1.06,0,0,.25,0,1.25],['barrel',.68,1.06,.1,0,.5,0,1.1]],g);W.shadow(2.6,2.8,g);},
  function(g){stack([['barrels',0,0,.55,0,0,0,1.1],['barrels',0,0,-.55,0,PI,0,1.1],['sack',.2,0,1.35]],g);W.shadow(2.6,2.8,g);}]
},{
 rock:[function(g){stack([['dumpster',0,0,0,0,0,0,.76]],g);W.shadow(2.1,1.4,g);},
  function(g){stack([['box',-.48,0,0,0,.2],['box',.45,0,.1,0,-.3,0,.9],['box2',0,0,.6,0,.7,0,.7]],g);W.shadow(2.1,1.4,g);}],
 log:[function(g){stack([['block',0,0,0]],g);mesh(new T.BoxGeometry(1.9,.2,.03),stripeM,0,.34,.16,g);
   [-.8,.8].forEach(function(x){scaled(gIco,lampM,.08,.08,.08,x,.6,0,g);});W.shadow(2.3,.9,g);},
  function(g){stack([['bench',0,0,0,0,0,0,1.08]],g);W.shadow(2.3,1,g);}],
 beam:[function(g){stack([['streetlight',-1.08,0,0,0,0,0,.57],['streetlight',1.08,0,0,0,PI,0,.57]],g);
  mesh(new T.BoxGeometry(2.2,.5,.14),stripeM,0,1.35,0,g);[-.95,0,.95].forEach(function(x){scaled(gIco,lampM,.09,.09,.09,x,1.7,0,g);});W.shadow(2.6,.8,g);}],
 cart:['car3','car4','car0'].map(function(c){return function(g){stack([[c,0,0,0],['box',-.35,1.6,-.3,0,.1,0,.85],['box2',.4,1.6,-.2,0,.5,0,1],['box2',.05,1.6,.45,0,.2,0,.9]],g);W.shadow(2.6,4.8,g);};})
}];
W.obstVariants=function(k){return SC?OB[W.map][k].length:1;};
W.makeObst=function(k,v){var g=new T.Group();
 if(SC){OB[W.map][k][v||0](g);g.userData.kind=k;return g;}
 if(k==='rock'){var r=scaled(gIco,stoneM,.78,.62,.6,0,.5,0,g);r.rotation.set(.3,rnd()*3,.2);scaled(gIco,stoneL,.42,.36,.4,-.25,.75,.2,g).rotation.y=1;
  scaled(gIco,mat('#7fae5a'),.14,.1,.14,-.45,.35,.4,g);W.shadow(1.9,1.3,g);}
 else if(k==='log'){var l=scaled(new T.CylinderGeometry(1,1,1,9),woodM,.32,1.9,.32,0,.33,0,g);l.rotation.z=PI/2;
  var e1=scaled(new T.CylinderGeometry(1,1,1,9),woodL,.3,.02,.3,.96,.33,0,g);e1.rotation.z=PI/2;
  var e2=e1.clone();e2.position.x=-.96;g.add(e2);
  box(.5,.06,.06,darkM,.2,.62,.2,g);W.shadow(2.2,.9,g);}
 else if(k==='beam'){box(.18,2.6,.18,woodM,-1.02,1.3,0,g);box(.18,2.6,.18,woodM,1.02,1.3,0,g);
  box(2.3,.5,.3,redM,0,1.5,0,g);box(2.32,.1,.32,goldM,0,1.78,0,g);box(2.32,.1,.32,goldM,0,1.22,0,g);
  for(var q=-2;q<=2;q++){var dmd=box(.2,.2,.05,goldM,q*.42,1.5,.16,g);dmd.rotation.z=PI/4;}
  box(2.3,.06,.06,mat('#ffffff'),0,2.5,0,g);W.shadow(2.6,.6,g);}
 else if(k==='cart'){var bodyM=mat(['#2f6db5','#3fae4a','#c96a0a'][(rnd()*3)|0]);
  box(1.8,1.1,3.4,bodyM,0,1.15,0,g);box(1.9,.14,3.5,goldM,0,1.72,0,g);
  scaled(gIco,mat('#e6c35a'),1,.55,1.6,0,2,0,g);           // сено
  [[-.95,1.1],[.95,1.1],[-.95,-1.1],[.95,-1.1]].forEach(function(w){var wh=scaled(new T.CylinderGeometry(1,1,1,10),darkM,.48,.14,.48,w[0],.48,w[1],g);wh.rotation.z=PI/2;});
  box(.1,.1,1.6,woodM,-.4,.7,-2.4,g);box(.1,.1,1.6,woodM,.4,.7,-2.4,g);W.shadow(2.6,4.4,g);}
 g.userData.kind=k;return g;};

// Бусты: пузырь + иконка
function iconTex(draw){return canvasTex(128,128,function(g){g.translate(64,64);draw(g);});}
// Иконки бустов: цветной круг + глиф Lucide (рисуется, когда SVG-картинка загрузится)
var PCOL={magnet:'#ff4f64',shield:'#3a8de0',x2:'#ffb020',heart:'#ff3b5c'};
var PGLYPH={magnet:'magnet',shield:'shield',heart:'heart'};
function iconTex(k){var c=document.createElement('canvas');c.width=c.height=128;var g=c.getContext('2d');
 function base(){g.clearRect(0,0,128,128);g.fillStyle=PCOL[k];g.beginPath();g.arc(64,64,58,0,7);g.fill();
  g.lineWidth=6;g.strokeStyle='#ffffff';g.stroke();}
 base();var t=new T.CanvasTexture(c);
 if(k==='x2'){g.fillStyle='#fff';g.font='900 54px Nunito,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('×2',64,68);}
 else{var im=new Image();im.onload=function(){base();g.drawImage(im,22,22,84,84);t.needsUpdate=true;};
  im.src=Z.icURL(PGLYPH[k],'#ffffff',2.6,k==='heart'?'#ffffff':'none');}
 return t;}
var ICONS={magnet:iconTex('magnet'),shield:iconTex('shield'),x2:iconTex('x2'),heart:iconTex('heart')};
W.PCOL=PCOL;
W.ICONS=ICONS;
var bubbleM=basic('#ffffff',{op:.18,add:true}),bubbleG=new T.SphereGeometry(.62,16,12);
W.makePower=function(k){var g=new T.Group();
 var b=mesh(bubbleG,bubbleM,0,1.1,0,g);
 var ring=scaled(new T.TorusGeometry(1,.06,6,24),basic(PCOL[k],{op:.8,add:true}),.72,.72,.72,0,1.1,0,g);
 var ic=mesh(new T.PlaneGeometry(.85,.85),basic('#ffffff',{map:ICONS[k],op:1}),0,1.1,0,g);ic.material.depthWrite=false;
 g.userData.ring=ring;g.userData.icon=ic;W.shadow(.9,.9,g);g.userData.kind=k;return g;};

// Ворота: арка с орнаментом и три таблички-слова над дорожками
var SCOL=[['#b78bff','#7a45dc'],['#6db8ff','#2f7fe0'],['#4fd6e6','#1296ad']];
W.makeGate=function(){
 var g=new T.Group(),postM=mat('#6e4426'),capM=mat('#ffd35a',{e:'#a06000',ei:.3});
 box(.36,4.8,.36,postM,-4,2.4,0,g);box(.36,4.8,.36,postM,4,2.4,0,g);
 box(.55,.3,.55,capM,-4,4.9,0,g);box(.55,.3,.55,capM,4,4.9,0,g);
 box(8.6,.5,.4,capM,0,4.6,0,g);
 for(var q=0;q<11;q++){var d=box(.24,.24,.05,redM,-3.8+q*.76,4.6,.22,g);d.rotation.z=PI/4;}
 bake(g);
 var med=canvasTex(128,128,function(c){c.fillStyle='#1d3557';c.beginPath();c.arc(64,64,62,0,7);c.fill();c.fillStyle='#ffd35a';c.beginPath();c.arc(64,64,50,0,7);c.fill();
  c.fillStyle='#1d3557';c.font='900 70px Nunito,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('?',64,70);});
 var mg=new T.CircleGeometry(.6,24);mesh(mg,basic('#ffffff',{map:med}),0,5.15,.22,g);
 var signs=[];
 for(var i=0;i<3;i++){
  var cv=document.createElement('canvas');cv.width=512;cv.height=256;
  var tex=new T.CanvasTexture(cv);tex.anisotropy=R.capabilities.getMaxAnisotropy();
  var sg=new T.Group();sg.position.set((i-1)*W.LANE*1.1,3.4,0);g.add(sg);
  box(.04,1.2,.04,darkM,-.7,.6,0,sg);box(.04,1.2,.04,darkM,.7,.6,0,sg);
  var plane=mesh(new T.PlaneGeometry(2.1,1.05),basic('#ffffff',{map:tex}),0,-.2,.05,sg);plane.material.alphaTest=.5;       // без чёрных уголков
  var glow=mesh(new T.PlaneGeometry(2.7,1.6),basic(SCOL[i][0],{map:radialTex,op:0,add:true}),0,-.2,-.02,sg);
  signs.push({g:sg,cv:cv,tex:tex,plane:plane,glow:glow,i:i});
 }
 g.userData.signs=signs;
 return g;
};
function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
// Рисует слово на табличке: 1–3 строки, самый крупный шрифт, что помещается
W.drawSign=function(s,word){
 var c=s.cv.getContext('2d'),w=512,h=256;c.clearRect(0,0,w,h);
 var gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,SCOL[s.i][0]);gr.addColorStop(1,SCOL[s.i][1]);
 roundRect(c,8,8,w-16,h-16,48);c.fillStyle=gr;c.fill();c.lineWidth=12;c.strokeStyle='#ffffff';c.stroke();
 roundRect(c,36,26,w-72,54,27);c.fillStyle='rgba(255,255,255,.2)';c.fill();
 var ws=word.split(' '),best=null,bf=0,FONT='Nunito,"Segoe UI",Arial,sans-serif';
 var opts=[[word]];
 for(var a=1;a<ws.length;a++)opts.push([ws.slice(0,a).join(' '),ws.slice(a).join(' ')]);
 for(a=1;a<ws.length;a++)for(var b=a+1;b<ws.length;b++)opts.push([ws.slice(0,a).join(' '),ws.slice(a,b).join(' '),ws.slice(b).join(' ')]);
 c.font='900 100px '+FONT;
 for(var k=0;k<opts.length;k++){var ls=opts[k],mw=0;for(var j=0;j<ls.length;j++)mw=Math.max(mw,c.measureText(ls[j]).width);
  var f=Math.min(ls.length===1?120:ls.length===2?84:62,100*(w-70)/mw);if(f>bf*1.05){bf=f;best=ls;}}
 c.font='900 '+Math.floor(bf)+'px '+FONT;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 for(j=0;j<best.length;j++){var y=h/2+(j-(best.length-1)/2)*bf*1.08+bf*.04;
  c.lineWidth=bf*.16;c.strokeStyle='rgba(0,0,0,.25)';c.strokeText(best[j],w/2,y+4);c.fillStyle='#fff';c.fillText(best[j],w/2,y);}
 s.tex.needsUpdate=true;
};

/* === 10. КАРТЫ === */
W.map=0;
W.setMap=function(m){W.map=m;dalaBack.visible=m===0;cityBack.visible=m===1;
 roads[0].visible=m===0;roads[1].visible=m===1;if(lampRow)lampRow.visible=m===1;
 applyPal();warm();W.clearDecor();};

/* === 11. ОБНОВЛЕНИЕ КАДРА === */
var tmpC=new T.Color();
function applyPal(){var p=W.map===1?CITY:DALA;for(var k in C)C[k].copy(p[k]);W.night=W.map===1?1:0;}
W.update=function(dt,scroll,camX){
 applyPal();
 // плавная смена изгиба дороги
 CURVE.value.x+=(W.curveTarget.x-CURVE.value.x)*Math.min(1,dt*.35);
 CURVE.value.y+=(W.curveTarget.y-CURVE.value.y)*Math.min(1,dt*.35);
 // небо и свет
 skyU.top.value.copy(C.top);skyU.bot.value.copy(C.bot);scene.fog.color.copy(C.fog);
 hemi.color.copy(C.hemi);hemi.groundColor.copy(C.gnd);sun.color.copy(C.dir);
 sun.intensity=.62-W.night*.12;hemi.intensity=.62+W.night*.12;
 sky.position.copy(W.cam.position);back.position.x=W.cam.position.x*.9;
 starMat.opacity=W.night;moon.material.opacity=W.night;moonGlow.material.opacity=.5*W.night;
 sunM.visible=W.night<.98&&W.map===0;sunM.material.color.copy(C.sun);sunGlow.material.color.copy(C.sun);
 sunM.position.set(110,95,-380);
 for(var i=0;i<clouds.length;i++){var cl=clouds[i];cl.position.x+=cl.userData.v*dt;if(cl.position.x>320)cl.position.x=-320;}
 cloudMat.color.copy(C.cloud);cloudMat.emissive.copy(C.cloud);
 mtnMat[0].color.copy(C.mtn).lerp(C.bot,.25);mtnMat[1].color.copy(C.mtn2).lerp(C.bot,.12);
 hillMat.color.copy(C.hill).lerp(C.fog,.3);snowMat.color.setRGB(1,1,1).lerp(C.bot,.15+W.night*.4);
 var lit=W.map===1?1:Math.max(0,W.night*1.4-.2);haloM.opacity=.35*lit;bulbM.color.setRGB(1,.95,.72).lerp(tmpC.set('#d8d8d8'),1-lit);
 // дорога
 roadZ+=scroll;roads[W.map].position.z=roadZ%(W.TILE*2);if(lampRow)lampRow.position.z=roadZ%15;
 // декор
 for(i=decLive.length-1;i>=0;i--){var o=decLive[i];o.position.z+=scroll;if(o.position.z>15){o.visible=o.userData.used=false;decLive.splice(i,1);}else setLod(o);}
 decAcc+=scroll;while(decAcc>=W.decGap){decAcc-=W.decGap;placeDec(-W.FAR-decAcc);if(rnd()<.55)placeDec(-W.FAR-decAcc-rnd()*3);}
 runRows(scroll);moveCars(dt,scroll);moveEagles(dt);moveHerds(dt);
 W.fx.update(dt,scroll);W.fxBig.update(dt,scroll);moveSnow(dt,scroll);
};
// Предметы за краем экрана не рисуются; изгиб дороги учтён, WIDE — запас на ширину предмета
var WIDE=9,cullV=new T.Vector3();
function cull(o){
 var v=W.bend(cullV.copy(o.position)).applyMatrix4(W.cam.matrixWorldInverse),d=WIDE-v.z;
 o.visible=d>0&&Math.abs(v.x)-WIDE<d/W.cam.projectionMatrix.elements[0];
}
W.render=function(){
 W.cam.updateMatrixWorld();decLive.forEach(cull);if(W.map===1)cars.forEach(cull);
 R.render(scene,W.cam);
};
W.resize();      // карту включает game.js
})();
