/* Герои: low-poly Батыр и Жүйрік қыз из 3D-фигур. Каждая часть тела — узел со своей точкой
   вращения, поэтому анимации (бег, прыжок, кувырок, подкат, удар, радость) считаются кодом.
   Модель смотрит в +z; в забеге корень повёрнут на 180°. */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
if(!Z.W.ok)return;
var T=THREE,W=Z.W,PI=Math.PI,sin=Math.sin,cos=Math.cos,max=Math.max;

// Палитры костюмов
var SKIN_COL=[
 [{coat:'#1f8f8f',trim:'#e0b04a',pants:'#2b3550',boots:'#4a2e1c',hat:'#7a4a2a',hatTop:'#c8443a',orn:'#ffd35a',bag:'#a8744a'},
  {coat:'#b8322a',trim:'#ffd35a',pants:'#2a1d1d',boots:'#2a1a10',hat:'#3a2a20',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#6e4426'},
  {coat:'#5a6270',trim:'#c9d2f0',pants:'#2b2e3d',boots:'#1d1d24',hat:'#e8e8ee',hatTop:'#3a8de0',orn:'#c9d2f0',bag:'#3d4256'},
  {coat:'#e8b23a',trim:'#fff6a8',pants:'#6e4426',boots:'#4a2e1c',hat:'#ffffff',hatTop:'#e8b23a',orn:'#ffffff',bag:'#c96a0a',glow:'#ffb020'}],
 [{coat:'#8a1f3a',trim:'#ffd35a',pants:'#ff5a7a',boots:'#7a2a1a',hat:'#c8443a',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#2a1a12'},
  {coat:'#1d3d7a',trim:'#ffffff',pants:'#5ec0f5',boots:'#1d2a4a',hat:'#1d3d7a',hatTop:'#ffffff',orn:'#ffffff',bag:'#2a1a12'},
  {coat:'#4a2a7a',trim:'#ffd35a',pants:'#b57bff',boots:'#2a1a40',hat:'#4a2a7a',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#2a1a12'},
  {coat:'#e8b23a',trim:'#ffffff',pants:'#ffd84d',boots:'#8a5a34',hat:'#ffffff',hatTop:'#e8b23a',orn:'#ffffff',bag:'#3a2212',glow:'#ffb020'}]
];
Z.SKIN_COL=SKIN_COL;
var SKINTONE='#f2c49b',DARK='#1d1d24';

/* --- Лица: текстура на сфере головы. Перёд сферы — u=0.25, экватор — середина по высоте. --- */
var FACE_CACHE={};
function faceSet(kind){
 if(FACE_CACHE[kind])return FACE_CACHE[kind];
 var set={};['normal','blink','happy','wow','hurt','focus'].forEach(function(ex){set[ex]=faceTex(kind,ex);});
 return FACE_CACHE[kind]=set;
}
function faceTex(kind,ex){
 var c=document.createElement('canvas');c.width=512;c.height=256;var g=c.getContext('2d'),girl=kind===1;
 g.fillStyle=SKINTONE;g.fillRect(0,0,512,256);
 var cx=128,cy=128,ey=cy+6,dx=30,rx=girl?12.5:12,ry=girl?16.5:15.5,ink='#2b1a14',lip='#8a2e24';
 g.lineCap='round';g.lineJoin='round';
 // румянец
 [-1,1].forEach(function(s){var gr=g.createRadialGradient(cx+s*45,cy+24,0,cx+s*45,cy+24,15);
  gr.addColorStop(0,'rgba(255,110,110,.55)');gr.addColorStop(1,'rgba(255,110,110,0)');g.fillStyle=gr;g.fillRect(cx+s*45-16,cy+8,32,32);});
 // нос
 g.fillStyle='rgba(190,110,80,.45)';g.beginPath();g.ellipse(cx,cy+17,3.2,2.2,0,0,7);g.fill();
 // брови
 g.strokeStyle=girl?'#3a2418':'#2a1a12';g.lineWidth=girl?3.4:5;
 [-1,1].forEach(function(s){var bx=cx+s*dx,by=ey-ry-8;g.beginPath();
  if(ex==='focus'){g.moveTo(bx-s*9,by-3);g.lineTo(bx+s*9,by+2);}             // решительные
  else if(ex==='hurt'){g.moveTo(bx-s*9,by+3);g.lineTo(bx+s*9,by-3);}         // домиком
  else if(ex==='wow'){g.moveTo(bx-9,by-3);g.quadraticCurveTo(bx,by-10,bx+9,by-3);}
  else{g.moveTo(bx-9,by+1);g.quadraticCurveTo(bx,by-5,bx+9,by+1);}
  g.stroke();});
 // глаза
 [-1,1].forEach(function(s){var x=cx+s*dx;g.strokeStyle=ink;g.fillStyle=ink;
  if(ex==='blink'){g.lineWidth=3.5;g.beginPath();g.moveTo(x-rx,ey+1);g.quadraticCurveTo(x,ey+5,x+rx,ey+1);g.stroke();return;}
  if(ex==='happy'){g.lineWidth=4;g.beginPath();g.moveTo(x-rx,ey+3);g.quadraticCurveTo(x,ey-11,x+rx,ey+3);g.stroke();return;}
  if(ex==='hurt'){g.lineWidth=4;g.beginPath();g.moveTo(x-s*8,ey-8);g.lineTo(x+s*6,ey);g.lineTo(x-s*8,ey+8);g.stroke();return;}
  var k=ex==='wow'?1.15:1,rX=rx*k,rY=ry*k;
  g.beginPath();g.ellipse(x,ey,rX,rY,0,0,7);g.fill();
  var ir=g.createLinearGradient(0,ey,0,ey+rY);ir.addColorStop(0,'rgba(120,64,36,0)');ir.addColorStop(1,'rgba(150,84,46,.95)');
  g.fillStyle=ir;g.beginPath();g.ellipse(x,ey+2,rX*.78,rY*.78,0,0,7);g.fill();
  g.fillStyle='#fff';g.beginPath();g.arc(x-rX*.3,ey-rY*.38,rX*.42,0,7);g.fill();
  g.beginPath();g.arc(x+rX*.38,ey+rY*.4,rX*.18,0,7);g.fill();
  if(girl){g.lineWidth=2.4;g.beginPath();g.moveTo(x+s*rX*.7,ey-rY*.75);g.lineTo(x+s*(rX+5),ey-rY-1);
   g.moveTo(x+s*rX*.95,ey-rY*.35);g.lineTo(x+s*(rX+6),ey-rY*.5);g.stroke();}
 });
 // рот
 var my=cy+31;g.strokeStyle=lip;g.fillStyle=lip;g.lineWidth=3.6;g.beginPath();
 if(ex==='happy'){g.moveTo(cx-13,my-3);g.quadraticCurveTo(cx,my-1,cx+13,my-3);g.quadraticCurveTo(cx+10,my+14,cx,my+14);g.quadraticCurveTo(cx-10,my+14,cx-13,my-3);g.fill();
  g.fillStyle='#ff8a9a';g.beginPath();g.ellipse(cx,my+9,6,3.5,0,0,7);g.fill();}
 else if(ex==='wow'){g.ellipse(cx,my+3,5.5,7,0,0,7);g.fill();}
 else if(ex==='hurt'){g.moveTo(cx-11,my+3);g.lineTo(cx-5,my-1);g.lineTo(cx,my+3);g.lineTo(cx+5,my-1);g.lineTo(cx+11,my+3);g.stroke();}
 else if(ex==='focus'){g.moveTo(cx-8,my);g.quadraticCurveTo(cx,my+5,cx+8,my);g.stroke();}
 else{g.moveTo(cx-11,my-1);g.quadraticCurveTo(cx,my+9,cx+11,my-1);g.stroke();}
 var t=new T.CanvasTexture(c);t.anisotropy=W.R.capabilities.getMaxAnisotropy();return t;
}

function Hero(kind){
 var self=this,M={};
 function m(k,c){if(!M[k])M[k]=W.curved(new T.MeshLambertMaterial({color:c||'#ffffff'}));return M[k];}
 var box=function(w,h,d,mk,x,y,z,p){var o=new T.Mesh(W.G.box,m(mk));o.scale.set(w,h,d);o.position.set(x,y,z);p.add(o);return o;};
 function grp(x,y,z,p){var g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
 m('skin',SKINTONE);m('dark',DARK);m('white','#ffffff');m('cheek','#ff9a9a');m('hair','#2a1a12');

 var root=this.root=new T.Group();
 var body=this.body=grp(0,.9,0,root);           // таз — точка вращения для кувырка и подката
 // ноги
 function leg(x){var l=grp(x,-.02,0,body);box(.17,.44,.2,'pants',0,-.21,0,l);
  var k=grp(0,-.42,0,l);box(.15,.22,.17,'pants',0,-.1,0,k);box(.19,.24,.3,'boots',0,-.3,.04,k);
  box(.2,.05,.31,'trim',0,-.2,.04,k);return{l:l,k:k};}
 var LL=leg(-.12),LR=leg(.12);
 box(.44,.2,.3,'pants',0,0,0,body);
 // корпус
 var torso=grp(0,.06,0,body);
 box(.5,.54,.3,'coat',0,.29,0,torso);
 box(.53,.09,.33,'trim',0,.05,0,torso);                       // пояс
 if(kind===0){
  box(.56,.3,.34,'coat',0,-.1,0,torso);box(.57,.06,.35,'trim',0,-.24,0,torso);   // полы чапана
  box(.06,.5,.02,'trim',0,.3,.16,torso);                      // борт
  for(var q=0;q<3;q++){var d=box(.07,.07,.02,'orn',-.13,.18+q*.12,.16,torso);d.rotation.z=PI/4;d=box(.07,.07,.02,'orn',.13,.18+q*.12,.16,torso);d.rotation.z=PI/4;}
  var bag=box(.34,.36,.16,'bag',0,.3,-.23,torso);box(.35,.1,.17,'trim',0,.44,-.23,torso);
 }else{
  var skirt=new T.Mesh(new T.CylinderGeometry(.25,.42,.56,10),m('pants'));skirt.position.y=-.2;body.add(skirt);
  var hem=new T.Mesh(new T.CylinderGeometry(.42,.43,.06,10),m('trim'));hem.position.y=-.46;body.add(hem);
  box(.22,.5,.02,'pants',0,.3,.155,torso);                    // платье под камзолом
  for(q=0;q<3;q++){d=box(.06,.06,.02,'orn',-.17,.2+q*.11,.158,torso);d.rotation.z=PI/4;d=box(.06,.06,.02,'orn',.17,.2+q*.11,.158,torso);d.rotation.z=PI/4;}
 }
 // руки
 function arm(x){var a=grp(x,.5,0,torso);box(.14,.3,.16,'coat',0,-.14,0,a);
  var e=grp(0,-.29,0,a);box(.13,.24,.15,'coat',0,-.11,0,e);box(.14,.06,.16,'trim',0,-.22,0,e);box(.12,.12,.12,'skin',0,-.3,0,e);
  if(kind===1&&x>0)box(.15,.04,.15,'orn',0,-.25,0,e);         // браслет
  return{a:a,e:e};}
 var AL=arm(-.33),AR=arm(.33);
 // голова
 var head=grp(0,.58,0,torso);
 box(.12,.08,.12,'skin',0,-.02,0,head);
 // круглая голова; лицо нарисовано текстурой, эмоции меняются заменой текстуры
 var FACES=faceSet(kind),headMat=W.curved(new T.MeshLambertMaterial({map:FACES.normal}));
 var skull=new T.Mesh(new T.SphereGeometry(.26,28,18),headMat);skull.position.y=.24;skull.scale.set(1,.97,.95);head.add(skull);
 var hairM=m('hair');
 function cap(r,ph0,phL,thL,y){var c=new T.Mesh(new T.SphereGeometry(r,24,14,ph0,phL,0,thL),hairM);c.position.y=y;c.scale.set(1,.97,.95);head.add(c);return c;}
 cap(.266,PI,PI,2.25,.24);                     // волосы сзади до шеи
 var braids=[];
 if(kind===0){
  cap(.267,0,PI*2,.95,.24);                    // чёлка под шапкой
  var band=new T.Mesh(new T.CylinderGeometry(.3,.3,.15,10),m('hat'));band.position.y=.47;head.add(band);
  var dome=new T.Mesh(new T.SphereGeometry(.27,10,6,0,PI*2,0,PI/2),m('hatTop'));dome.position.y=.52;dome.scale.y=.75;head.add(dome);
  box(.11,.26,.22,'hat',-.27,.33,-.02,head);box(.11,.26,.22,'hat',.27,.33,-.02,head);
  var tuft=new T.Mesh(new T.ConeGeometry(.05,.14,6),m('orn'));tuft.position.y=.78;head.add(tuft);
 }else{
  cap(.267,0,PI*2,1.12,.24);                   // чёлка
  box(.07,.3,.2,'hair',-.245,.2,-.03,head);box(.07,.3,.2,'hair',.245,.2,-.03,head);   // пряди у висков
  var tak=new T.Mesh(new T.CylinderGeometry(.21,.24,.17,10),m('hat'));tak.position.y=.5;head.add(tak);
  var tb=new T.Mesh(new T.CylinderGeometry(.245,.245,.05,10),m('hatTop'));tb.position.y=.43;head.add(tb);
  var uki=new T.Group();uki.position.set(.06,.58,-.02);uki.rotation.z=-.25;head.add(uki);   // үкі — пучок перьев филина
  var fluff=new T.SphereGeometry(1,10,8);
  [[0,.04,0,.06,.05],[.03,.1,.01,.055,.08],[-.025,.13,0,.05,.09],[.01,.19,0,.04,.08],[0,.25,0,.028,.06]].forEach(function(u){
   var f=new T.Mesh(fluff,m('white'));f.position.set(u[0],u[1],u[2]);f.scale.set(u[3],u[4],u[3]);uki.add(f);});
  var quill=new T.Mesh(new T.CylinderGeometry(.008,.012,.16,5),m('orn'));quill.position.y=.02;uki.add(quill);
  [-.17,.17].forEach(function(x){var b=grp(x,.08,-.2,head),y=0;
   for(var s=0;s<5;s++){var seg=box(.09,.11,.09,'hair',0,y-.06,0,b);y-=.115;}
   box(.11,.05,.11,'orn',0,y-.02,0,b);braids.push(b);});
 }
 // свечение золотого скина
 var glow=new T.Mesh(new T.SphereGeometry(1.1,12,8),W.basic('#ffb020',{op:0,add:true,map:W.radialTex}));
 glow.position.y=1;root.add(glow);glow.visible=false;
 root.scale.setScalar(.82);

 this.kind=kind;
 this.setSkin=function(i){var c=SKIN_COL[kind][i];
  for(var k in c){if(k==='glow')continue;m(k).color.set(c[k]);}
  m('coat').emissive=new T.Color(c.glow?'#704000':'#000000');
  this.glowOn=!!c.glow;glow.visible=this.glowOn;};
 this.setSkin(0);

 // --- анимация ---
 var cur={},blinkT=2;
 function ease(o,key,v,k){var c=cur[key];if(c===undefined)c=v;c+=(v-c)*k;cur[key]=c;return c;}
 // st: mode ('run','jump','slide','idle','win','hurt','dead','wave'), ph — фаза бега, flip 0..1, lean, t — время
 this.update=function(dt,st){
  var k=Math.min(1,dt*16),ph=st.ph||0,t=st.t||0,P={bodyY:.9,bodyX:0,tor:0,torY:0,head:0,
   lx:0,rx:0,lk:.1,rk:.1,ax:0,bx:0,az:-.08,bz:.08,ae:-.2,be:-.2,br:.25};
  var md=st.mode;
  if(md==='run'){var s=sin(ph),c=cos(ph);
   P.lx=-s*.95;P.rx=s*.95;P.lk=.2+1.3*max(0,c);P.rk=.2+1.3*max(0,-c);
   P.ax=s*.85;P.bx=-s*.85;P.ae=-1.15;P.be=-1.15;P.bodyY=.9+Math.abs(c)*.07;P.tor=.16;P.torY=s*.14;P.head=-.1;
   P.br=.55+sin(ph*2)*.18;k=1;}
  else if(md==='jump'){P.lx=-1;P.rx=-.6;P.lk=1.7;P.rk=1.3;P.ax=-2.5;P.bx=-2.7;P.ae=-.4;P.be=-.3;P.tor=.15;P.br=-.3;P.az=-.35;P.bz=.35;}
  else if(md==='slide'){P.bodyX=-1.05;P.bodyY=.5;P.lx=-1.35;P.rx=-1.1;P.lk=.25;P.rk=.5;P.ax=.7;P.bx=.7;P.ae=-.3;P.be=-.3;P.head=.75;P.br=1.2;}
  else if(md==='hurt'){P.tor=-.35;P.ax=-2.1;P.bx=-2.1;P.az=-.6;P.bz=.6;P.head=-.3;P.lx=.3;P.rx=-.5;P.lk=.6;P.rk=.3;}
  else if(md==='dead'){P.bodyX=1.42;P.bodyY=.32;P.ax=-2.8;P.bx=-2.8;P.az=-.5;P.bz=.5;P.lx=.2;P.rx=-.1;}
  else if(md==='win'){var j=Math.abs(sin(t*6));P.bodyY=.9+j*.28;P.az=-2.6-sin(t*12)*.2;P.bz=2.6+sin(t*12)*.2;P.ae=-.3;P.be=-.3;
   P.lk=.2+j*.6;P.rk=.2+j*.6;P.lx=-j*.3;P.rx=-j*.3;P.head=-.15+sin(t*6)*.08;P.br=.2+j*.5;}
  else{                                            // ожидание в меню: дыхание и взмах рукой
   P.tor=sin(t*2.2)*.025;P.head=sin(t*1.3)*.06;P.torY=sin(t*.7)*.1;
   var wv=(t%5);if(md==='wave'||wv<1.6){var q=md==='wave'?1:Math.min(1,wv*4,(1.6-wv)*4);P.bz=.08+2.5*q;P.be=-.2-q*(.6+sin(t*14)*.35);}
  }
  body.position.y=ease(0,'by',P.bodyY,k);
  body.rotation.x=ease(0,'bx',P.bodyX,Math.min(1,dt*14))+(st.flip?st.flip*PI*2:0);
  torso.rotation.x=ease(0,'tx',P.tor,k);torso.rotation.y=ease(0,'ty',P.torY,k);
  head.rotation.x=ease(0,'hx',P.head,k);
  LL.l.rotation.x=ease(0,'lx',P.lx,k);LR.l.rotation.x=ease(0,'rx',P.rx,k);
  LL.k.rotation.x=ease(0,'lk',P.lk,k);LR.k.rotation.x=ease(0,'rk',P.rk,k);
  AL.a.rotation.x=ease(0,'ax',P.ax,k);AR.a.rotation.x=ease(0,'bx2',P.bx,k);
  AL.a.rotation.z=ease(0,'az',P.az,k);AR.a.rotation.z=ease(0,'bz',P.bz,k);
  AL.e.rotation.x=ease(0,'ae',P.ae,k);AR.e.rotation.x=ease(0,'be',P.be,k);
  for(var i=0;i<braids.length;i++){braids[i].rotation.x=ease(0,'br'+i,P.br,Math.min(1,dt*8));braids[i].rotation.z=(i?1:-1)*.12;}
  root.rotation.z=-(st.lean||0)*.22;
  // моргание
  // эмоции: радость в меню и на финише, сосредоточенность на бегу, «вау» в прыжке, гримаса при ударе
  blinkT-=dt;if(blinkT<0)blinkT=2+Math.random()*3;
  var ex=md==='run'||md==='slide'?'focus':md==='jump'?'wow':md==='hurt'||md==='dead'?'hurt':md==='win'||md==='wave'?'happy':'normal';
  if(md==='idle'&&(t%5)<1.6)ex='happy';
  if(blinkT<.13&&(ex==='normal'||ex==='focus'))ex='blink';
  if(headMat.map!==FACES[ex])headMat.map=FACES[ex];
  if(glow.visible){glow.material.opacity=.14+sin(t*4)*.05;}
 };
}
Z.Hero=Hero;
})();
