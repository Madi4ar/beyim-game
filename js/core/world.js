/* 3D-мир: рендер, изгиб мира, небо и смена суток, дорога, декор, фоны карт, частицы,
   фабрики игровых объектов (монеты, препятствия, бусты, ворота). Герой бежит в z=0, мир едет к +z. */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var T=THREE,W=Z.W={},rnd=Math.random,PI=Math.PI;
W.LANE=2.2;W.TILE=10;W.NT=16;W.FAR=150;

/* === 1. РЕНДЕР === */
var cv=document.getElementById('gl');
W.ok=true;
try{W.R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});}catch(e){W.ok=false;return;}
var R=W.R,scene=W.scene=new T.Scene();
W.cam=new T.PerspectiveCamera(62,1,.1,600);
W.quality=1;
W.resize=function(){
 var w=window.innerWidth,h=window.innerHeight;
 R.setPixelRatio(Math.min(window.devicePixelRatio||1,2)*W.quality);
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

/* === 4. ПАЛИТРЫ СУТОК: день → закат → ночь → рассвет === */
function pal(o){var r={};for(var k in o)r[k]=new T.Color(o[k]);return r;}
var PALS=[
 pal({top:'#2f8fdc',bot:'#cfeefa',fog:'#bfe3f2',sun:'#fff4c0',hemi:'#ffffff',gnd:'#7a9a5a',dir:'#fff6e0',gA:'#8fcb68',gB:'#84c05f',rA:'#bfb5a2',rB:'#b3a994',mtn:'#8aa6c8',mtn2:'#6f93b8',hill:'#78b56a',cloud:'#ffffff',ed:'#fdfbf5'}),
 pal({top:'#3b4c9b',bot:'#ffc58a',fog:'#f0a888',sun:'#ffb25a',hemi:'#ffd2b0',gnd:'#6a6a4a',dir:'#ffb070',gA:'#89ad58',gB:'#7da150',rA:'#b9a088',rB:'#ad957e',mtn:'#8d6c9c',mtn2:'#6f5885',hill:'#7c8a50',cloud:'#ffd2c0',ed:'#fff0dc'}),
 pal({top:'#050b26',bot:'#2b3a78',fog:'#1d2a5c',sun:'#e8eeff',hemi:'#5a6aa8',gnd:'#1a2a2a',dir:'#8fa0ff',gA:'#2c5a45',gB:'#27513e',rA:'#5a5f78',rB:'#52576f',mtn:'#26305c',mtn2:'#1d274e',hill:'#1c3c40',cloud:'#3a4a80',ed:'#c9d2f0'}),
 pal({top:'#5a8fd6',bot:'#ffd9c0',fog:'#f2cfc8',sun:'#ffd59a',hemi:'#ffe8e0',gnd:'#7a8a5a',dir:'#ffe0c0',gA:'#8cc265',gB:'#7fb65b',rA:'#bdb09e',rB:'#b1a492',mtn:'#a99cc4',mtn2:'#8888b8',hill:'#84ad80',cloud:'#fff0f0',ed:'#fffaf0'})
];
var ASTANA=pal({top:'#040c34',bot:'#4c4fa8',fog:'#232a6a',sun:'#e8eeff',hemi:'#6a70c0',gnd:'#202040',dir:'#a0a8ff',gA:'#21483a',gB:'#1d4134',rA:'#4e557c',rB:'#484e73',mtn:'#1c2250',mtn2:'#1c2250',hill:'#1a2a40',cloud:'#2a3270',ed:'#b1beed'});
var C={};for(var k0 in PALS[0])C[k0]=new T.Color();
W.C=C;W.night=0;W.dayT=0;W.DAY=120;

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
 cl.position.set(-260+i*65+rnd()*30,45+rnd()*45,-260-rnd()*80);cl.userData.v=.6+rnd()*1.2;back.add(cl);clouds.push(cl);}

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

/* --- Фон «Түнгі Астана»: Бәйтерек, Хан Шатыр, небоскрёбы с окнами --- */
var astBack=new T.Group();back.add(astBack);
function windowsTex(seed,cols,rows,warm){return canvasTex(128,256,function(g,w,h){
 g.fillStyle='#000';g.fillRect(0,0,w,h);var cw=w/cols,rh=h/rows;
 for(var y=0;y<rows;y++)for(var x=0;x<cols;x++){var q=Math.sin(seed*91.7+x*12.9+y*78.2)*43758.5;q-=Math.floor(q);
  if(q>.42){g.fillStyle=q>.85?'#9fd8ff':(warm?'#ffd98a':'#ffe9b0');g.globalAlpha=.55+q*.45;g.fillRect(x*cw+cw*.2,y*rh+rh*.22,cw*.6,rh*.5);}}
 g.globalAlpha=1;});}
var WT=[windowsTex(1,6,16,true),windowsTex(2,5,20,false),windowsTex(3,8,14,true),windowsTex(4,4,18,false)];
W.WT=WT;
var skyCols=[0x1a2156,0x232b6b,0x15194a,0x2b2f74];
for(i=0;i<44;i++){var bw=10+rnd()*16,bh=20+rnd()*75,bd=10+rnd()*10;
 var bm=new T.MeshLambertMaterial({color:skyCols[i%4],emissive:0xffffff,emissiveMap:WT[i%4],emissiveIntensity:.9,fog:false});
 var b=new T.Mesh(G.box,bm);b.scale.set(bw,bh,bd);var bx=-330+i*15+rnd()*8;if(Math.abs(bx+25)<14)bx+=30;
 b.position.set(bx,bh/2-12,-290-rnd()*70);astBack.add(b);}
var bay=new T.Group();bay.position.set(-25,-12,-250);astBack.add(bay);
var white=new T.MeshLambertMaterial({color:0xf0f4ff,emissive:0x7080c0,emissiveIntensity:.5,fog:false});
var trunk=new T.Mesh(new T.CylinderGeometry(1.4,3.2,70,10),white);trunk.position.y=35;bay.add(trunk);
for(i=0;i<10;i++){var rib=new T.Mesh(new T.CylinderGeometry(.35,.35,22,4),white);var ra=i/10*PI*2;
 rib.position.set(Math.cos(ra)*4.2,78,Math.sin(ra)*4.2);rib.rotation.z=Math.cos(ra)*.45;rib.rotation.x=-Math.sin(ra)*.45;bay.add(rib);}
var gold=new T.Mesh(new T.SphereGeometry(7.5,24,16),new T.MeshLambertMaterial({color:0xffc84a,emissive:0xff9a1a,emissiveIntensity:.7,fog:false}));gold.position.y=84;bay.add(gold);
var bayGlow=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({map:radialTex,color:0xffb040,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false,fog:false}));bayGlow.position.set(0,84,-2);bay.add(bayGlow);
var khan=new T.Mesh(flat(new T.ConeGeometry(34,52,12)),new T.MeshLambertMaterial({color:0xd8c890,emissive:0xa07830,emissiveIntensity:.55,fog:false,transparent:true,opacity:.95}));
khan.position.set(95,14,-300);khan.rotation.z=-.08;astBack.add(khan);
var spire=new T.Mesh(new T.CylinderGeometry(.4,.4,30,4),white);spire.position.set(97,52,-300);spire.rotation.z=-.08;astBack.add(spire);

/* === 6. ДОРОГА: плитки по 10 м, переиспользуются по кругу === */
var roadMats={gA:mat('#8fcb68'),gB:mat('#84c05f'),rA:mat('#d9d1bd'),rB:mat('#cfc7b2'),ed:mat('#fdfbf5'),
 dash:mat('#ffffff'),walkA:mat('#6c698f'),walkB:mat('#645f86'),curbR:mat('#c8443a')};
// Материалы дороги — отдельные экземпляры (их цвет меняется со временем суток)
for(var rk in roadMats){roadMats[rk]=curved(new T.MeshLambertMaterial({color:roadMats[rk].color.clone()}));}
var gGrass=new T.PlaneGeometry(90,W.TILE,1,4);gGrass.rotateX(-PI/2);
var gRoad=new T.PlaneGeometry(7.2,W.TILE,1,4);gRoad.rotateX(-PI/2);
var gWalk=new T.PlaneGeometry(3,W.TILE,1,4);gWalk.rotateX(-PI/2);
var tiles=[];W.tiles=tiles;
for(i=0;i<W.NT;i++){
 var t=new T.Group(),odd=i&1;
 mesh(gGrass,odd?roadMats.gA:roadMats.gB,0,0,0,t);
 mesh(gRoad,odd?roadMats.rA:roadMats.rB,0,.02,0,t);
 box(.32,.16,W.TILE,odd?roadMats.ed:roadMats.curbR,-3.76,.08,0,t);
 box(.32,.16,W.TILE,odd?roadMats.ed:roadMats.curbR,3.76,.08,0,t);
 box(.12,.02,3.2,roadMats.dash,-W.LANE/2,.04,-2,t);box(.12,.02,3.2,roadMats.dash,W.LANE/2,.04,-2,t);
 var wl=mesh(gWalk,odd?roadMats.walkA:roadMats.walkB,-5.45,.03,0,t),wr=mesh(gWalk,odd?roadMats.walkA:roadMats.walkB,5.45,.03,0,t);
 t.userData.walk=[wl,wr];
 t.position.z=W.TILE-i*W.TILE;scene.add(t);tiles.push(t);
}

/* === 7. ДЕКОР ВДОЛЬ ДОРОГИ (пулы по видам) === */
var trunkM=mat('#7a5232'),leafD=mat('#3f8f44'),leafL=mat('#62b356');
var gIco=flat(new T.IcosahedronGeometry(1,0)),gCyl=new T.CylinderGeometry(1,1,1,8),gCone=flat(new T.ConeGeometry(1,1,8));
W.gIco=gIco;W.gCyl=gCyl;W.gCone=gCone;
function scaled(g,m,sx,sy,sz,x,y,z,p){var o=mesh(g,m,x,y,z,p);o.scale.set(sx,sy,sz);return o;}
W.scaled=scaled;
var bulbM=basic('#fff2b8'),haloM=basic('#ffd27a',{op:.35,add:true});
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
  scaled(gCyl,basic('#ffe7a3'),.1,.25,.1,0,.65,0,g);scaled(new T.SphereGeometry(1,8,6),haloM,.24,.24,.24,0,.65,0,g);return g;},
 building:function(){var g=new T.Group(),h=10+rnd()*22,w=6+rnd()*5,d=6+rnd()*6;
  var m=curved(new T.MeshLambertMaterial({color:skyCols[(rnd()*4)|0],emissive:0xffffff,emissiveMap:WT[(rnd()*4)|0],emissiveIntensity:.85}));
  box(w,h,d,m,0,h/2,0,g);box(w+.4,.4,d+.4,mat('#3a3f70'),0,h,0,g);
  if(rnd()<.4){box(.15,3,.15,mat('#888'),0,h+1.5,0,g);scaled(new T.SphereGeometry(1,6,4),basic('#ff4040'),.15,.15,.15,0,h+3,0,g);}
  return g;}
};
var DECOR=[
 [{k:'tree',x:[6,12],w:4},{k:'yurt',x:[11,18],w:1.2},{k:'bush',x:[4.6,7],w:3},{k:'lamp',x:[4.6,4.6],w:1.5},{k:'horse',x:[8,15],w:.8},{k:'flowers',x:[5,10],w:2}],
 [{k:'lamp',x:[4.4,4.4],w:2},{k:'bollard',x:[7.2,7.2],w:2},{k:'cypress',x:[8.2,9.5],w:2.5},{k:'building',x:[15,24],w:2.2},{k:'bush',x:[7.5,9],w:1}]
];
var decPool={},decLive=[];
function getDec(k){var p=decPool[k]||(decPool[k]=[]);for(var i=0;i<p.length;i++)if(!p[i].visible)return p[i];
 var o=PROTO[k]();o.userData.kind=k;scene.add(o);p.push(o);return o;}
function pickDec(){var list=DECOR[W.map],sum=0,i;for(i=0;i<list.length;i++)sum+=list[i].w;
 var r=rnd()*sum;for(i=0;i<list.length;i++){r-=list[i].w;if(r<=0)return list[i];}return list[0];}
var decAcc=0;
function placeDec(z){
 var d=pickDec(),o=getDec(d.k),side=rnd()<.5?-1:1;
 o.visible=true;o.position.set(side*(d.x[0]+rnd()*(d.x[1]-d.x[0])),0,z);
 o.rotation.y=o.userData.flip?(side<0?0:PI):rnd()*PI*2;
 if(d.k==='building')o.rotation.y=0;
 var s=d.k==='building'||d.k==='lamp'||d.k==='bollard'?1:.8+rnd()*.5;o.scale.setScalar(d.k==='horse'?.9*s:s);
 decLive.push(o);
}
W.clearDecor=function(){for(var i=0;i<decLive.length;i++)decLive[i].visible=false;decLive.length=0;
 for(var z=-6;z>-W.FAR;z-=W.decGap){placeDec(z);if(rnd()<.6)placeDec(z-rnd()*3);}decAcc=0;};
W.decGap=6;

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
W.makeObst=function(k){var g=new T.Group();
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
var ICONS={
 magnet:iconTex(function(g){g.lineWidth=22;g.lineCap='butt';g.strokeStyle='#e23b4e';g.beginPath();g.arc(0,4,28,0,PI,false);g.stroke();
  g.fillStyle='#e23b4e';g.fillRect(-39,-30,22,35);g.fillRect(17,-30,22,35);g.fillStyle='#dfe6f0';g.fillRect(-39,-44,22,14);g.fillRect(17,-44,22,14);}),
 shield:iconTex(function(g){g.fillStyle='#3a8de0';g.beginPath();g.moveTo(0,-46);g.lineTo(40,-28);g.quadraticCurveTo(38,26,0,48);g.quadraticCurveTo(-38,26,-40,-28);g.closePath();g.fill();
  g.fillStyle='#ffd84d';g.beginPath();g.moveTo(0,-26);g.lineTo(18,0);g.lineTo(0,26);g.lineTo(-18,0);g.closePath();g.fill();}),
 x2:iconTex(function(g){g.fillStyle='#ffd84d';g.beginPath();g.arc(0,0,46,0,7);g.fill();g.fillStyle='#c96a0a';g.font='900 48px Nunito,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('×2',0,3);}),
 heart:iconTex(function(g){g.fillStyle='#ff3b5c';g.beginPath();g.moveTo(0,38);g.bezierCurveTo(-56,-4,-28,-52,0,-20);g.bezierCurveTo(28,-52,56,-4,0,38);g.fill();
  g.fillStyle='rgba(255,255,255,.6)';g.beginPath();g.arc(-20,-14,8,0,7);g.fill();})
};
W.ICONS=ICONS;
var bubbleM=basic('#ffffff',{op:.18,add:true}),bubbleG=new T.SphereGeometry(.62,16,12);
var PCOL={magnet:'#ff6b7a',shield:'#5ec0f5',x2:'#ffd84d',heart:'#ff6b8a'};
W.makePower=function(k){var g=new T.Group();
 var b=mesh(bubbleG,bubbleM,0,1.1,0,g);
 var ring=scaled(new T.TorusGeometry(1,.06,6,24),basic(PCOL[k],{op:.8,add:true}),.72,.72,.72,0,1.1,0,g);
 var ic=mesh(new T.PlaneGeometry(.85,.85),basic('#ffffff',{map:ICONS[k],op:1}),0,1.1,0,g);ic.material.depthWrite=false;
 g.userData.ring=ring;g.userData.icon=ic;W.shadow(.9,.9,g);g.userData.kind=k;return g;};

// Ворота: арка с орнаментом и три таблички-слова над дорожками
var SCOL=[['#ff8a5c','#e0502e'],['#5ec0f5','#2383c9'],['#7ad860','#3f9e33']];
W.makeGate=function(){
 var g=new T.Group(),postM=mat('#6e4426'),capM=mat('#ffd35a',{e:'#a06000',ei:.3});
 box(.36,4.8,.36,postM,-4,2.4,0,g);box(.36,4.8,.36,postM,4,2.4,0,g);
 box(.55,.3,.55,capM,-4,4.9,0,g);box(.55,.3,.55,capM,4,4.9,0,g);
 box(8.6,.5,.4,capM,0,4.6,0,g);
 for(var q=0;q<11;q++){var d=box(.24,.24,.05,redM,-3.8+q*.76,4.6,.22,g);d.rotation.z=PI/4;}
 var med=canvasTex(128,128,function(c){c.fillStyle='#1d3557';c.beginPath();c.arc(64,64,62,0,7);c.fill();c.fillStyle='#ffd35a';c.beginPath();c.arc(64,64,50,0,7);c.fill();
  c.fillStyle='#1d3557';c.font='900 70px Nunito,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('?',64,70);});
 var mg=new T.CircleGeometry(.6,24);mesh(mg,basic('#ffffff',{map:med}),0,5.15,.22,g);
 var signs=[];
 for(var i=0;i<3;i++){
  var cv=document.createElement('canvas');cv.width=512;cv.height=256;
  var tex=new T.CanvasTexture(cv);tex.anisotropy=R.capabilities.getMaxAnisotropy();
  var sg=new T.Group();sg.position.set((i-1)*W.LANE*1.1,3.4,0);g.add(sg);
  box(.04,1.2,.04,darkM,-.7,.6,0,sg);box(.04,1.2,.04,darkM,.7,.6,0,sg);
  var plane=mesh(new T.PlaneGeometry(2.1,1.05),basic('#ffffff',{map:tex}),0,-.2,.05,sg);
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
W.setMap=function(m){W.map=m;dalaBack.visible=m===0;astBack.visible=m===1;
 for(var i=0;i<tiles.length;i++){tiles[i].userData.walk[0].visible=tiles[i].userData.walk[1].visible=m===1;}
 W.clearDecor();};

/* === 11. ОБНОВЛЕНИЕ КАДРА === */
var tmpC=new T.Color();
function lerpPal(){
 var P0,P1,f;
 if(W.map===1){for(var k in C)C[k].copy(ASTANA[k]);W.night=1;return;}
 var c=(W.dayT/W.DAY*4)%4,a=Math.floor(c);f=c-a;f=f<.72?0:(f-.72)/.28;f=f*f*(3-2*f);
 P0=PALS[a];P1=PALS[(a+1)%4];for(var k2 in C)C[k2].copy(P0[k2]).lerp(P1[k2],f);
 W.night=(a===2?1-f:0)+(a===1?f:0);
}
W.update=function(dt,scroll,camX){
 W.dayT+=dt;lerpPal();
 // плавная смена изгиба дороги
 CURVE.value.x+=(W.curveTarget.x-CURVE.value.x)*Math.min(1,dt*.35);
 CURVE.value.y+=(W.curveTarget.y-CURVE.value.y)*Math.min(1,dt*.35);
 // небо и свет
 skyU.top.value.copy(C.top);skyU.bot.value.copy(C.bot);scene.fog.color.copy(C.fog);
 hemi.color.copy(C.hemi);hemi.groundColor.copy(C.gnd);sun.color.copy(C.dir);
 sun.intensity=.62-W.night*.3;hemi.intensity=.62-W.night*.15;
 sky.position.copy(W.cam.position);back.position.x=W.cam.position.x*.9;
 starMat.opacity=W.night;moon.material.opacity=W.night;moonGlow.material.opacity=.5*W.night;
 sunM.visible=W.night<.98&&W.map===0;sunM.material.color.copy(C.sun);sunGlow.material.color.copy(C.sun);
 var sunLow=W.map===0?((W.dayT/W.DAY*4)%4):0;sunLow=sunLow<1?0:sunLow<2?(sunLow-1):sunLow>3?1-(sunLow-3):1;
 sunM.position.set(110,95-sunLow*75,-380);
 for(var i=0;i<clouds.length;i++){var cl=clouds[i];cl.position.x+=cl.userData.v*dt;if(cl.position.x>320)cl.position.x=-320;}
 cloudMat.color.copy(C.cloud);cloudMat.emissive.copy(C.cloud);
 mtnMat[0].color.copy(C.mtn).lerp(C.bot,.25);mtnMat[1].color.copy(C.mtn2).lerp(C.bot,.12);
 hillMat.color.copy(C.hill).lerp(C.fog,.3);snowMat.color.setRGB(1,1,1).lerp(C.bot,.15+W.night*.4);
 roadMats.gA.color.copy(C.gA);roadMats.gB.color.copy(C.gB);roadMats.rA.color.copy(C.rA);roadMats.rB.color.copy(C.rB);roadMats.ed.color.copy(C.ed);
 var lit=W.map===1?1:Math.max(0,W.night*1.4-.2);haloM.opacity=.35*lit;bulbM.color.setRGB(1,.95,.72).lerp(tmpC.set('#d8d8d8'),1-lit);
 // дорога
 for(i=0;i<tiles.length;i++){var t=tiles[i];t.position.z+=scroll;if(t.position.z>W.TILE*1.5)t.position.z-=W.NT*W.TILE;}
 // декор
 for(i=decLive.length-1;i>=0;i--){var o=decLive[i];o.position.z+=scroll;if(o.position.z>12){o.visible=false;decLive.splice(i,1);}}
 decAcc+=scroll;while(decAcc>=W.decGap){decAcc-=W.decGap;placeDec(-W.FAR-decAcc);if(rnd()<.55)placeDec(-W.FAR-decAcc-rnd()*3);}
 W.fx.update(dt,scroll);W.fxBig.update(dt,scroll);
};
W.render=function(){R.render(scene,W.cam);};
W.resize();
W.setMap(0);
})();
