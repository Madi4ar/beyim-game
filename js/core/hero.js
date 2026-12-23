/* Герои в стиле мультяшного раннера: подростковые пропорции, плавные формы (капсулы и эллипсоиды),
   уличная одежда с казахским орнаментом «қошқар мүйіз», лицо — текстура с эмоциями.
   Каждая часть тела — узел со своей точкой вращения; анимации считаются кодом.
   Модель смотрит в +z; в забеге корень повёрнут на 180°. */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
if(!Z.W.ok)return;
var T=THREE,W=Z.W,PI=Math.PI,sin=Math.sin,cos=Math.cos,max=Math.max,abs=Math.abs;

// Палитры костюмов: coat — куртка/камзол, pants — штаны (у девочки юбка), boots — кроссовки,
// hat — кепка/такия, hatTop — козырёк/обод, trim — кант, orn — орнамент, bag — рюкзак/лента
var SKIN_COL=[
 [{coat:'#1f9aa0',trim:'#ffd35a',pants:'#2b3a66',boots:'#e23b4e',hat:'#c8443a',hatTop:'#1d1d24',orn:'#b8322a',bag:'#ff9f1c'},
  {coat:'#c8302a',trim:'#1d1d24',pants:'#24242c',boots:'#ffd35a',hat:'#1d1d24',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#3a3a48'},
  {coat:'#5a6476',trim:'#e8ecf5',pants:'#1d2233',boots:'#3a8de0',hat:'#3a8de0',hatTop:'#e8ecf5',orn:'#3a8de0',bag:'#22a86a'},
  {coat:'#f0b42a',trim:'#fff6d0',pants:'#6e3a1e',boots:'#ffffff',hat:'#ffffff',hatTop:'#f0b42a',orn:'#c96a0a',bag:'#c8302a',glow:'#ffb020'}],
 [{coat:'#9a1f42',trim:'#ffd35a',pants:'#ff6a8a',boots:'#ffffff',hat:'#c8443a',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#ff6a8a'},
  {coat:'#1d3d7a',trim:'#ffffff',pants:'#5ec0f5',boots:'#5ec0f5',hat:'#1d3d7a',hatTop:'#ffffff',orn:'#5ec0f5',bag:'#ffffff'},
  {coat:'#4a2a7a',trim:'#ffd35a',pants:'#b57bff',boots:'#2a1a40',hat:'#4a2a7a',hatTop:'#ffd35a',orn:'#ffd35a',bag:'#b57bff'},
  {coat:'#f0b42a',trim:'#ffffff',pants:'#fff0b0',boots:'#f0b42a',hat:'#ffffff',hatTop:'#f0b42a',orn:'#c96a0a',bag:'#ff9f1c',glow:'#ffb020'}]
];
Z.SKIN_COL=SKIN_COL;
var SKINTONE='#f0c29a',HAIR=['#2a1a12','#1e120c'];

/* --- Лица: текстура на сфере головы (перёд — u=0.25, экватор — середина) --- */
var FACE_CACHE={};
function faceSet(kind){
 if(FACE_CACHE[kind])return FACE_CACHE[kind];
 var set={};['normal','blink','happy','wow','hurt','focus'].forEach(function(ex){set[ex]=faceTex(kind,ex);});
 return FACE_CACHE[kind]=set;
}
function faceTex(kind,ex){
 var c=document.createElement('canvas');c.width=512;c.height=256;var g=c.getContext('2d'),girl=kind===1;
 g.fillStyle=SKINTONE;g.fillRect(0,0,512,256);
 var cx=128,cy=126,ey=cy+2,dx=27,rx=girl?11.5:11,ry=girl?13.5:12.5,ink='#22140e',lip='#9a3a2c';
 g.lineCap='round';g.lineJoin='round';
 // румянец
 [-1,1].forEach(function(s){var gr=g.createRadialGradient(cx+s*42,cy+22,0,cx+s*42,cy+22,14);
  gr.addColorStop(0,'rgba(255,120,110,.4)');gr.addColorStop(1,'rgba(255,120,110,0)');g.fillStyle=gr;g.fillRect(cx+s*42-15,cy+7,30,30);});
 // нос: тень и блик
 g.fillStyle='rgba(180,100,70,.35)';g.beginPath();g.ellipse(cx+2,cy+18,4.5,3,0,0,7);g.fill();
 g.fillStyle='rgba(255,235,210,.6)';g.beginPath();g.ellipse(cx-1,cy+13,2,3.5,0,0,7);g.fill();
 // брови — толстые, мультяшные
 g.strokeStyle=HAIR[kind];g.lineWidth=girl?4:6;
 [-1,1].forEach(function(s){var bx=cx+s*dx,by=ey-ry-7;g.beginPath();
  if(ex==='focus'){g.moveTo(bx-s*11,by-4);g.quadraticCurveTo(bx,by-3,bx+s*10,by+3);}
  else if(ex==='hurt'){g.moveTo(bx-s*10,by+4);g.lineTo(bx+s*10,by-4);}
  else if(ex==='wow'){g.moveTo(bx-10,by-2);g.quadraticCurveTo(bx,by-11,bx+10,by-3);}
  else if(ex==='happy'){g.moveTo(bx-10,by-1);g.quadraticCurveTo(bx,by-8,bx+10,by-1);}
  else{g.moveTo(bx-10,by+(s<0?0:-2));g.quadraticCurveTo(bx,by-6,bx+10,by+(s<0?-1:1));}  // слегка дерзко
  g.stroke();});
 // глаза: белок, радужка, зрачок, блики, верхнее веко
 [-1,1].forEach(function(s){var x=cx+s*dx;g.strokeStyle=ink;g.fillStyle=ink;
  if(ex==='blink'){g.lineWidth=3.5;g.beginPath();g.moveTo(x-rx,ey);g.quadraticCurveTo(x,ey+5,x+rx,ey);g.stroke();return;}
  if(ex==='happy'){g.lineWidth=4.5;g.beginPath();g.moveTo(x-rx,ey+3);g.quadraticCurveTo(x,ey-10,x+rx,ey+3);g.stroke();return;}
  if(ex==='hurt'){g.lineWidth=4.5;g.beginPath();g.moveTo(x-s*9,ey-8);g.lineTo(x+s*6,ey);g.lineTo(x-s*9,ey+8);g.stroke();return;}
  var k=ex==='wow'?1.18:1,rX=rx*k,rY=ry*k,look=ex==='focus'?-1.5:0;
  g.fillStyle='#ffffff';g.beginPath();g.ellipse(x,ey,rX,rY,0,0,7);g.fill();
  var ir=g.createRadialGradient(x,ey+look+2,1,x,ey+look,rX*.72);
  ir.addColorStop(0,girl?'#7a4a2a':'#5a3a22');ir.addColorStop(1,girl?'#3a1e10':'#2a160c');
  g.fillStyle=ir;g.beginPath();g.arc(x+s*.5,ey+look+1,rX*.68,0,7);g.fill();
  g.fillStyle='#0c0604';g.beginPath();g.arc(x+s*.5,ey+look+1,rX*.32,0,7);g.fill();
  g.fillStyle='#fff';g.beginPath();g.arc(x-rX*.22,ey+look-rY*.25,rX*.24,0,7);g.fill();
  g.beginPath();g.arc(x+rX*.25,ey+look+rY*.3,rX*.1,0,7);g.fill();
  g.lineWidth=girl?3.6:3.2;g.strokeStyle=ink;g.beginPath();g.ellipse(x,ey,rX+.5,rY+.5,0,PI*1.05,PI*1.95);g.stroke();
  if(ex==='focus'){g.fillStyle=SKINTONE;g.beginPath();g.ellipse(x,ey-rY*.95,rX+2,rY*.45,0,0,7);g.fill();
   g.strokeStyle=ink;g.beginPath();g.moveTo(x-rX,ey-rY*.55);g.lineTo(x+rX,ey-rY*.55);g.stroke();}
  if(girl){g.lineWidth=2.6;g.beginPath();g.moveTo(x+s*rX*.75,ey-rY*.7);g.lineTo(x+s*(rX+6),ey-rY-2);
   g.moveTo(x+s*rX*.98,ey-rY*.3);g.lineTo(x+s*(rX+7),ey-rY*.45);g.stroke();}
 });
 // рот: ухмылка, открытая улыбка, «о», гримаса
 var my=cy+31;g.strokeStyle=lip;g.fillStyle=lip;g.lineWidth=3.6;g.beginPath();
 if(ex==='happy'){g.moveTo(cx-15,my-4);g.quadraticCurveTo(cx,my-1,cx+15,my-4);g.quadraticCurveTo(cx+12,my+14,cx,my+15);g.quadraticCurveTo(cx-12,my+14,cx-15,my-4);g.fill();
  g.fillStyle='#fff';g.fillRect(cx-10,my-3,20,4);g.fillStyle='#ff8a9a';g.beginPath();g.ellipse(cx,my+10,6,3.5,0,0,7);g.fill();}
 else if(ex==='wow'){g.ellipse(cx,my+3,6.5,8,0,0,7);g.fill();}
 else if(ex==='hurt'){g.moveTo(cx-12,my+3);g.lineTo(cx-6,my-2);g.lineTo(cx,my+3);g.lineTo(cx+6,my-2);g.lineTo(cx+12,my+3);g.stroke();}
 else if(ex==='focus'){g.moveTo(cx-9,my+1);g.quadraticCurveTo(cx+2,my+4,cx+11,my-2);g.stroke();}
 else{g.moveTo(cx-12,my);g.quadraticCurveTo(cx+2,my+8,cx+13,my-4);g.stroke();}
 var t=new T.CanvasTexture(c);t.anisotropy=W.R.capabilities.getMaxAnisotropy();return t;
}

/* --- Орнамент «қошқар мүйіз» (бараньи рога) для кантов --- */
function drawOrn(c,bg,fg){
 var g=c.getContext('2d'),w=c.width,h=c.height;g.fillStyle=bg;g.fillRect(0,0,w,h);
 g.strokeStyle=fg;g.lineWidth=h*.13;g.lineCap='round';
 for(var x=0;x<w;x+=h*2){var mid=x+h;
  [-1,1].forEach(function(s){g.beginPath();g.moveTo(mid,h*.85);g.bezierCurveTo(mid,h*.3,mid+s*h*.75,h*.1,mid+s*h*.7,h*.45);
   g.bezierCurveTo(mid+s*h*.66,h*.68,mid+s*h*.38,h*.62,mid+s*h*.42,h*.45);g.stroke();});}
}

/* --- Общие геометрии --- */
var GC={};
function geo(key,fn){return GC[key]||(GC[key]=fn());}
var gSph=geo('sph',function(){return new T.SphereGeometry(1,22,16);});

function Hero(kind){
 var M={},girl=kind===1;
 function m(k,c,shine){if(!M[k])M[k]=W.curved(new T.MeshPhongMaterial({color:c||'#ffffff',shininess:shine||22,specular:0x2a2a2a}));return M[k];}
 m('skin',SKINTONE,10);m('hair',HAIR[kind],30);m('sole','#f4f4f4',10);m('shirt','#f6f1e6',10);m('legs','#262636',14);
 function mm(mk){return typeof mk==='string'?m(mk):mk;}
 function grp(x,y,z,p){var g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
 function ell(rx,ry,rz,mk,x,y,z,p){var o=new T.Mesh(gSph,mm(mk));o.scale.set(rx,ry,rz);o.position.set(x,y,z);p.add(o);return o;}
 function cyl(rt,rb,h,mk,x,y,z,p,open){var o=new T.Mesh(geo('c'+rt+'_'+rb+'_'+h+(open?'o':''),function(){return new T.CylinderGeometry(rt,rb,h,18,1,!!open);}),mm(mk));
  o.position.set(x,y,z);p.add(o);return o;}
 // капсула вниз от точки вращения
 function caps(r,len,mk,p,r2){r2=r2||r;cyl(r,r2,len,mk,0,-len/2,0,p,true);ell(r,r,r,mk,0,0,0,p);ell(r2,r2,r2,mk,0,-len,0,p);}
 function bx(w,h,d,mk,x,y,z,p){var o=new T.Mesh(W.G.box,mm(mk));o.scale.set(w,h,d);o.position.set(x,y,z);p.add(o);return o;}

 // орнамент для кантов (перерисовывается под скин)
 var ornC=document.createElement('canvas');ornC.width=256;ornC.height=32;
 var ornT=new T.CanvasTexture(ornC);ornT.wrapS=T.RepeatWrapping;ornT.repeat.set(3,1);
 var ornM=W.curved(new T.MeshPhongMaterial({map:ornT,shininess:30,specular:0x333333}));
 var legM=girl?'legs':'pants';

 var root=this.root=new T.Group();
 var body=this.body=grp(0,.92,0,root);            // таз — центр кувырка
 ell(.17,.11,.12,legM,0,.02,0,body);

 // ноги: бедро, колено, голень, кроссовок с подошвой и полоской
 function leg(x){var l=grp(x,0,0,body);caps(.09,.36,legM,l,.08);
  var k=grp(0,-.4,0,l);caps(.078,.32,legM,k,.068);
  if(!girl)cyl(.082,.082,.05,'trim',0,-.3,0,k,true);
  var f=grp(0,-.37,0,k);f.scale.setScalar(1.25);
  ell(.072,.06,.135,'boots',0,-.01,.045,f);ell(.075,.028,.145,'sole',0,-.055,.045,f);
  ell(.05,.035,.06,'sole',0,.02,.12,f);
  var st=bx(.152,.022,.11,'trim',0,-.01,.03,f);st.rotation.x=-.25;
  ell(.045,.03,.03,'boots',0,.045,-.07,f);
  return{l:l,k:k,f:f};}
 var LL=leg(-.1),LR=leg(.1);

 // корпус
 var torso=grp(0,.06,0,body);
 cyl(.2,.17,.44,'coat',0,.22,0,torso).scale.z=.72;
 ell(.215,.125,.15,'coat',0,.4,0,torso);
 ell(.09,.085,.09,'coat',-.2,.42,0,torso);ell(.09,.085,.09,'coat',.2,.42,0,torso);
 cyl(.173,.177,.06,ornM,0,.02,0,torso,true).scale.z=.74;
 cyl(.06,.065,.1,'skin',0,.52,0,torso);
 if(!girl){
  ell(.012,.2,.02,'trim',0,.25,.112,torso);
  [-1,1].forEach(function(s){for(var q=0;q<3;q++){var d=bx(.03,.03,.015,'orn',s*.07,.18+q*.09,.11-q*.004,torso);d.rotation.z=PI/4;}});
  ell(.14,.07,.09,'coat',0,.47,-.1,torso);                              // капюшон
  var bag=grp(0,.27,-.17,torso);bx(.26,.3,.12,'bag',0,0,0,bag);ell(.13,.05,.065,'bag',0,.15,0,bag);ell(.13,.05,.065,'bag',0,-.15,0,bag);
  bx(.2,.12,.03,'trim',0,-.05,-.07,bag);bx(.06,.04,.035,'orn',0,.03,-.07,bag);
  [-1,1].forEach(function(s){bx(.035,.36,.02,'bag',s*.12,.26,.115,torso).rotation.x=.1;});
 }else{
  ell(.06,.18,.02,'shirt',0,.26,.108,torso);
  for(var q=0;q<3;q++)ell(.012,.012,.008,'trim',0,.17+q*.08,.122,torso);
  cyl(.15,.26,.3,'pants',0,-.1,0,body).scale.z=.85;
  cyl(.262,.264,.05,ornM,0,-.24,0,body,true).scale.z=.85;
 }
 // руки: плечо, локоть, кисть с большим пальцем
 function arm(x){var a=grp(x,.42,0,torso),sl=girl?'shirt':'coat';caps(.075,.25,sl,a,.068);
  var e=grp(0,-.28,0,a);caps(.066,.19,sl,e,.06);
  cyl(.07,.07,.05,ornM,0,-.19,0,e,true);
  ell(.065,.075,.055,'skin',0,-.27,0,e);ell(.025,.035,.025,'skin',x>0?-.05:.05,-.24,.035,e);
  if(girl&&x>0)cyl(.072,.072,.02,'trim',0,-.22,0,e,true);
  return{a:a,e:e};}
 var AL=arm(-.235),AR=arm(.235);

 // голова
 var head=grp(0,.53,0,torso);head.scale.setScalar(1.32);   // крупная голова — мультяшные пропорции
 var FACES=faceSet(kind),headMat=W.curved(new T.MeshPhongMaterial({map:FACES.normal,shininess:12,specular:0x202020}));
 var skull=new T.Mesh(gSph,headMat);skull.scale.set(.165,.18,.168);skull.position.y=.17;head.add(skull);
 ell(.03,.05,.035,'skin',-.165,.16,0,head);ell(.03,.05,.035,'skin',.165,.16,0,head);
 function cap(r,ph0,phL,thL,y,sy,mat){var c=new T.Mesh(new T.SphereGeometry(r,26,16,ph0,phL,0,thL),mat||m('hair'));c.position.y=y;c.scale.set(1,sy||1.09,1.02);head.add(c);return c;}
 var braids=[];
 if(!girl){
  cap(.171,PI,PI,2.05,.17);
  cap(.172,0,PI*2,1.0,.17);
  ell(.04,.05,.03,'hair',-.15,.12,.03,head);ell(.04,.05,.03,'hair',.15,.12,.03,head);
  // кепка: купол, козырёк, кнопка, значок-орнамент
  cap(.18,0,PI*2,1.35,.2,.92,m('hat'));
  ell(.15,.018,.13,'hatTop',0,.28,.15,head).rotation.x=-.12;
  ell(.022,.014,.022,'hatTop',0,.365,0,head);
  var badge=bx(.05,.05,.01,'orn',0,.29,.165,head);badge.rotation.set(-.5,0,PI/4);
 }else{
  cap(.172,PI,PI,2.2,.17);
  cap(.173,0,PI*2,1.12,.17);
  ell(.035,.12,.06,'hair',-.155,.1,.02,head);ell(.035,.12,.06,'hair',.155,.1,.02,head);
  // такия с ободом и перо үкі
  cyl(.14,.155,.1,'hat',0,.33,0,head);
  cyl(.158,.158,.03,'hatTop',0,.29,0,head);
  var uki=grp(.04,.38,-.01,head);uki.rotation.z=-.25;
  [[0,.03,0,.04,.035],[.02,.07,.01,.04,.055],[-.018,.1,0,.035,.06],[.008,.14,0,.028,.055],[0,.18,0,.02,.04]].forEach(function(u){
   ell(u[3],u[4],u[3],'sole',u[0],u[1],u[2],uki);});
  // коса-хвост: качается при беге
  var b=grp(0,.2,-.16,head);
  for(var s=0;s<6;s++)ell(.05-s*.004,.05,.045,'hair',0,-.02-s*.075,-s*.006,b);
  ell(.035,.03,.035,'bag',0,-.47,-.03,b);
  braids.push(b);
 }
 var glow=new T.Mesh(new T.SphereGeometry(1.1,12,8),W.basic('#ffb020',{op:0,add:true,map:W.radialTex}));
 glow.position.y=1;root.add(glow);glow.visible=false;

 this.kind=kind;
 this.setSkin=function(i){var c=SKIN_COL[kind][i];
  for(var k in c){if(k==='glow')continue;m(k).color.set(c[k]);}
  drawOrn(ornC,c.trim,c.orn);ornT.needsUpdate=true;
  m('coat').emissive=new T.Color(c.glow?'#5a3000':'#000000');
  this.glowOn=!!c.glow;glow.visible=this.glowOn;};
 this.setSkin(0);

 // --- анимация ---
 var cur={},blinkT=2;
 function ease(key,v,k){var c=cur[key];if(c===undefined)c=v;c+=(v-c)*k;cur[key]=c;return c;}
 // st: mode ('run','jump','slide','idle','win','hurt','dead','wave'), ph — фаза бега, flip/roll 0..1, lean, t — время
 this.update=function(dt,st){
  var k=Math.min(1,dt*16),ph=st.ph||0,t=st.t||0,md=st.mode,
   P={bodyY:.92,bodyX:0,bodyZ:0,tor:0,torY:0,torZ:0,head:0,headY:0,lx:0,rx:0,lk:.08,rk:.08,lf:0,rf:0,
    ax:.05,bx:.05,az:-.12,bz:.12,ae:-.25,be:-.25,br:.25};
  if(md==='run'){var s=sin(ph),c=cos(ph);
   // энергичный бег: наклон вперёд, высокие колени, руки работают согнутыми
   P.lx=-s*1.05-.12;P.rx=s*1.05-.12;P.lk=.25+1.55*max(0,c);P.rk=.25+1.55*max(0,-c);
   P.lf=-.3*max(0,-c);P.rf=-.3*max(0,c);
   P.ax=s*1.05;P.bx=-s*1.05;P.ae=-1.45-max(0,-s)*.3;P.be=-1.45-max(0,s)*.3;P.az=-.18;P.bz=.18;
   P.bodyY=.88+abs(s)*.07;P.tor=.3;P.torY=s*.2;P.head=-.22;P.headY=-s*.08;
   P.br=.7+sin(ph*2)*.25;k=1;}
  else if(md==='jump'){
   P.lx=-1.45;P.lk=1.7;P.rx=.45;P.rk=1.1;P.ax=-2.4;P.ae=-.4;P.bx=.7;P.be=-.6;P.az=-.35;P.bz=.5;P.tor=.12;P.head=-.1;P.br=-.2;P.lf=.3;}
  else if(md==='slide'){
   P.bodyY=.5;P.lx=-2.1;P.rx=-2.0;P.lk=2.4;P.rk=2.3;P.ax=-1.2;P.bx=-1.2;P.ae=-1.7;P.be=-1.7;P.az=-.25;P.bz=.25;P.tor=.7;P.head=.5;P.br=1.3;}
  else if(md==='hurt'){P.tor=-.4;P.ax=-2.2;P.bx=-2.2;P.az=-.7;P.bz=.7;P.head=-.35;P.lx=.35;P.rx=-.55;P.lk=.6;P.rk=.3;}
  else if(md==='dead'){P.bodyX=1.42;P.bodyY=.3;P.ax=-2.8;P.bx=-2.8;P.az=-.5;P.bz=.5;P.lx=.25;P.rx=-.1;P.lk=.3;P.rk=.2;}
  else if(md==='win'){var j=abs(sin(t*6));P.bodyY=.92+j*.3;P.az=-2.7-sin(t*12)*.2;P.bz=2.7+sin(t*12)*.2;P.ae=-.3;P.be=-.3;
   P.lk=.2+j*.7;P.rk=.2+j*.7;P.lx=-j*.35;P.rx=-j*.35;P.head=-.15+sin(t*6)*.08;P.br=.2+j*.6;P.tor=-.05;}
  else{                             // ожидание: перенос веса, рука на поясе, взмах
   var sw=sin(t*1.6);P.bodyZ=sw*.035;P.torZ=-sw*.05;P.tor=sin(t*2.2)*.02;P.head=sin(t*1.3)*.05;P.headY=sin(t*.7)*.15;
   P.lk=.05+max(0,sw)*.12;P.rk=.05+max(0,-sw)*.12;
   P.az=-.55;P.ae=-1.7;P.ax=.2;
   var wv=(t%5);if(md==='wave'||wv<1.6){var q=md==='wave'?1:Math.min(1,wv*4,(1.6-wv)*4);P.bz=.12+2.6*q;P.be=-.2-q*(.7+sin(t*14)*.4);}
  }
  body.position.y=ease('by',P.bodyY,k);
  var roll=md==='slide'&&st.roll?st.roll*PI*2:0;
  body.rotation.x=ease('bx',P.bodyX,Math.min(1,dt*14))+(st.flip?st.flip*PI*2:0)+roll;
  body.rotation.z=ease('bz0',P.bodyZ,k);
  torso.rotation.x=ease('tx',P.tor,k);torso.rotation.y=ease('ty',P.torY,k);torso.rotation.z=ease('tz',P.torZ,k);
  head.rotation.x=ease('hx',P.head,k);head.rotation.y=ease('hy',P.headY,k);
  LL.l.rotation.x=ease('lx',P.lx,k);LR.l.rotation.x=ease('rx',P.rx,k);
  LL.k.rotation.x=ease('lk',P.lk,k);LR.k.rotation.x=ease('rk',P.rk,k);
  LL.f.rotation.x=ease('lf',P.lf,k);LR.f.rotation.x=ease('rf',P.rf,k);
  AL.a.rotation.x=ease('ax',P.ax,k);AR.a.rotation.x=ease('bx2',P.bx,k);
  AL.a.rotation.z=ease('az',P.az,k);AR.a.rotation.z=ease('bz',P.bz,k);
  AL.e.rotation.x=ease('ae',P.ae,k);AR.e.rotation.x=ease('be',P.be,k);
  for(var i=0;i<braids.length;i++){braids[i].rotation.x=ease('br'+i,P.br,Math.min(1,dt*8));braids[i].rotation.z=sin(t*7)*.08*(md==='run'?1:.3);}
  root.rotation.z=-(st.lean||0)*.25;
  // эмоции
  blinkT-=dt;if(blinkT<0)blinkT=2+Math.random()*3;
  var ex=md==='run'||md==='slide'?'focus':md==='jump'?'wow':md==='hurt'||md==='dead'?'hurt':md==='win'||md==='wave'?'happy':'normal';
  if(md==='idle'&&(t%5)<1.6)ex='happy';
  if(blinkT<.13&&(ex==='normal'||ex==='focus'))ex='blink';
  if(headMat.map!==FACES[ex])headMat.map=FACES[ex];
  if(glow.visible)glow.material.opacity=.14+sin(t*4)*.05;
 };
}
Z.Hero=Hero;
})();
