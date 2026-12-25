/* Готовые 3D-герои (Kenney, CC0): модель и текстуры в js/models/pro.js.
   Если модель не загрузилась — виден запасной герой из hero.js. */
(function(){
'use strict';
if(!Z.W.ok||!Z.Hero)return;
var T=THREE,W=Z.W,PI=Math.PI,Old=Z.Hero;
Z.MODELS={};

// hat3d — головной убор, back — что за спиной, locks — причёска (back1, back2 — косы сзади, front2 — спереди, loose — распущенные); gear — цвет убора.
// wear — одежда ниже пояса: dress — платье с двойным подолом, tails — полы чапана, armor — доспех; c, hem — цвета, y — где кончается.
// coat/hat/pants — цвета кружка в меню; порядок, цены — Z.SKINS, названия — Z.TX.skinName
var LIST=[
 [{id:'bp0',set:'pro',m:'medium',t:'skater-masculine',hat3d:'takiya',gear:'#c8302a',coat:'#16939c',hat:'#c8302a',wear:{k:'tails',c:'#16939c',hem:'#0f6d78',y:.98}},
  {id:'bp1',set:'pro',m:'medium',t:'traveler',hat3d:'kalpak',gear:'#f7f0df',hair:'#6b3a20',back:'pack',coat:'#c98b3c',hat:'#f7f0df',wear:{k:'tails',c:'#c98b3c',hem:'#8f5d24',y:.9}},
  {id:'bk1',set:'pro',m:'medium',t:'eagle',hat3d:'tymaq',gear:'#2f7d5b',fur:'#c98a4a',back:'eagle',coat:'#7a4a26',hat:'#2f7d5b',wear:{k:'tails',c:'#7a4a26',hem:'#54301a',fur:'#e9b878',y:.84}},
  {id:'bk2',set:'pro',m:'medium',t:'warrior',hat3d:'helmet',gear:'#8f9db3',mail:'#6b7890',plume:'#c8302a',back:'shield',coat:'#8f9db3',hat:'#a32a2a',wear:{k:'armor',c:'#7a1f1f',hem:'#5c1414',y:.92}},
  {id:'bk3',set:'pro',m:'medium',t:'khan',hat3d:'crown',gear:'#4b2a8c',fur:'#fffaf0',back:'cape',coat:'#4b2a8c',hat:'#ffd35a',wear:{k:'tails',c:'#4b2a8c',hem:'#331a66',fur:'#fffaf0',y:.66}}],
 [{id:'gp0',set:'pro',m:'medium',t:'skater-feminine',hat3d:'takiya',gear:'#9a1f42',uki:true,locks:'back1',coat:'#9a1f42',pants:'#ffd35a',wear:{k:'dress',c:'#9a1f42',hem:'#fff6e4',orn:'#c8302a',y:.42}},
  {id:'gk1',set:'pro',m:'medium',t:'dombra',hat3d:'takiya',gear:'#1f8a8a',uki:true,locks:'front2',hair:'#4a2416',back:'dombra',coat:'#e2762b',pants:'#1f8a8a',wear:{k:'dress',c:'#e2762b',hem:'#1f8a8a',y:.42}},
  {id:'gk2',set:'pro',m:'medium',t:'swan',hat3d:'borik',gear:'#4fa8dc',fur:'#ffffff',uki:true,locks:'back2',coat:'#f7fbff',pants:'#4fa8dc',wear:{k:'dress',c:'#f7fbff',hem:'#4fa8dc',gold:'#4fa8dc',orn:'#ffffff',y:.42}},
  {id:'gk3',set:'pro',m:'medium',t:'tulip',hat3d:'wreath',gear:'#4f9f45',locks:'loose',hair:'#4a2314',coat:'#e8437f',pants:'#4f9f45',wear:{k:'dress',c:'#e8437f',hem:'#ffd3e2',orn:'#e8437f',y:.42}},
  {id:'gk4',set:'pro',m:'medium',t:'princess',hat3d:'saukele',gear:'#c8302a',fur:'#fffaf0',locks:'front2',coat:'#138a72',pants:'#ffd35a',wear:{k:'dress',c:'#138a72',hem:'#fffaf0',orn:'#c8302a',y:.42}}]
];
function model(h,i){var id=Z.SKINS[h][i].id;return LIST[h].filter(function(d){return d.id===id;})[0];}
Z.SKIN_COL=Z.SKINS.map(function(l,h){return l.map(function(s,i){return model(h,i);});});

var HEIGHT={pro:1.9};
// режим игры → анимация модели
var CLIPS={pro:{idle:'idle',run:'run',jump:'jump',slide:'crouch',hurt:'jump',dead:'death',win:'jump',wave:'idle'}};
var ONCE={jump:1,crouch:1,death:1};

/* --- Загрузка: набор (script) → модель (GLB) → текстура --- */
var sets={},models={},texs={};
function loadSet(n){return sets[n]||(sets[n]=new Promise(function(ok,bad){
 var s=document.createElement('script');s.src='js/models/'+n+'.js';
 s.onload=function(){if(Z.MODELS[n])ok(Z.MODELS[n]);else bad(new Error('empty '+n));};
 s.onerror=function(){delete sets[n];bad(new Error('no '+n));};
 document.head.appendChild(s);}));}
function texture(set,n){var k=set+n;if(texs[k])return texs[k];
 var t=new T.Texture(),im=new Image();t.flipY=false;t.anisotropy=W.R.capabilities.getMaxAnisotropy();
 texs[k]=new Promise(function(ok,bad){im.onload=function(){t.image=im;t.needsUpdate=true;ok(t);};im.onerror=function(){bad(new Error('tex '+n));};});
 im.src=Z.MODELS[set].tex[n];return texs[k];}
function bytes(b64){var s=atob(b64),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer;}
// у каждого героя свой экземпляр модели
function loadModel(kind,d){var k=kind+d.set+d.m;return models[k]||(models[k]=loadSet(d.set).then(function(s){
 return new Promise(function(ok,bad){new T.GLTFLoader().parse(bytes(s.glb[d.m]),'',function(g){var m=build(g,d);if(m.gear)m.gear.init(LIST[kind]);LIST[kind].forEach(function(s){if(s.wear)(m.wears[s.id]=new Wear(m.obj,s.wear)).mesh.visible=false;});ok(m);},bad);});}));}

// Свет героев: чуть светлее в тени и мягкий контур по краю, чтобы герой не сливался с дорогой.
// eyes — у материала тела есть веки: uLid — насколько закрыты, uEyeR — высота глаза
function lit(m,eyes){
 var bend=m.onBeforeCompile,u=eyes?{uLid:{value:0},uEyeR:{value:13},uGown:{value:0},uArms:{value:0}}:null;
 m.onBeforeCompile=function(sh){bend(sh);var f=sh.fragmentShader;
  f=f.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
   'float rimK=1.0-saturate(dot(normalize(vViewPosition),normal));\noutgoingLight+=diffuseColor.rgb*(.13+.6*rimK*rimK*rimK)+vec3(.09,.085,.07)*rimK*rimK*rimK;\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );');
  if(m.side===T.DoubleSide)f=f.replace('#include <map_fragment>','#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb*=.6;');
  if(eyes){sh.uniforms.uLid=u.uLid;sh.uniforms.uEyeR=u.uEyeR;sh.uniforms.uGown=u.uGown;sh.uniforms.uArms=u.uArms;
   f='uniform float uLid;uniform float uEyeR;uniform float uGown;uniform float uArms;\n'+f.replace('#include <map_fragment>','#include <map_fragment>\n'+
    // вид глазами героя: из всего тела остаются рукава и кисти
    'if(uArms>.5){vec2 q=vUv*1024.0;bool arm=(q.y>640.0&&q.y<830.0&&q.x<625.0&&abs(q.x-321.0)>123.0)||(q.x>827.0&&q.y>130.0&&q.y<522.0)||(q.x>640.0&&q.y>=522.0&&q.y<768.0);if(!arm)discard;}\n'+
    // ноги под платьем не рисуем: сквозь ткань они не вылезут
    'if(uGown>.5&&vUv.x*1024.0>624.0&&vUv.y*1024.0>770.0&&vUv.y*1024.0<950.0)discard;\n'+
    'if(uLid>.01){vec2 e=vUv*1024.0-vec2(322.0,220.5);e.x=abs(e.x)-35.0;if(abs(e.x)<14.0&&abs(e.y)<uEyeR+2.0&&length(e/vec2(12.5,uEyeR))<1.0){\n'+
    'float ly=mix(-uEyeR,uEyeR*.45-e.x*e.x*.035,uLid);if(e.y<ly)diffuseColor.rgb=vec3(.957,.578,.455);if(abs(e.y-ly)<1.7)diffuseColor.rgb=vec3(.15,.09,.08);else if(uLid>.9)diffuseColor.rgb=vec3(.957,.578,.455);}}');}
  sh.fragmentShader=f;};
 var key='hero'+(eyes?'E':'')+(m.side===T.DoubleSide?'D':'');m.customProgramCacheKey=function(){return key;};
 if(eyes)m.userData.u=u;return m;
}
var HM={};
function hmat(c){return HM[c]||(HM[c]=lit(W.curved(new T.MeshPhongMaterial({color:c,shininess:c==='#ffd35a'?60:10,specular:c==='#ffd35a'?0x8a6a20:0x141414}))));}

/* --- Одежда ниже пояса: ткань каждый кадр огибает бёдра, поэтому ноги её не протыкают --- */
function wearTex(w,arc){
 var gold=w.gold||'#ffd35a',H=256,WD=1024;
 return W.canvasTex(WD,H,function(g){
  function horns(x,y,s,col,lw){g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x,y-s*.9);g.stroke();
   [-1,1].forEach(function(k){g.beginPath();for(var i=0;i<=14;i++){var t=i/14,a=PI-t*PI*1.6,q=s*(.42-.2*t);g[i?'lineTo':'moveTo'](x+k*(s*.42+q*Math.cos(a)),y-s-q*Math.sin(a));}g.stroke();});}
  function row(n,y,s,col,lw,off){for(var i=0;i<n;i++)horns((i+(off||.5))*WD/n,y,s,col,lw);}
  g.fillStyle=w.c;g.fillRect(0,0,WD,H);
  if(w.k==='dress'){
   row(8,150,30,gold,6);
   // вышивка от ворота продолжается до оборки (перёд — края рисунка)
   g.fillStyle=gold;g.fillRect(0,0,9,176);g.fillRect(WD-9,0,9,176);g.fillRect(36,0,4,176);g.fillRect(WD-40,0,4,176);g.fillRect(0,0,WD,9);
   for(var v=14;v<170;v+=26)[24,WD-24].forEach(function(x){g.beginPath();g.arc(x,v,5,0,7);g.fill();});
   g.fillStyle=w.hem;g.fillRect(0,180,WD,H-180);g.fillStyle=gold;g.fillRect(0,176,WD,7);g.fillRect(0,H-7,WD,7);
   row(16,243,22,w.orn||gold,5);
  }else if(w.k==='armor'){
   for(var y=0;y<5;y++)for(var x=-1;x<33;x++){var X=(x+(y%2)/2)*32,Y=y*34;g.fillStyle='#55627a';g.fillRect(X,Y,31,38);g.fillStyle='#aebbd0';g.beginPath();g.moveTo(X+2,Y);g.lineTo(X+30,Y);g.lineTo(X+30,Y+20);g.lineTo(X+16,Y+34);g.lineTo(X+2,Y+20);g.fill();g.fillStyle='#55627a';g.fillRect(X+13,Y+9,6,6);}
   g.fillStyle=w.c;g.fillRect(0,176,WD,H);g.fillStyle=gold;g.fillRect(0,172,WD,8);g.fillRect(0,H-9,WD,9);row(16,236,22,gold,5);
  }else{
   row(9,140,34,gold,7,.5);
   g.fillStyle=w.hem;g.fillRect(0,186,WD,H);g.fillStyle=gold;g.fillRect(0,182,WD,7);row(16,234,22,gold,5);
   if(w.fur){g.fillStyle=w.fur;g.fillRect(0,H-26,WD,26);g.fillRect(0,0,34,H);g.fillRect(WD-34,0,34,H);}
   else{g.fillStyle=gold;g.fillRect(0,H-9,WD,9);g.fillRect(0,0,12,H);g.fillRect(WD-12,0,12,H);}
  }
  // складки и тень под поясом
  for(var i=0;i<32;i++)for(var j=0;j<4;j++){var y0=w.k==='dress'?[30,62,94,126][j]:0,x0=i*32;if(j&&w.k!=='dress')break;var l=g.createLinearGradient(x0,0,x0+32,0);l.addColorStop(0,'rgba(30,10,40,'+(w.k==='dress'?.05:.17)+')');l.addColorStop(.5,'rgba(255,255,255,'+(w.k==='dress'?.02:.07)+')');l.addColorStop(1,'rgba(30,10,40,'+(w.k==='dress'?.05:.17)+')');g.fillStyle=l;g.fillRect(x0,y0,32,H-y0);}
  var sh=g.createLinearGradient(0,0,0,70);sh.addColorStop(0,w.k==='dress'?'rgba(30,10,40,0)':'rgba(30,10,40,.4)');sh.addColorStop(1,'rgba(30,10,40,0)');g.fillStyle=sh;g.fillRect(0,0,WD,70);
  if(w.k==='dress'){sh=g.createLinearGradient(0,183,0,212);sh.addColorStop(0,'rgba(40,10,50,.32)');sh.addColorStop(1,'rgba(40,10,50,0)');g.fillStyle=sh;g.fillRect(0,183,WD,29);}
 });}
var COLS=36,ROWS=9,TOP=1.45,HIPY=1.3,THIGH=.525;
function Wear(obj,w){
 var hips=obj.getObjectByName('Hips'),legs=[['LeftUpLeg','LeftLeg','LeftFoot'],['RightUpLeg','RightLeg','RightFoot']].map(function(l){return l.map(function(n){return obj.getObjectByName(n);});});
 var closed=w.k==='dress',top=closed?1.66:TOP,geo=new T.PlaneGeometry(1,1,COLS,ROWS),pos=geo.attributes.position,nor=geo.attributes.normal,uv=geo.attributes.uv;
 var tex=wearTex(w);tex.wrapS=T.RepeatWrapping;
 var me=new T.Mesh(geo,lit(W.curved(new T.MeshPhongMaterial({map:tex,shininess:12,specular:0x181818,side:T.DoubleSide}))));me.frustumCulled=false;
 obj.updateMatrixWorld(true);
 var inv=new T.Matrix4().copy(obj.matrixWorld).invert().multiply(hips.matrixWorld);          // из костей таза в исходную позу модели
 obj.add(me);hips.attach(me);
 var A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),m1=new T.Matrix4(),DOWN=new T.Vector3(0,-1,0),L=[{c:new T.Vector3(),q:new T.Quaternion(),v:new T.Vector3()},{c:new T.Vector3(),q:new T.Quaternion(),v:new T.Vector3()}],wind=0,tm=Math.random()*9,len=[];
 this.mesh=me;
 this.update=function(dt,run,air){
  if(!me.visible)return;
  tm+=dt;wind+=((run?1:air?.6:0)-wind)*Math.min(1,dt*6);
  legs.forEach(function(l,k){l[0].updateMatrix();l[1].updateMatrix();
   A.copy(l[0].position);B.copy(l[1].position).applyMatrix4(l[0].matrix);C.copy(l[2].position).applyMatrix4(m1.multiplyMatrices(l[0].matrix,l[1].matrix));
   A.applyMatrix4(inv);B.applyMatrix4(inv);C.applyMatrix4(inv);var o=L[k];o.a=o.a||new T.Vector3();o.b=o.b||new T.Vector3();o.d=o.d||new T.Vector3();o.e=o.e||new T.Vector3();
   o.a.copy(A);o.b.copy(B);o.d.subVectors(B,A).normalize();o.e.subVectors(C,B).normalize();if(!closed)o.e.multiplyScalar(.4).addScaledVector(o.d,.6).normalize();});
  for(var r=0,n=0;r<=ROWS;r++){
   var t=r/ROWS,y=top-(top-w.y)*t,s0=Math.max(0,HIPY-y),fl=closed?.24*t:.09*t,rx=(closed?.342:.375)+fl,rz=(closed?.262:.285)+fl,lw=closed?Math.min(1,Math.max(0,(t-.1)/.3)):Math.min(1,t*12),open=closed?0:.1+.34*t;
   for(var k=0;k<2;k++){var o=L[k],s=s0;
    // голень отведена назад — подол тянется до щиколотки и закрывает её
    if(closed)s+=.34*t*t*Math.min(1,Math.max(0,-o.e.z*1.6));
    if(s<=THIGH)o.c.copy(o.a).addScaledVector(o.d,s);else o.c.copy(o.b).addScaledVector(o.e,s-THIGH);if(y>HIPY)o.c.y=y;
    if(closed){var kn=Math.min(1,Math.max(0,(s-THIGH+.14)/.28)),up=Math.min(1,s/.25);A.copy(o.d).lerp(o.e,kn).lerp(DOWN,1-up).normalize();o.q.setFromUnitVectors(DOWN,A);}}
   var R=closed?.24:.262+.02*t,bz=.055-wind*.1*t*t;
   for(var q=0;q<=COLS;q++,n++){
    // u=0 — спереди слева направо; у чапана спереди разрез
    var a=PI+(q/COLS-.5)*2*(PI-open)+PI,ux=Math.sin(a+PI),uz=Math.cos(a+PI),h0=Math.sqrt(rx*rx*ux*ux+rz*rz*uz*uz)+bz*uz,
     h1=L[0].c.x*ux+L[0].c.z*uz+R,h2=L[1].c.x*ux+L[1].c.z*uz+R,m=Math.max(h0,h1,h2),
     w0=Math.exp((h0-m)*30),w1=Math.exp((h1-m)*30)*lw*lw*(3-2*lw),w2=Math.exp((h2-m)*30)*lw*lw*(3-2*lw),W_=w0+w1+w2,e=h0-bz*uz;
    w0/=W_;w1/=W_;w2/=W_;
    var wave=closed?.034*Math.max(0,t-.35)*Math.sin(a*11)*1.5:0;wave+=.02*t*Math.sin(a*3+tm*(run?9:2.2))*(.35+wind);
    var v0=L[0].v.set(ux,0,uz),v1=L[1].v.set(ux,0,uz);if(closed){v0.applyQuaternion(L[0].q);v1.applyQuaternion(L[1].q);}
    pos.setXYZ(n,w0*rx*rx*ux/e+w1*(L[0].c.x+R*v0.x)+w2*(L[1].c.x+R*v1.x)+ux*wave,
     w0*y+w1*(L[0].c.y+R*v0.y)+w2*(L[1].c.y+R*v1.y),
     w0*(bz+rz*rz*uz/e)+w1*(L[0].c.z+R*v0.z)+w2*(L[1].c.z+R*v1.z)+uz*wave);
   }}
  // рисунок ложится по длине ткани от середины переда, поэтому вышивка не растягивается
  if(closed){for(r=0;r<=ROWS;r++){var st=r*(COLS+1),x0=0,sum=0;len[0]=0;
    for(q=1;q<=COLS;q++){var i1=st+q,i0=i1-1,dx=pos.getX(i1)-pos.getX(i0),dy=pos.getY(i1)-pos.getY(i0),dz=pos.getZ(i1)-pos.getZ(i0);len[q]=sum+=Math.sqrt(dx*dx+dy*dy+dz*dz);}
    for(q=-COLS/4;q<COLS/4;q++){var j0=(q+COLS)%COLS,xa=pos.getX(st+j0),xb=pos.getX(st+j0+1);
     if(xa<=0&&xb>0){x0=len[j0]+(len[j0+1]-len[j0])*xa/(xa-xb)-(q<0?sum:0);break;}}
    for(q=0;q<=COLS;q++)uv.setX(st+q,(len[q]-x0)/sum);}
   uv.needsUpdate=true;}
  pos.needsUpdate=true;geo.computeVertexNormals();
  if(closed)for(r=0;r<=ROWS;r++){var i0=r*(COLS+1),i1=i0+COLS;A.set(nor.getX(i0)+nor.getX(i1),nor.getY(i0)+nor.getY(i1),nor.getZ(i0)+nor.getZ(i1)).normalize();nor.setXYZ(i0,A.x,A.y,A.z);nor.setXYZ(i1,A.x,A.y,A.z);}
  nor.needsUpdate=true;
 };
}

function build(g,d){
 var obj=g.scene,mat=lit(W.curved(new T.MeshPhongMaterial({shininess:14,specular:0x1c1c1c,skinning:true,vertexColors:true})),true);
 var box=new T.Box3();
 obj.updateMatrixWorld(true);
 obj.traverse(function(o){if(o.isMesh){o.material=mat;o.frustumCulled=false;   // мир изгибается в шейдере
  // тени из Blender: в тени кожа и ткань теплеют, а не чернеют
  var q=o.geometry,n=q.attributes.position.count,s=Z.HEROSHADE?new Uint8Array(bytes(Z.HEROSHADE)):null,c=new Float32Array(n*3);
  for(var i=0;i<n;i++){var k=s&&s.length===n?s[i]/255:1;c[i*3]=.62+.38*k;c[i*3+1]=.5+.5*k;c[i*3+2]=.54+.46*k;}
  q.setAttribute('color',new T.BufferAttribute(c,3));
  o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox);}});
 var h=HEIGHT[d.set],sc=h/box.max.y,mix=new T.AnimationMixer(obj),acts={};
 g.animations.forEach(function(c){var a=mix.clipAction(c);if(ONCE[c.name]){a.setLoop(T.LoopOnce);a.clampWhenFinished=true;}acts[c.name]=a;});
 // точки касания земли: голова, ступни, колени, таз, кисти (координаты — в исходной позе)
 var touch=[['Head',0,3.77,0],['Head',0,3.4,.5],['Head',0,3.4,-.55],['Head',0,2.75,.4],['Head',.45,3.3,0],['Head',-.45,3.3,0],['Hips',0,1.4,-.27],['Chest',0,2.4,-.25]];
 [['Left',1],['Right',-1]].forEach(function(s){touch.push([s[0]+'Toes',s[1]*.36,.0,.29],[s[0]+'Toes',s[1]*.36,.19,.29],[s[0]+'Foot',s[1]*.35,0,-.26],[s[0]+'Leg',s[1]*.26,.8,.13],[s[0]+'Hand',s[1]*1.7,2.18,0],[s[0]+'ForeArm',s[1]*.8,2.2,-.12]);});
 touch=touch.map(function(p){var o=new T.Object3D(),bn=obj.getObjectByName(p[0]);o.position.set(p[1],p[2],p[3]);obj.add(o);o.updateMatrixWorld(true);if(bn)bn.attach(o);return o;});
 // центр кувырка — середина роста
 var pivot=new T.Group(),hold=new T.Group();pivot.position.y=h/2;hold.position.y=-h/2;hold.scale.setScalar(sc);
 hold.add(obj);pivot.add(hold);
 return{pivot:pivot,mat:mat,mix:mix,acts:acts,h:h,map:CLIPS[d.set],cur:null,obj:obj,wears:{},wear:null,blink:2,touch:touch,gear:gear(obj)};
}
// Головные уборы, косы и вещи за спиной. Размеры — в единицах модели (рост 3.77), лицо смотрит в +z
function gear(obj){
 var head=obj.getObjectByName('Head'),chest=obj.getObjectByName('UpperChest'),sets={};if(!head||!chest)return null;
 function mesh(p,g,m,x,y,z){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);o.frustumCulled=false;p.add(o);return o;}
 function ball(p,m,x,y,z,rx,ry,rz){var o=mesh(p,gBall,m,x,y,z);o.scale.set(rx,ry,rz);return o;}
 function cyl(p,rt,rb,h,y,m,open){return mesh(p,new T.CylinderGeometry(rt,rb,h,28,1,!!open),m,0,y,0);}
 function lathe(p,pts,m){return mesh(p,new T.LatheGeometry(pts.map(function(a){return new T.Vector2(a[0],a[1]);}),28),m);}
 // меховой обод: тор с неровной поверхностью
 function fur(p,col,r,tube,y){var g=new T.TorusGeometry(r,tube,10,40),a=g.attributes.position,uv=g.attributes.uv;
  for(var i=0;i<a.count;i++){var u=uv.getX(i)*PI*2,v=uv.getY(i)*PI*2,k=tube*.13*(Math.sin(u*20)+Math.sin(v*4+u*10))/2,cv=Math.cos(v);
   a.setXYZ(i,a.getX(i)+Math.cos(u)*cv*k,a.getY(i)+Math.sin(u)*cv*k,a.getZ(i)+Math.sin(v)*k);}
  g.computeVertexNormals();var o=mesh(p,g,hmat(col),0,y,0);o.rotation.x=PI/2;return o;}
 function painted(name,col,side){var m=lit(W.curved(new T.MeshPhongMaterial({color:'#ffffff',shininess:14,specular:0x1c1c1c,side:side||T.FrontSide})));
  texture('pro',name).then(function(t){m.map=t;m.needsUpdate=true;}).catch(function(){m.color.set(col);});return m;}
 // назатыльник: полоса вокруг затылка
 function nape(p,m,r0,r1,h,y,arc){m.side=T.DoubleSide;return mesh(p,new T.CylinderGeometry(r0,r1,h,24,1,true,PI-arc/2,arc),m,0,y,0);}
 // ткань: верхний край на оси, слегка выгнута, книзу шире
 function cloth(name,col,w0,w1,h){var g=new T.PlaneGeometry(1,1,10,6),a=g.attributes.position,uv=g.attributes.uv;
  for(var i=0;i<a.count;i++){var x=a.getX(i)*2,q=.5-a.getY(i);
   a.setXYZ(i,x*(w0+(w1-w0)*q)/2,-q*h,x*x*.16-q*q*.1+Math.sin(x*7)*.025*q);uv.setY(i,1-uv.getY(i));}
  g.computeVertexNormals();return new T.Mesh(g,painted(name,col,T.DoubleSide));}
 // тюльпан: чашечка из лепестков
 function tulip(p,col,x,y,z,s){var o=new T.Group();o.position.set(x,y,z);o.scale.setScalar(s);p.add(o);var m=hmat(col);
  for(var i=0;i<3;i++){var a=i*PI*2/3,b=ball(o,m,Math.sin(a)*.045,.06,Math.cos(a)*.045,.065,.12,.065);b.rotation.set(Math.cos(a)*.18,0,-Math.sin(a)*.18);}return o;}
 // Длинные волосы: объём вокруг лица и затылка, затем косы или распущенные пряди
 function hairdo(g,d,gold,swing){
  var hair=hmat(d.hair||'#281814'),red=hmat('#c8302a'),arc=PI*1.42,i;hair.side=T.DoubleSide;
  var cap=mesh(g,new T.LatheGeometry([[.3,3.74],[.445,3.62],[.475,3.4],[.485,3.1],[.47,2.86],[.41,2.66],[.3,2.58]].map(function(a){return new T.Vector2(a[0],a[1]);}),28,PI-arc/2,arc),hair,0,0,-.02);
  cap.scale.z=1.13;
  [-1,1].forEach(function(s){ball(g,hair,s*.4,3.02,.27,.075,.42,.1).rotation.z=s*.06;});
  function braid(x,n,at,w,k){var br=new T.Group(),p;br.position.set(x,2.9,at(0));g.add(br);
   for(i=0;i<n;i++)ball(br,hair,(i%2?1:-1)*.024,-.03-i*.12,at(i/n)-at(0),(.15-i*.005)*w,.1,(.13-i*.004)*w);
   p=at(1)-at(0);ball(br,gold,0,-n*.12,p,.1*w,.05,.1*w);ball(br,red,0,-.13-n*.12,p,.08*w,.12,.075*w);swing.push({o:br,k:k,x:0});}
  if(d.locks==='back1')braid(0,12,function(){return -.55;},1.15,1);
  else if(d.locks==='back2')[-.25,.25].forEach(function(x){braid(x,12,function(){return -.5;},.95,1);});
  else if(d.locks==='front2')[-.37,.37].forEach(function(x){braid(x,9,function(t){return .2+.22*Math.sin(Math.min(1,t*2.2)*PI/2);},.85,.08);});
  else{var l=new T.Group();l.position.set(0,2.95,-.42);g.add(l);
   [[0,1.0,.2],[-.17,.93,.19],[.17,.93,.19],[-.32,.78,.16],[.32,.78,.16]].forEach(function(a){ball(l,hair,a[0],-a[1]*.62,-.06+Math.abs(a[0])*.3,a[2],a[1]*.8,.14);});
   [[-.2,-.35,'#ffd35a'],[.16,-.6,'#ff6a9a'],[-.08,-.9,'#ffffff'],[.24,-.2,'#ff5a4a']].forEach(function(f){
    for(var q=0;q<5;q++)ball(l,hmat(f[2]),f[0]+Math.sin(q*1.257)*.05,f[1]+Math.cos(q*1.257)*.05,-.21,.034,.034,.02);ball(l,gold,f[0],f[1],-.23,.025,.025,.02);});
   swing.push({o:l,k:.7,x:.04});}
 }
 var HATS={
  // венок из тюльпанов
  wreath:function(hat,d){var leaf=hmat(d.gear),r=mesh(hat,new T.TorusGeometry(.48,.05,8,32),leaf,0,.05,0),c=['#ff4a5a','#ffd35a','#ff7fb0','#ffffff'];r.rotation.x=PI/2;
   for(var i=0;i<12;i++){var a=i*PI/6,x=Math.sin(a)*.5,z=Math.cos(a)*.5,t=tulip(hat,c[i%4],x,.07,z,i%2?1.05:1.35);t.rotation.set(Math.cos(a)*.45,0,-Math.sin(a)*.45);
    var b=ball(hat,leaf,Math.sin(a+.26)*.52,.05,Math.cos(a+.26)*.52,.05,.1,.05);b.rotation.set(Math.cos(a)*.8,0,-Math.sin(a)*.8);}return 0;},
  takiya:function(hat,d,gold){
   var band=cyl(hat,.462,.49,.25,.125,painted('hat-'+d.t,d.gear),true),uv=band.geometry.attributes.uv;      // flipY=false: переворачиваем узор
   for(var i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
   cyl(hat,.25,.462,.09,.295,hmat(d.gear));cyl(hat,.09,.11,.03,.35,gold);return .38;},
  // бөрік: меховой обод и круглый бархатный верх
  // айыр қалпақ: белый войлок, тёмные отвороты и вышивка
  kalpak:function(hat,d,gold){lathe(hat,[[.45,.05],[.45,.2],[.36,.46],[.2,.68],[.07,.78],[0,.8]],hmat(d.gear));
   var br=lathe(hat,[[.455,.02],[.53,.06],[.585,.2],[.56,.21],[.5,.1],[.455,.09]],hmat('#4a2a1c'));br.scale.z=1.04;
   for(var i=0;i<4;i++){var a=PI/4+i*PI/2;[[.43,.27,.055],[.375,.42,.045],[.29,.55,.038]].forEach(function(p){ball(hat,hmat('#c8302a'),Math.sin(a)*p[0],p[1],Math.cos(a)*p[0],p[2],p[2]*1.4,p[2]);});}
   ball(hat,hmat('#c8302a'),0,.82,0,.06,.07,.06);return 0;},
  borik:function(hat,d,gold){lathe(hat,[[.47,.05],[.47,.22],[.4,.38],[.24,.49],[0,.53]],hmat(d.gear));fur(hat,d.fur,.47,.12,.06);
   for(var i=0;i<4;i++){var o=mesh(hat,new T.TorusGeometry(.47,.014,6,20,PI/2),gold,0,.05,0);o.scale.y=1.02;o.rotation.y=i*PI/2;}return .55;},
  // тымақ: меховой, с ушами и назатыльником
  tymaq:function(hat,d,gold){lathe(hat,[[.47,.05],[.46,.24],[.36,.42],[.2,.54],[0,.6]],hmat(d.gear));fur(hat,d.fur,.47,.135,.08);
   var m=hmat(d.fur);[-1,1].forEach(function(s){ball(hat,m,s*.47,-.2,-.05,.075,.27,.19);});nape(hat,hmat(d.fur),.49,.53,.42,-.17,PI);
   ball(hat,gold,0,.6,0,.06,.05,.06);return .6;},
  // дулыға: шлем со шпилем и конским волосом
  helmet:function(hat,d,gold){lathe(hat,[[.5,-.02],[.5,.12],[.45,.3],[.3,.5],[.12,.64],[.05,.72],[0,.8]],hmat(d.gear));
   lathe(hat,[[.5,-.03],[.525,-.03],[.525,.08],[.5,.08]],gold);
   for(var i=0;i<8;i++){var a=i*PI/4;ball(hat,gold,Math.sin(a)*.485,.17,Math.cos(a)*.485,.03,.03,.03);}
   ball(hat,gold,0,.74,0,.07,.05,.07);
   var g=new T.Group(),m=hmat(d.plume);g.position.y=.8;hat.add(g);ball(g,m,0,.08,-.02,.07,.12,.07);ball(g,m,0,.1,-.14,.08,.07,.13);ball(g,m,0,.0,-.27,.065,.13,.07);ball(g,m,0,-.16,-.31,.045,.13,.05);
   nape(hat,hmat(d.mail),.495,.55,.42,-.2,PI*1.15);nape(hat,gold,.55,.555,.04,-.42,PI*1.15);return 0;},
  // ханский мұрақ: мех, бархат и золотые зубцы
  crown:function(hat,d,gold){lathe(hat,[[.45,.05],[.47,.3],[.4,.5],[.22,.62],[0,.66]],hmat(d.gear));fur(hat,d.fur,.47,.12,.04);
   for(var i=0;i<8;i++){var a=i*PI/4,o=mesh(hat,new T.ConeGeometry(.1,.34,4),gold,Math.sin(a)*.475,.3,Math.cos(a)*.475);o.rotation.y=a;o.scale.z=.35;
    ball(hat,hmat(i%2?'#c8302a':'#1fa877'),Math.sin(a)*.505,.25,Math.cos(a)*.505,.032,.04,.032);}
   ball(hat,gold,0,.68,0,.08,.08,.08);ball(hat,hmat('#c8302a'),0,.79,0,.05,.06,.05);return 0;},
  // сәукеле: высокий конус, подвески у лица и фата сзади
  saukele:function(hat,d,gold,swing){lathe(hat,[[.46,.05],[.4,.3],[.27,.68],[.2,.9],[.12,.96],[0,.98]],hmat(d.gear));fur(hat,d.fur,.47,.1,.04);
   [[.418,.24],[.32,.54],[.225,.83]].forEach(function(r){lathe(hat,[[r[0]-.005,r[1]-.03],[r[0]+.014,r[1]-.03],[r[0]-.004,r[1]+.03],[r[0]-.03,r[1]+.03]],gold);});
   for(var i=0;i<8;i++){var a=i*PI/4;ball(hat,hmat(i%2?'#ffffff':'#2fb59a'),Math.sin(a)*.385,.38,Math.cos(a)*.385,.036,.045,.036);}
   ball(hat,gold,0,1.0,0,.06,.06,.06);
   [-1,1].forEach(function(s){for(var k=0;k<5;k++)ball(hat,k%2?hmat('#c8302a'):gold,s*.5,-.12-k*.085,.12,.035,.042,.035);});
   var v=cloth('cape-'+d.t,'#fffaf0',.8,1.15,1.7);v.position.set(0,.06,-.62);v.frustumCulled=false;hat.add(v);swing.push({o:v,k:.55,x:.12});return 0;}
 };
 // ремень через плечо вокруг груди; s — над каким плечом (1 — левое, -1 — правое)
 function strap(g,s,col){var c=new T.CatmullRomCurve3([[.3,2.53,-.01],[.25,2.43,.17],[.11,2.2,.3],[-.07,1.98,.335],[-.23,1.79,.255],[-.325,1.71,.09],[-.255,1.74,-.115],[-.09,1.88,-.195],[.1,2.12,-.215],[.24,2.42,-.16]].map(function(p){return new T.Vector3(p[0]*s,p[1],p[2]);}),true);
  mesh(g,new T.TubeGeometry(c,48,.034,6,true),hmat(col));}
 var BACK={
  // дорожный мешок: кожа, скатанное одеяло и фляга
  pack:function(g,d,gold){var o=new T.Group(),lea=hmat('#8a4a22'),dk=hmat('#5a2d14'),red=hmat('#b3262e');o.position.set(0,1.98,-.4);g.add(o);
   ball(o,lea,0,-.02,0,.34,.36,.2);ball(o,dk,0,.13,-.03,.35,.23,.2);ball(o,lea,0,-.16,-.16,.2,.15,.09);ball(o,gold,0,-.1,-.245,.035,.045,.025);
   var r=mesh(o,new T.CylinderGeometry(.115,.115,.8,16),red,0,.38,-.02);r.rotation.z=PI/2;
   [-1,1].forEach(function(s){var c=mesh(o,new T.CylinderGeometry(.122,.122,.05,16),gold,s*.24,.38,-.02);c.rotation.z=PI/2;ball(o,hmat('#e9dcc0'),s*.4,.38,-.02,.02,.095,.095);
    var b=mesh(g,new T.TorusGeometry(.3,.035,6,18,PI*1.15),dk,s*.2,2.12,.02);b.rotation.y=PI/2;b.rotation.x=0;b.scale.set(1,1.05,1.3);b.rotation.order='YXZ';b.rotation.z=-.25;});
   ball(o,hmat('#1f8a9e'),.38,-.1,.02,.09,.14,.08);ball(o,gold,.38,.05,.02,.035,.035,.035);},
  cape:function(g,d,gold,swing){var c=cloth('cape-'+d.t,d.gear,.8,1.25,1.65);c.position.set(0,2.5,-.27);c.frustumCulled=false;g.add(c);swing.push({o:c,k:.85,x:.06});
   [-1,1].forEach(function(s){ball(g,gold,s*.33,2.49,-.2,.075,.075,.05);});},
  shield:function(g,d,gold){var s=new T.Group();s.position.set(0,2.02,-.36);s.rotation.x=-PI/2-.08;g.add(s);
   lathe(s,[[.5,0],[.46,.05],[.25,.12],[0,.15]],hmat('#a32a2a'));cyl(s,.5,.5,.03,-.015,hmat('#5a2f1a'));
   var r=mesh(s,new T.TorusGeometry(.49,.035,8,32),gold);r.rotation.x=PI/2;r=mesh(s,new T.TorusGeometry(.27,.02,6,28),gold,0,.115,0);r.rotation.x=PI/2;
   ball(s,gold,0,.15,0,.1,.07,.1);for(var i=0;i<6;i++){var a=i*PI/3;ball(s,gold,Math.sin(a)*.38,.085,Math.cos(a)*.38,.035,.03,.035);}},
  // домбыра наискосок: корпус, гриф, струны
  dombra:function(g,d,gold){var o=new T.Group(),wood=hmat('#8a4a22'),top=hmat('#e8b26a'),dark=hmat('#3a1f12');o.position.set(-.13,1.82,-.315);o.rotation.set(.06,0,-.78);o.scale.setScalar(.92);g.add(o);strap(g,1,'#5a2d14');ball(g,gold,.1,2.2,.315,.05,.05,.03);
   ball(o,wood,0,0,0,.33,.42,.12);ball(o,top,0,0,-.035,.29,.38,.1);ball(o,dark,0,.06,-.13,.06,.06,.015);
   var n=mesh(o,new T.BoxGeometry(.085,1.05,.07),wood,0,.85,-.03);for(var i=0;i<6;i++)mesh(o,new T.BoxGeometry(.095,.018,.08),gold,0,.5+i*.14,-.032);
   mesh(o,new T.BoxGeometry(.13,.22,.08),dark,0,1.45,-.03);[-1,1].forEach(function(s){ball(o,gold,s*.1,1.45,-.03,.045,.03,.03);
    mesh(o,new T.BoxGeometry(.008,1.55,.008),hmat('#fffaf0'),s*.02,.6,-.108).rotation.x=.047;});mesh(o,new T.BoxGeometry(.16,.025,.03),dark,0,-.18,-.13);},
  // беркут на плече
  eagle:function(g,d,gold){var o=new T.Group(),br=hmat('#5a3820'),lt=hmat('#a8713a'),ye=hmat('#ffc02e'),bk=hmat('#1d1412');o.position.set(-.53,2.665,.0);o.rotation.y=.25;o.scale.setScalar(.74);g.add(o);
   // кожаный наплечник, за который беркут держится когтями
   var lea=hmat('#8a4a22'),pad=ball(g,lea,-.47,2.42,0,.23,.115,.21);pad.rotation.z=.28;var e=mesh(g,new T.TorusGeometry(.2,.022,6,24),gold,-.485,2.4,0);e.rotation.set(PI/2,.28,0);strap(g,-1,'#5a2d14');
   ball(o,br,0,.1,0,.17,.27,.18).rotation.x=-.2;ball(o,lt,0,.13,.08,.12,.2,.12);ball(o,lt,0,.42,.06,.125,.125,.135);
   var b=mesh(o,new T.ConeGeometry(.05,.14,8),ye,0,.4,.22);b.rotation.x=PI/2+.5;
   [-1,1].forEach(function(s){var w=ball(o,br,s*.17,.08,-.06,.055,.3,.17);w.rotation.x=.25;ball(o,bk,s*.085,.45,.14,.025,.028,.025);ball(o,ye,s*.07,-.17,.05,.045,.05,.07);for(var c=-1;c<2;c++)ball(o,bk,s*.07+c*.035,-.2,.13,.014,.03,.035);});
   var t=mesh(o,new T.BoxGeometry(.18,.32,.05),br,0,-.24,-.2);t.rotation.x=.35;}
 };
 function make(d){
  var g=new T.Group(),b=new T.Group(),hat=new T.Group(),gold=hmat('#ffd35a'),swing=[],i;
  hat.position.set(0,3.5,-.02);hat.scale.z=1.13;hat.rotation.x=-.08;g.add(hat);
  var top=HATS[d.hat3d](hat,d,gold,swing);
  if(d.uki){var white=hmat('#fffaf0');ball(hat,gold,0,top,0,.06,.05,.06);
   [[0,.09,0,.07,.11],[.05,.2,.01,.06,.12],[-.05,.24,0,.055,.12],[.01,.37,0,.045,.12]].forEach(function(u){ball(hat,white,u[0],top+u[1],u[2],u[3],u[4],u[3]);});}
  if(d.locks)hairdo(g,d,gold,swing);
  if(d.back)BACK[d.back](b,d,gold,swing);
  obj.add(g);obj.add(b);obj.updateMatrixWorld(true);
  var tip=new T.Object3D();tip.position.set(0,obj.worldToLocal(new T.Box3().setFromObject(hat).max.clone()).y,0);g.add(tip);      // верх шапки
  head.attach(g);chest.attach(b);
  return{g:g,b:b,swing:swing,tip:tip};
 }
 var cur=null;
 return{swing:null,tip:null,back:function(v){if(cur)cur.b.visible=v;},use:function(d){if(cur)cur.g.visible=cur.b.visible=false;cur=d.hat3d?sets[d.id]:null;
   if(cur)cur.g.visible=cur.b.visible=true;this.swing=cur&&cur.swing;this.tip=cur&&cur.tip;},
  // собирается один раз, пока скелет в исходной позе
  init:function(l){l.forEach(function(d){if(d.hat3d){var s=sets[d.id]=make(d);s.g.visible=s.b.visible=false;}});}};
}
var gBall=new T.SphereGeometry(1,16,12);

/* --- Герой: прежний или модель --- */
Z.Hero=function(kind){
 var old=new Old(kind),root=this.root=new T.Group(),self=this,M=null,want=-1,ey=0,ez=0,ground=0,tv=new T.Vector3();
 root.add(old.root);this.kind=kind;this.body=old.body;this.glowOn=old.glowOn;this.model=null;
 function show(m){if(M&&M!==m)root.remove(M.pivot);M=self.model=m;old.root.visible=!m;if(m)root.add(m.pivot);}
 function dress(m,d){if(m.wear)m.wear.mesh.visible=false;m.wear=null;m.mat.userData.u.uEyeR.value=kind?14.5:13;m.mat.userData.u.uGown.value=d.wear&&d.wear.k==='dress'?1:0;
  if(d.wear){m.wear=m.wears[d.id];m.wear.mesh.visible=true;}}
 this.setSkin=function(i){
  if(want===i)return;
  want=i;var d=model(kind,i);
  self.glowOn=false;if(!M)old.root.visible=false;                 // пока модель грузится, прежнего героя не показываем
  loadModel(kind,d).then(function(m){return texture(d.set,d.t).then(function(t){
   if(want!==i)return;var had=!!m.mat.map;m.mat.map=t;if(!had)m.mat.needsUpdate=true;if(m.gear)m.gear.use(d);dress(m,d);show(m);});})
  .catch(function(e){console.warn('Модель героя не загрузилась:',e);if(want===i){old.setSkin(0);show(null);want=-1;}});
 };
 // вид глазами героя: прячем голову со шапкой и то, что за спиной
 this.firstPerson=function(on){if(!M){old.root.visible=!on;return;}
  var h=M.head||(M.head=M.obj.getObjectByName('Head'));h.scale.setScalar(on?.0001:1);M.mat.userData.u.uArms.value=on?1:0;if(M.wear)M.wear.mesh.visible=!on;if(M.gear&&M.gear.back)M.gear.back(!on);};
 this.update=function(dt,st){
  if(!M){old.update(dt,st);return;}
  var md=st.mode,name=M.map[md]||M.map.idle,a=M.acts[name];
  if(M.cur!==a){a.reset();a.enabled=true;a.setEffectiveWeight(1).setEffectiveTimeScale(1).play();
   if(M.cur)M.cur.crossFadeTo(a,md==='run'?.12:.09,false);M.cur=a;}
  var run=md==='run';a.paused=run||(a.paused&&!!ONCE[name]);
  if(run){var p=(st.ph||0)/(PI*2);a.time=(p-Math.floor(p))*a.getClip().duration;}
  M.mix.update(dt);
  if(M.wear)M.wear.update(dt,run,md==='jump');
  M.blink-=dt;if(M.blink<-.17)M.blink=1.6+Math.random()*3;                                      // моргает; без сил — глаза закрыты
  M.mat.userData.u.uLid.value=md==='dead'?1:M.blink<0?1-Math.abs(M.blink/.085+1):0;
  if(M.gear&&M.gear.swing){var s=Math.sin(st.ph||0);                                             // косы, накидка и фата отлетают назад
   M.gear.swing.forEach(function(w){var b=w.o.rotation;
    b.x+=(w.x+(run?.55+Math.abs(s)*.2:md==='jump'?.9:.06)*w.k-b.x)*Math.min(1,dt*8);b.z=(run?s*.16:Math.sin((st.t||0)*1.6)*.05)*w.k;});}
  // победа — прыжки; подкат — кувырок у земли
  var t=st.t||0,y=md==='win'?Math.abs(Math.sin(t*6))*.3:0;
  ey+=(y-ey)*Math.min(1,dt*16);
  M.pivot.position.y=M.h/2+ey;
  M.pivot.rotation.x=(st.flip||0)*PI*2+(md==='slide'?(st.roll||0)*PI*2:0);
  ez+=(-(st.lean||0)*.25-ez)*Math.min(1,dt*16);M.pivot.rotation.z=ez;
  // кувырок: самая нижняя точка тела всё время касается земли, ничего не проваливается
  ground+=((md==='slide'?1:0)-ground)*Math.min(1,dt*(md==='slide'?22:14));
  if(ground>.01&&(md==='slide'||md==='run')){
   root.updateMatrixWorld(true);var low=9,pts=M.gear&&M.gear.tip?M.touch.concat(M.gear.tip):M.touch;
   for(var i=0;i<pts.length;i++)low=Math.min(low,tv.setFromMatrixPosition(pts[i].matrixWorld).y);
   low-=root.position.y+.05;M.pivot.position.y-=low<0?low:low*ground;}
 };
};
})();
