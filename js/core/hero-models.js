/* Готовые 3D-герои (Kenney, CC0): модель и текстуры в js/models/pro.js.
   Если модель не загрузилась — виден запасной герой из hero.js. */
(function(){
'use strict';
if(!Z.W.ok||!Z.Hero)return;
var T=THREE,W=Z.W,PI=Math.PI,Old=Z.Hero;
Z.MODELS={};

// hat3d — головной убор, back — что за спиной, locks — причёска (back1, back2 — косы сзади, front2 — спереди, loose — распущенные); gear — цвет убора.
// coat/hat/pants — цвета кружка в меню; порядок, цены — Z.SKINS, названия — Z.TX.skinName
var LIST=[
 [{id:'bp0',set:'pro',m:'medium',t:'skater-masculine',hat3d:'takiya',gear:'#c8302a',coat:'#16939c',hat:'#c8302a'},
  {id:'bp1',set:'pro',m:'medium',t:'adventurer',coat:'#7a8560',hat:'#d9955c'},
  {id:'bk1',set:'pro',m:'medium',t:'eagle',hat3d:'tymaq',gear:'#2f7d5b',fur:'#c98a4a',back:'eagle',coat:'#7a4a26',hat:'#2f7d5b'},
  {id:'bk2',set:'pro',m:'medium',t:'warrior',hat3d:'helmet',gear:'#8f9db3',mail:'#6b7890',plume:'#c8302a',back:'shield',coat:'#8f9db3',hat:'#a32a2a'},
  {id:'bk3',set:'pro',m:'medium',t:'khan',hat3d:'crown',gear:'#4b2a8c',fur:'#fffaf0',back:'cape',coat:'#4b2a8c',hat:'#ffd35a'}],
 [{id:'gp0',set:'pro',m:'medium',t:'skater-feminine',hat3d:'takiya',gear:'#9a1f42',uki:true,locks:'back1',coat:'#9a1f42',pants:'#ffd35a'},
  {id:'gk1',set:'pro',m:'medium',t:'dombra',hat3d:'takiya',gear:'#1f8a8a',uki:true,locks:'front2',hair:'#4a2416',back:'dombra',coat:'#e2762b',pants:'#1f8a8a'},
  {id:'gk2',set:'pro',m:'medium',t:'swan',hat3d:'borik',gear:'#4fa8dc',fur:'#ffffff',uki:true,locks:'back2',coat:'#f7fbff',pants:'#4fa8dc'},
  {id:'gk3',set:'pro',m:'medium',t:'tulip',hat3d:'wreath',gear:'#4f9f45',locks:'loose',hair:'#4a2314',coat:'#e8437f',pants:'#4f9f45'},
  {id:'gk4',set:'pro',m:'medium',t:'princess',hat3d:'saukele',gear:'#c8302a',fur:'#fffaf0',locks:'front2',coat:'#138a72',pants:'#ffd35a'}]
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
 return new Promise(function(ok,bad){new T.GLTFLoader().parse(bytes(s.glb[d.m]),'',function(g){var m=build(g,d);if(m.gear)m.gear.init(LIST[kind]);ok(m);},bad);});}));}

function build(g,d){
 var obj=g.scene,mat=W.curved(new T.MeshPhongMaterial({shininess:14,specular:0x1c1c1c,skinning:true}));
 var box=new T.Box3();
 obj.updateMatrixWorld(true);
 obj.traverse(function(o){if(o.isMesh){o.material=mat;o.frustumCulled=false;   // мир изгибается в шейдере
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
 return{pivot:pivot,mat:mat,mix:mix,acts:acts,h:h,map:CLIPS[d.set],cur:null,touch:touch,gear:gear(obj)};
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
  g.computeVertexNormals();var o=mesh(p,g,W.mat(col),0,y,0);o.rotation.x=PI/2;return o;}
 function painted(name,col,side){var m=W.curved(new T.MeshPhongMaterial({color:'#ffffff',shininess:14,specular:0x1c1c1c,side:side||T.FrontSide}));
  texture('pro',name).then(function(t){m.map=t;m.needsUpdate=true;}).catch(function(){m.color.set(col);});return m;}
 // назатыльник: полоса вокруг затылка
 function nape(p,m,r0,r1,h,y,arc){m.side=T.DoubleSide;return mesh(p,new T.CylinderGeometry(r0,r1,h,24,1,true,PI-arc/2,arc),m,0,y,0);}
 // ткань: верхний край на оси, слегка выгнута, книзу шире
 function cloth(name,col,w0,w1,h){var g=new T.PlaneGeometry(1,1,10,6),a=g.attributes.position,uv=g.attributes.uv;
  for(var i=0;i<a.count;i++){var x=a.getX(i)*2,q=.5-a.getY(i);
   a.setXYZ(i,x*(w0+(w1-w0)*q)/2,-q*h,x*x*.16-q*q*.1+Math.sin(x*7)*.025*q);uv.setY(i,1-uv.getY(i));}
  g.computeVertexNormals();return new T.Mesh(g,painted(name,col,T.DoubleSide));}
 // тюльпан: чашечка из лепестков
 function tulip(p,col,x,y,z,s){var o=new T.Group();o.position.set(x,y,z);o.scale.setScalar(s);p.add(o);var m=W.mat(col);
  for(var i=0;i<3;i++){var a=i*PI*2/3,b=ball(o,m,Math.sin(a)*.045,.06,Math.cos(a)*.045,.065,.12,.065);b.rotation.set(Math.cos(a)*.18,0,-Math.sin(a)*.18);}return o;}
 // Длинные волосы: объём вокруг лица и затылка, затем косы или распущенные пряди
 function hairdo(g,d,gold,swing){
  var hair=W.mat(d.hair||'#281814'),red=W.mat('#c8302a'),arc=PI*1.42,i;hair.side=T.DoubleSide;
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
    for(var q=0;q<5;q++)ball(l,W.mat(f[2]),f[0]+Math.sin(q*1.257)*.05,f[1]+Math.cos(q*1.257)*.05,-.21,.034,.034,.02);ball(l,gold,f[0],f[1],-.23,.025,.025,.02);});
   swing.push({o:l,k:.7,x:.04});}
 }
 var HATS={
  // венок из тюльпанов
  wreath:function(hat,d){var leaf=W.mat(d.gear),r=mesh(hat,new T.TorusGeometry(.48,.05,8,32),leaf,0,.05,0),c=['#ff4a5a','#ffd35a','#ff7fb0','#ffffff'];r.rotation.x=PI/2;
   for(var i=0;i<12;i++){var a=i*PI/6,x=Math.sin(a)*.5,z=Math.cos(a)*.5,t=tulip(hat,c[i%4],x,.07,z,i%2?1.05:1.35);t.rotation.set(Math.cos(a)*.45,0,-Math.sin(a)*.45);
    var b=ball(hat,leaf,Math.sin(a+.26)*.52,.05,Math.cos(a+.26)*.52,.05,.1,.05);b.rotation.set(Math.cos(a)*.8,0,-Math.sin(a)*.8);}return 0;},
  takiya:function(hat,d,gold){
   var band=cyl(hat,.462,.49,.25,.125,painted('hat-'+d.t,d.gear),true),uv=band.geometry.attributes.uv;      // flipY=false: переворачиваем узор
   for(var i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
   cyl(hat,.25,.462,.09,.295,W.mat(d.gear));cyl(hat,.09,.11,.03,.35,gold);return .38;},
  // бөрік: меховой обод и круглый бархатный верх
  borik:function(hat,d,gold){lathe(hat,[[.47,.05],[.47,.22],[.4,.38],[.24,.49],[0,.53]],W.mat(d.gear));fur(hat,d.fur,.47,.12,.06);
   for(var i=0;i<4;i++){var o=mesh(hat,new T.TorusGeometry(.47,.014,6,20,PI/2),gold,0,.05,0);o.scale.y=1.02;o.rotation.y=i*PI/2;}return .55;},
  // тымақ: меховой, с ушами и назатыльником
  tymaq:function(hat,d,gold){lathe(hat,[[.47,.05],[.46,.24],[.36,.42],[.2,.54],[0,.6]],W.mat(d.gear));fur(hat,d.fur,.47,.135,.08);
   var m=W.mat(d.fur);[-1,1].forEach(function(s){ball(hat,m,s*.47,-.2,-.05,.075,.27,.19);});nape(hat,W.mat(d.fur),.49,.53,.42,-.17,PI);
   ball(hat,gold,0,.6,0,.06,.05,.06);return .6;},
  // дулыға: шлем со шпилем и конским волосом
  helmet:function(hat,d,gold){lathe(hat,[[.5,-.02],[.5,.12],[.45,.3],[.3,.5],[.12,.64],[.05,.72],[0,.8]],W.mat(d.gear));
   lathe(hat,[[.5,-.03],[.525,-.03],[.525,.08],[.5,.08]],gold);
   for(var i=0;i<8;i++){var a=i*PI/4;ball(hat,gold,Math.sin(a)*.485,.17,Math.cos(a)*.485,.03,.03,.03);}
   ball(hat,gold,0,.74,0,.07,.05,.07);
   var g=new T.Group(),m=W.mat(d.plume);g.position.y=.8;hat.add(g);ball(g,m,0,.08,-.02,.07,.12,.07);ball(g,m,0,.1,-.14,.08,.07,.13);ball(g,m,0,.0,-.27,.065,.13,.07);ball(g,m,0,-.16,-.31,.045,.13,.05);
   nape(hat,W.mat(d.mail),.495,.55,.42,-.2,PI*1.15);nape(hat,gold,.55,.555,.04,-.42,PI*1.15);return 0;},
  // ханский мұрақ: мех, бархат и золотые зубцы
  crown:function(hat,d,gold){lathe(hat,[[.45,.05],[.47,.3],[.4,.5],[.22,.62],[0,.66]],W.mat(d.gear));fur(hat,d.fur,.47,.12,.04);
   for(var i=0;i<8;i++){var a=i*PI/4,o=mesh(hat,new T.ConeGeometry(.1,.34,4),gold,Math.sin(a)*.475,.3,Math.cos(a)*.475);o.rotation.y=a;o.scale.z=.35;
    ball(hat,W.mat(i%2?'#c8302a':'#1fa877'),Math.sin(a)*.505,.25,Math.cos(a)*.505,.032,.04,.032);}
   ball(hat,gold,0,.68,0,.08,.08,.08);ball(hat,W.mat('#c8302a'),0,.79,0,.05,.06,.05);return 0;},
  // сәукеле: высокий конус, подвески у лица и фата сзади
  saukele:function(hat,d,gold,swing){lathe(hat,[[.46,.05],[.4,.3],[.27,.68],[.2,.9],[.12,.96],[0,.98]],W.mat(d.gear));fur(hat,d.fur,.47,.1,.04);
   [[.418,.24],[.32,.54],[.225,.83]].forEach(function(r){lathe(hat,[[r[0]-.005,r[1]-.03],[r[0]+.014,r[1]-.03],[r[0]-.004,r[1]+.03],[r[0]-.03,r[1]+.03]],gold);});
   for(var i=0;i<8;i++){var a=i*PI/4;ball(hat,W.mat(i%2?'#ffffff':'#2fb59a'),Math.sin(a)*.385,.38,Math.cos(a)*.385,.036,.045,.036);}
   ball(hat,gold,0,1.0,0,.06,.06,.06);
   [-1,1].forEach(function(s){for(var k=0;k<5;k++)ball(hat,k%2?W.mat('#c8302a'):gold,s*.5,-.12-k*.085,.12,.035,.042,.035);});
   var v=cloth('cape-'+d.t,'#fffaf0',.8,1.15,1.7);v.position.set(0,.06,-.62);v.frustumCulled=false;hat.add(v);swing.push({o:v,k:.55,x:.12});return 0;}
 };
 var BACK={
  cape:function(g,d,gold,swing){var c=cloth('cape-'+d.t,d.gear,.8,1.25,1.65);c.position.set(0,2.5,-.27);c.frustumCulled=false;g.add(c);swing.push({o:c,k:.85,x:.06});
   [-1,1].forEach(function(s){ball(g,gold,s*.33,2.49,-.2,.075,.075,.05);});},
  shield:function(g,d,gold){var s=new T.Group();s.position.set(0,2.02,-.36);s.rotation.x=-PI/2-.08;g.add(s);
   lathe(s,[[.5,0],[.46,.05],[.25,.12],[0,.15]],W.mat('#a32a2a'));cyl(s,.5,.5,.03,-.015,W.mat('#5a2f1a'));
   var r=mesh(s,new T.TorusGeometry(.49,.035,8,32),gold);r.rotation.x=PI/2;r=mesh(s,new T.TorusGeometry(.27,.02,6,28),gold,0,.115,0);r.rotation.x=PI/2;
   ball(s,gold,0,.15,0,.1,.07,.1);for(var i=0;i<6;i++){var a=i*PI/3;ball(s,gold,Math.sin(a)*.38,.085,Math.cos(a)*.38,.035,.03,.035);}},
  // домбыра наискосок: корпус, гриф, струны
  dombra:function(g,d,gold){var o=new T.Group(),wood=W.mat('#8a4a22'),top=W.mat('#e8b26a'),dark=W.mat('#3a1f12');o.position.set(-.12,1.75,-.36);o.rotation.z=-.55;g.add(o);
   ball(o,wood,0,0,0,.33,.42,.12);ball(o,top,0,0,-.035,.29,.38,.1);ball(o,dark,0,.06,-.13,.06,.06,.015);
   var n=mesh(o,new T.BoxGeometry(.085,1.05,.07),wood,0,.85,-.03);for(var i=0;i<6;i++)mesh(o,new T.BoxGeometry(.095,.018,.08),gold,0,.5+i*.14,-.032);
   mesh(o,new T.BoxGeometry(.13,.22,.08),dark,0,1.45,-.03);[-1,1].forEach(function(s){ball(o,gold,s*.1,1.45,-.03,.045,.03,.03);
    mesh(o,new T.BoxGeometry(.008,1.55,.008),W.mat('#fffaf0'),s*.02,.6,-.142);});mesh(o,new T.BoxGeometry(.16,.025,.03),dark,0,-.18,-.13);},
  // беркут на плече
  eagle:function(g){var o=new T.Group(),br=W.mat('#5a3820'),lt=W.mat('#a8713a'),ye=W.mat('#ffc02e'),bk=W.mat('#1d1412');o.position.set(-.68,2.72,.02);o.rotation.y=.2;o.scale.setScalar(.9);g.add(o);
   ball(o,br,0,.1,0,.17,.27,.18).rotation.x=-.2;ball(o,lt,0,.13,.08,.12,.2,.12);ball(o,lt,0,.42,.06,.125,.125,.135);
   var b=mesh(o,new T.ConeGeometry(.05,.14,8),ye,0,.4,.22);b.rotation.x=PI/2+.5;
   [-1,1].forEach(function(s){var w=ball(o,br,s*.17,.08,-.06,.055,.3,.17);w.rotation.x=.25;ball(o,bk,s*.085,.45,.14,.025,.028,.025);ball(o,ye,s*.07,-.17,.06,.045,.04,.08);});
   var t=mesh(o,new T.BoxGeometry(.18,.32,.05),br,0,-.24,-.2);t.rotation.x=.35;}
 };
 function make(d){
  var g=new T.Group(),b=new T.Group(),hat=new T.Group(),gold=W.mat('#ffd35a'),swing=[],i;
  hat.position.set(0,3.5,-.02);hat.scale.z=1.13;hat.rotation.x=-.08;g.add(hat);
  var top=HATS[d.hat3d](hat,d,gold,swing);
  if(d.uki){var white=W.mat('#fffaf0');ball(hat,gold,0,top,0,.06,.05,.06);
   [[0,.09,0,.07,.11],[.05,.2,.01,.06,.12],[-.05,.24,0,.055,.12],[.01,.37,0,.045,.12]].forEach(function(u){ball(hat,white,u[0],top+u[1],u[2],u[3],u[4],u[3]);});}
  if(d.locks)hairdo(g,d,gold,swing);
  if(d.back)BACK[d.back](b,d,gold,swing);
  obj.add(g);obj.add(b);obj.updateMatrixWorld(true);
  var tip=new T.Object3D();tip.position.set(0,obj.worldToLocal(new T.Box3().setFromObject(hat).max.clone()).y,0);g.add(tip);      // верх шапки
  head.attach(g);chest.attach(b);
  return{g:g,b:b,swing:swing,tip:tip};
 }
 var cur=null;
 return{swing:null,tip:null,use:function(d){if(cur)cur.g.visible=cur.b.visible=false;cur=d.hat3d?sets[d.id]:null;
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
 this.setSkin=function(i){
  if(want===i)return;
  want=i;var d=model(kind,i);
  self.glowOn=false;if(!M)old.root.visible=false;                 // пока модель грузится, прежнего героя не показываем
  loadModel(kind,d).then(function(m){return texture(d.set,d.t).then(function(t){
   if(want!==i)return;var had=!!m.mat.map;m.mat.map=t;if(!had)m.mat.needsUpdate=true;if(m.gear)m.gear.use(d);show(m);});})
  .catch(function(e){console.warn('Модель героя не загрузилась:',e);if(want===i){old.setSkin(0);show(null);want=-1;}});
 };
 this.update=function(dt,st){
  if(!M){old.update(dt,st);return;}
  var md=st.mode,name=M.map[md]||M.map.idle,a=M.acts[name];
  if(M.cur!==a){a.reset();a.enabled=true;a.setEffectiveWeight(1).setEffectiveTimeScale(1).play();
   if(M.cur)M.cur.crossFadeTo(a,md==='run'?.12:.09,false);M.cur=a;}
  var run=md==='run';a.paused=run||(a.paused&&!!ONCE[name]);
  if(run){var p=(st.ph||0)/(PI*2);a.time=(p-Math.floor(p))*a.getClip().duration;}
  M.mix.update(dt);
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
