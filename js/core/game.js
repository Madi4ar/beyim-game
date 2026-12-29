/* Игровой процесс: физика героя, спавн, столкновения, ворота с вопросами, бусты, Fever,
   обучение на дороге, камера, управление и главный цикл */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var W=Z.W,U=Z.U,A=Z.A,S=Z.save,P=Z.P,L=Z.L,Lf=Z.Lf,T=THREE;
var G=Z.G={};
if(!W.ok){document.getElementById('noglText').textContent=L('noGL');document.getElementById('noglLink').textContent=L('classic');
 document.getElementById('nogl').classList.remove('hidden');return;}
var LANE=W.LANE,PI=Math.PI,rnd=Math.random,abs=Math.abs,min=Math.min,max=Math.max;
var GRAV=36,JUMP_V=11.2,AIR=2*JUMP_V/GRAV,SLIDE_T=.7,MAXSPD=30,ACC=.12,SPAWN_Z=-120;
// Слоу-мо перед воротами: скорость времени и окно (в секундах пути до ворот), когда оно включено
var SLOW=.4,SLOW_FROM=1.8,SLOW_TO=.3;
// Плавный подход к цели без рывка и без перелёта; s — {p, v}, w — жёсткость
function spring(s,to,w,dt){var e=s.p-to,t=(s.v+w*e)*dt,k=Math.exp(-w*dt);s.p=to+(e+t)*k;s.v=(s.v-w*t)*k;}
var sx1={p:0,v:0},sr={p:0,v:0};
var PW_COL={magnet:'#ff6b7a',shield:'#5ec0f5',x2:'#ffd84d',heart:'#ff6b8a'};

/* === ГЕРОИ === */
var heroes=[new Z.Hero(0),new Z.Hero(1)],hero=heroes[0];
heroes.forEach(function(h){W.scene.add(h.root);h.root.visible=false;});
var pShadow=W.shadow(1.1,1.1);W.scene.add(pShadow);
var shieldBub=new T.Mesh(new T.SphereGeometry(1.15,20,14),W.basic('#5ec0f5',{op:.22,add:true}));
W.scene.add(shieldBub);shieldBub.visible=false;
function useHero(h,skin){for(var i=0;i<2;i++)heroes[i].root.visible=i===h;hero=heroes[h];hero.setSkin(skin);}

/* === СОСТОЯНИЕ === */
var mode='menu',view='front',tAll=0;       // mode: menu, count, play, pause, dying, over
var pl={x:0,vx:0,lane:1,prevLane:1,y:0,vy:0,slide:0,slideQ:false,jumpBuf:0,air:0,flipOn:false,flip:0,ph:0,rotY:0,rotV:0,hurt:0,invul:0};
var run={};
G.lastSet=0;
var gate={g:W.makeGate(),on:false,z:0,z0:0,lane:-1,lastZ:0,q:null,idx:-1};
W.scene.add(gate.g);gate.g.visible=false;

/* === ПУЛ ОБЪЕКТОВ НА ДОРОГЕ === */
var pools={},live=[];
function spawnObj(kind,lane,z,y){
 var ob=W.OBST[kind],vr=ob?(rnd()*W.obstVariants(kind))|0:0,key=ob?kind+W.map+vr:kind,p=pools[key]||(pools[key]=[]),o=null;
 for(var i=0;i<p.length;i++)if(!p[i].on){o=p[i];break;}
 if(!o){var g=kind==='coin'?W.makeCoin():kind.indexOf('pw_')===0?W.makePower(kind.slice(3)):W.makeObst(kind,vr);
  W.scene.add(g);o={g:g,kind:kind,type:kind==='coin'?0:kind.indexOf('pw_')===0?2:1,def:W.OBST[kind]};p.push(o);}
 o.on=true;o.lane=lane;o.x=(lane-1)*LANE;o.z=z;o.y=y||0;o.zp=false;o.xp=false;o.mag=false;o.side=0;
 o.g.visible=true;o.g.position.set(o.x,o.y,z);o.g.rotation.set(0,0,0);o.g.scale.setScalar(1);
 if(o.type===0&&o.g.children[1])o.g.children[1].visible=o.y<.1;
 live.push(o);return o;
}
function kill(o){o.on=false;o.g.visible=false;}
function clearObjs(){for(var i=0;i<live.length;i++)kill(live[i]);live.length=0;}
function gateNear(z,r){return gate.on&&abs(gate.z-z)<(r||16);}

var OB_W={rock:.62,log:.95,beam:1.05,cart:.92};
function pickObst(){var r=rnd();return r<.3?'rock':r<.55?'log':r<.78?'beam':'cart';}
function pickPower(){var a=['magnet','shield','x2'];if(run.lives<3)a.push('heart','heart');return a[(rnd()*a.length)|0];}
function spawnRow(){
 var z=SPAWN_Z;if(gateNear(z,18))return;
 var lane=(rnd()*3)|0,k,n;
 if(run.pwD>230&&rnd()<.3){run.pwD=0;spawnObj('pw_'+pickPower(),lane,z);return;}
 if(rnd()<.32){n=5+((rnd()*4)|0);for(k=0;k<n;k++)spawnObj('coin',lane,z-k*2.2);return;}
 var kind=pickObst();spawnObj(kind,lane,z);
 var free=(lane+1+((rnd()*2)|0))%3;
 if(run.speed>17&&rnd()<.4){var o2=3-lane-free;spawnObj(pickObst(),o2,z-(rnd()<.5?0:3));}
 if((kind==='rock'||kind==='log')&&rnd()<.55){for(k=-3;k<=3;k++){var q=k/3.6;spawnObj('coin',lane,z+k*1.5,1.9*(1-q*q));}}
 else if(rnd()<.6)for(k=0;k<5;k++)spawnObj('coin',free,z+4-k*2.2);
}

/* === ВОПРОСЫ === */
function shuffle(a){for(var j=a.length-1;j>0;j--){var k=(rnd()*(j+1))|0,t=a[j];a[j]=a[k];a[k]=t;}return a;}
function pickQuestion(){
 var st=Z.SETS[run.si],n=st.items.length;
 if(!st.endless)return run.order[run.asked];
 var sum=0,i,w=[];                           // взвешенный выбор: ошибки возвращаются чаще
 for(i=0;i<n;i++){w[i]=run.recent.indexOf(i)>=0?0:S.weight(run.si,i);sum+=w[i];}
 var r=rnd()*sum;for(i=0;i<n;i++){r-=w[i];if(r<=0)break;}
 i=min(i,n-1);run.recent.push(i);if(run.recent.length>min(6,n-1))run.recent.shift();return i;
}
function spawnGate(){
 var st=Z.SETS[run.si];gate.idx=pickQuestion();gate.q=st.items[gate.idx];run.asked++;
 gate.lane=gate.lane<0?((rnd()*3)|0):(gate.lane+1+((rnd()*2)|0))%3;
 var flip=rnd()<.5,wi=0,signs=gate.g.userData.signs;
 for(var i=0;i<3;i++){var w;if(i===gate.lane)w=gate.q.answer;else{w=gate.q.wrong[flip?1-wi:wi];wi++;}W.drawSign(signs[i],w);}
 gate.z0=-max(110,run.speed*6.8);gate.z=gate.z0;gate.lastZ=gate.z0;gate.on=true;gate.g.visible=true;
 for(i=0;i<live.length;i++){var o=live[i];if(o.on&&abs(o.z-gate.z)<16)kill(o);}
 U.banner(gate.q.text,'q');
 U.progress(run.asked,st.endless?0:st.items.length);
 if(run.tut===3)U.hint('tGate');
}
function resolveGate(){
 gate.on=false;
 var ok=pl.lane===gate.lane,gx=(gate.lane-1)*LANE;
 var fixed=S.answer(run.si,gate.idx,ok);
 if(run.tut===3){run.tut=4;U.hint(null);P.tutorial=true;S.persist();}
 run.fbT=1.8;
 if(ok){
  run.combo++;run.correct++;if(run.combo>run.maxCombo)run.maxCombo=run.combo;
  var mult=min(5,1+Math.floor(run.combo/3)),quick=gate.lastZ<=gate.z0*.4;
  var pts=Math.round(10*mult*(quick?1.5:1)*(run.feverT>0?2:1));
  run.score+=pts;run.speed=min(MAXSPD,run.speed+.6);
  run.feverM+=.2;
  if(run.combo%3===0){pl.flipOn=true;if(pl.y<=0)doJump(true);}
  W.burst(gx,3.2,-1,70,W.CONF,10,false,-14,1.2);W.burst(gx,3.2,-1,16,['#fff6a8','#ffd84d'],7,true,-8,1);
  U.banner(gate.q.text,'ok',gate.q.answer);U.flash('70,230,130',.3);U.scoreBump();
  floatAt('+'+pts,pl.x,2.3,0,'#ffe14d',40);
  if(quick)setTimeout(function(){floatAt(L('quick'),pl.x,2.3,0,'#7fe0ff',26,-58);},250);
  if(fixed){run.fixes++;run.score+=5;mis('fix',1);setTimeout(function(){floatAt(L('fixed'),pl.x,2.3,0,'#8be07a',24,-100);},450);}
  if(mult>1&&run.combo%3===0){A.combo();floatScreen(L('combo')+' ×'+mult+'!','#ff8af0',48);}else A.ok();
  if(run.correct%3===1)A.say('right');                              // хвалит не каждый раз, чтобы не надоело
  A.vib(20);mis('correct',1);mis('combo',run.combo);
  if(run.combo>=10)S.ach('combo10');
  if(run.feverT<=0&&(run.feverM>=1||run.combo%5===0))startFever();
 }else{
  run.combo=0;run.lives--;run.mistakes.push(gate.q);
  U.banner(gate.q.text,'bad',gate.q.answer);U.flash('255,60,60');U.hearts(run.lives,run.lives);
  W.burst(pl.x,1.2,0,30,['#ff5a5a','#9aa4b5','#ffffff'],6,false,-10,.9);
  U.float(L('wrong'),innerWidth/2,fpK>.5?innerHeight*.4:toScreen(pl.x,2.4,0).y,'#ff6b6b',P.lang?38:30);A.bad();A.say('wrong');A.vib([40,40,80]);run.shake=.35;
  pl.hurt=.9;
  if(run.lives<=0)die();
 }
 U.combo(run.combo,min(5,1+Math.floor(run.combo/3)));
 gate.g.visible=false;U.flushAch();
}
function startFever(){run.feverT=6;run.feverM=0;run.fevers++;A.fever();A.feverMode=true;mis('fever',1);S.ach('first_fever');
 floatScreen(L('fever'),'#ffd84d',64);U.flash('255,210,80',.45);}
function mis(id,n){var f=S.track(id,n);for(var i=0;i<f.length;i++)U.toast('target',L('missionDone'),U.mText(f[i]));}

/* === ЭКРАННЫЕ ТЕКСТЫ === */
var pv=new T.Vector3();
function toScreen(x,y,z){pv.set(x,y,z);W.bend(pv);pv.project(W.cam);return{x:(pv.x+1)/2*innerWidth,y:(1-pv.y)/2*innerHeight};}
function floatAt(t,x,y,z,c,s,dy){var p=toScreen(x,fpK>.5?y-.2:y,fpK>.5?z-7:z);      // глазами героя надписи видны впереди
 U.float(t,p.x,p.y+(dy||0),c,s);}
function floatScreen(t,c,s){U.float(t,innerWidth/2,innerHeight*.42,c,s);}

/* === СТАРТ, ПАУЗА, КОНЕЦ === */
G.start=function(si){
 var st=Z.SETS[si];G.lastSet=si;
 U.show('');U.closeModal();U.hud(true);
 run={si:si,speed:st.spd,dist:0,score:0,dScore:0,coins:0,correct:0,combo:0,maxCombo:0,lives:3,asked:0,mistakes:[],
  objD:20,pwD:120,feverM:0,feverT:0,fevers:0,magnet:0,x2:0,shield:0,jumps:0,slides:0,fixes:0,
  cd:2.6,cdShown:'',fbT:0,gateWait:1.2,shake:0,freeze:0,ts:1,tsT:1,continued:false,deadT:0,
  order:shuffle(st.items.map(function(_,i){return i;})),recent:[],
  tut:P.tutorial?4:0,tutD:0,tutStep:null,curveT:6};
 if(P.startShield>0){P.startShield--;S.persist();run.shield=S.upTime('shield');}
 pl.x=0;pl.vx=0;pl.lane=1;pl.prevLane=1;pl.y=0;pl.vy=0;pl.slide=0;pl.slideQ=false;pl.jumpBuf=0;pl.air=0;pl.flipOn=false;pl.flip=0;pl.hurt=0;pl.invul=0;
 useHero(P.hero,P.sel[P.hero]);
 clearObjs();gate.on=false;gate.g.visible=false;gate.lane=-1;
 W.fx.clear();W.fxBig.clear();
 U.banner(null);U.hearts(3);U.coins(0);U.score(0);U.best(S.best(si));U.progress(0,st.endless?0:st.items.length);
 fpK=0;U.camBtn(!!P.cam);U.combo(0);U.fever(0,false);U.boosts([]);U.hint(null);
 A.feverMode=false;A.tempo=1;A.musicStart();A.say('start');
 mode='count';view='run';
};
G.pause=function(){if(mode!=='play'&&mode!=='count')return;run.prevMode=mode;mode='pause';A.hush();A.duck(true);U.pauseMenu();};
G.resume=function(){if(mode!=='pause')return;mode=run.prevMode||'play';A.duck(false);};
G.quit=function(){A.hush();A.musicStop();U.hud(false);G.toIdle();U.show('modes');};
G.playing=function(){return mode==='play'||mode==='count'||mode==='pause';};
G.toIdle=function(){if(mode==='menu')return;mode='menu';clearObjs();gate.on=false;gate.g.visible=false;U.hud(false);
 A.feverMode=false;pl.x=0;pl.y=0;pl.lane=1;useHero(P.hero,P.sel[P.hero]);};
function die(){mode='dying';run.deadSpd=run.speed;run.tsT=1;run.deadT=1.1;gate.on=false;gate.g.visible=false;A.duck(true);U.banner(null);U.hint(null);}
function afterDeath(){
 var st=Z.SETS[run.si],cost=Z.CONTINUE_PRICE;
 if(st.endless&&!run.continued&&run.correct>0){
  mode='offer';
  U.offerContinue(cost,P.coins+run.coins>=cost,function(yes){
   if(yes){var fromRun=min(run.coins,cost);run.coins-=fromRun;if(cost-fromRun>0)S.spend(cost-fromRun);
    run.continued=true;run.lives=1;run.speed=run.deadSpd;run.ts=run.tsT=1;pl.invul=2.5;pl.hurt=0;U.hearts(1);U.coins(run.coins);
    for(var i=0;i<live.length;i++)if(live[i].on&&live[i].z>-40)kill(live[i]);
    mode='play';run.fbT=.5;A.duck(false);A.go();}
   else finish(false);});
  return;}
 finish(false);
}
function finish(won){
 mode='over';run.lastWon=won;clearObjs();view='over';U.hud(false);U.hint(null);A.feverMode=false;
 var st=Z.SETS[run.si];
 var stars=st.endless?(run.correct>=15?3:run.correct>=8?2:run.correct>=3?1:0):(won?run.lives:0);
 var best=S.best(run.si),newBest=S.setResult(run.si,run.score,stars);
 S.addCoins(run.coins);P.stats.runs++;S.ach('first_run');if(P.stats.coins>=1000)S.ach('coins1000');
 mis('dist',Math.round(run.dist));if(won)mis('level',1);
 var xp=run.correct*10+run.maxCombo*5+stars*20+Math.round(run.dist/50),ups=S.addXP(xp);
 var almost=null;S.missions().forEach(function(m){if(!almost&&!m.done&&m.target-m.p<=max(2,Math.ceil(m.target*.3)))almost={n:m.target-m.p,m:U.mText(m)};});
 S.persist();
 if(won)A.win(P.hero);else A.lose();
 if(won){for(var k=0;k<4;k++)W.burst((k-1.5)*1.5,2,0,40,W.CONF,9,false,-10,1.4);}
 U.over({won:won,stars:stars,score:run.score,best:best,newBest:newBest,correct:run.correct,total:st.endless?0:st.items.length,
  maxCombo:run.maxCombo,coins:run.coins,xp:xp,dist:Math.round(run.dist),levelUps:ups,almost:almost,mistakes:run.mistakes,
  next:(won&&!st.endless&&st.lvl<3)?run.si+1:-1});
 U.flushAch();
}

/* === ДЕЙСТВИЯ ИГРОКА === */
function move(d){
 if(mode!=='play')return;var n=pl.lane+d;if(n<0||n>2)return;
 pl.prevLane=pl.lane;pl.lane=n;A.move();A.vib(8);if(gate.on)gate.lastZ=gate.z;
}
function doJump(flip){
 pl.vy=JUMP_V;pl.air=0;pl.slide=0;pl.slideQ=false;pl.jumpBuf=0;pl.flipOn=!!flip;A.jump(P.hero);run.jumps++;mis('jumps',1);
}
function jump(){if(mode!=='play')return;if(pl.y<=0.001)doJump(false);else pl.jumpBuf=.14;}
function slide(){
 if(mode!=='play')return;
 if(pl.y>0.05){pl.vy=min(pl.vy,-22);pl.slideQ=true;return;}
 if(pl.slide>0){pl.slideQ=pl.slide<.3;return;}        // кувырок доигрывается до конца; повтор — только сразу после него
 A.slide();run.slides++;mis('slides',1);pl.slide=SLIDE_T;
}
function land(){
 pl.flipOn=false;pl.flip=0;
 for(var i=0;i<8;i++)W.fx.spawn(pl.x+(rnd()-.5)*.6,.1,(rnd()-.5)*.4,(rnd()-.5)*3,rnd()*2,(rnd()-.5)*2,.45,'#8a8070',-4,2);
 if(pl.slideQ){pl.slideQ=false;slide();}
 if(pl.jumpBuf>0)doJump(false);
}

/* === СТОЛКНОВЕНИЯ === */
function hitFront(o){
 var bx=o.x,bz=o.z;
 W.burst(bx,.8,bz,26,o.kind==='rock'?['#9aa4b5','#c9ced8']:['#c9a27a','#8a5a34','#e3bf8f'],7,false,-14,.9);
 kill(o);
 if(run.tut<4){run.shake=.2;A.hit();return;}           // в обучении не наказываем
 if(run.feverT>0||pl.invul>0){A.shieldBreak();run.score+=2;return;}
 if(run.shield>0){run.shield=0;A.shieldBreak();floatAt(L('shield'),pl.x,2.2,0,'#7fe0ff',30);U.flash('90,190,255',.35);run.shake=.2;return;}
 run.lives--;run.combo=0;U.combo(0);U.hearts(run.lives,run.lives);
 run.shake=.5;run.freeze=.08;pl.hurt=1.2;pl.invul=1.6;
 U.flash('255,60,60');A.hit();A.vib([60,30,90]);floatAt(L('oops'),pl.x,2.4,0,'#ff6b6b',38);
 if(run.lives<=0)die();
}
function hitSide(o){                           // удар сбоку: отбрасывает назад, жизнь не отнимает
 if(o.side>0)return;o.side=.5;
 pl.lane=pl.prevLane;pl.vx=-pl.vx*.5;run.shake=.18;A.hit();A.vib(25);if(gate.on)gate.lastZ=gate.z;
}
function collide(o,dt){
 var d=o.def,zo=abs(o.z)<d.len+.35,xo=abs(pl.x-o.x)<OB_W[o.kind]+.33;
 var top=pl.y+(pl.slide>0?.75:1.55),yo=pl.y<d.y0+d.h&&top>d.y0;
 if(o.side>0)o.side-=dt;
 if(zo&&xo&&yo){if(o.zp&&!o.xp&&run.feverT<=0)hitSide(o);else hitFront(o);}
 o.zp=zo;o.xp=xo;
}
function pickup(o){
 if(o.type===0){var v=run.x2>0?2:1;run.coins+=v;run.score+=1;run.feverM+=.012;A.coin();mis('coins',v);
  W.burst(o.x,o.y+.8,o.z,6,['#ffd84d','#fff6a8'],3,false,-4,.4);}
 else{var k=o.kind.slice(3);A.power();A.vib(30);
  if(k==='heart'){run.lives=min(3,run.lives+1);U.hearts(run.lives);}
  else run[k]=S.upTime(k);
  W.burst(o.x,1.1,o.z,30,[PW_COL[k],'#ffffff'],6,false,-6,.8);
  floatAt(k==='heart'?'+1':k==='x2'?'×2':Z.TX.upName[k][P.lang]+'!',pl.x,2.4,0,PW_COL[k],30);}
 kill(o);
}

/* === ОБУЧЕНИЕ НА ДОРОГЕ === */
var TUT=[{d:20,k:'rock',need:'jump',hint:'tJump'},{d:58,k:'beam',need:'slide',hint:'tSlide'},{d:96,k:'cart',need:'side',hint:'tSide'}];
function tutorial(scroll){
 if(run.tut>=3)return;
 run.tutD+=scroll;var s=TUT[run.tut];
 if(!run.tutStep&&run.tutD>=s.d){run.tutStep=spawnObj(s.k,pl.lane,-38);run.tutDone=false;}
 var o=run.tutStep;if(!o)return;
 var done=s.need==='jump'?pl.y>.25:s.need==='slide'?pl.slide>0:pl.lane!==o.lane;
 if(done&&!run.tutDone){run.tutDone=true;run.tsT=1;U.hint(null);}
 if(!run.tutDone&&o.z>-8.5){run.tsT=.08;U.hint(s.hint);}
 if(!o.on||o.z>3){run.tutStep=null;run.tsT=1;U.hint(null);run.tut++;if(run.tut===3)run.gateWait=.6;}
}

/* === ОБНОВЛЕНИЕ === */
var camPos=new T.Vector3(.8,1.4,3.6),camLook=new T.Vector3(0,1,0),tp=new T.Vector3(),tl=new T.Vector3();
var cdLast='';
function updatePlay(dt){
 // замедление в обучении и стоп-кадр при ударе
 var spd=run.speed*(run.feverT>0?1.35:1);
 if(run.tut>=3&&mode==='play'){run.slow=gate.on&&gate.z>-spd*SLOW_FROM&&gate.z<-spd*SLOW_TO;run.tsT=run.slow?SLOW:1;}
 else run.slow=false;
 run.ts+=(run.tsT-run.ts)*min(1,dt*(run.slow?6:10));
 if(run.freeze>0){run.freeze-=dt;dt=0;}
 var rdt=dt;dt*=run.ts;                          // rdt — обычное время: в слоу-мо герой перестраивается без задержки
 var scroll=spd*dt;
 if(mode==='dying'){run.speed=max(0,run.speed-run.speed*dt*3);scroll=run.speed*dt;}
 run.dist+=scroll;
 // физика героя: пружина по x (плавный разгон и остановка), гравитация по y
 sx1.p=pl.x;sx1.v=pl.vx;spring(sx1,(pl.lane-1)*LANE,17,rdt);pl.x=sx1.p;pl.vx=sx1.v;
 if(pl.y>0||pl.vy>0){pl.air+=dt;pl.vy-=GRAV*dt*(pl.vy<0?1.2:1);pl.y+=pl.vy*dt;if(pl.y<=0){pl.y=0;pl.vy=0;land();}}
 if(pl.jumpBuf>0)pl.jumpBuf-=dt;
 if(pl.slide>0){pl.slide-=dt;if(pl.slide<=0&&pl.slideQ&&pl.y<=.05){pl.slideQ=false;slide();}}
 if(pl.flipOn){var f=min(1,pl.air/(AIR*.92));pl.flip=f*f*(3-2*f);}
 if(pl.hurt>0)pl.hurt-=dt;if(pl.invul>0)pl.invul-=dt;
 if(mode==='dying'){run.deadT-=dt/max(.05,run.ts);if(run.deadT<=0)afterDeath();}
 if(mode!=='play'&&mode!=='dying')return scroll;
 // таймеры бустов и Fever
 ['magnet','x2','shield'].forEach(function(k){if(run[k]>0)run[k]-=dt;});
 if(run.feverT>0){run.feverT-=dt;if(run.feverT<=0){A.feverMode=false;pl.invul=Math.max(pl.invul,1);}}      // секунда защиты после «Желдей»
 if(mode==='play'){
  run.speed=min(MAXSPD,run.speed+ACC*dt);A.tempo=(1+(run.speed-10)/40)*(run.tut>=3?.7+.3*run.ts:1);
  tutorial(scroll);
  if(run.tut>=3){run.objD-=scroll;run.pwD+=scroll;
   if(run.objD<=0){run.objD=max(13,run.speed*.95)+rnd()*7;spawnRow();}}
  // ворота
  if(gate.on){gate.z+=scroll;gate.g.position.z=gate.z;if(gate.z>=0)resolveGate();}
  else if(run.tut>=3){
   if(run.fbT>0){run.fbT-=dt;if(run.fbT<=0){var st=Z.SETS[run.si];
    if(!st.endless&&run.asked>=st.items.length){finish(true);return scroll;}U.banner(null);run.gateWait=.15;}}
   else if(run.gateWait>0){run.gateWait-=dt;if(run.gateWait<=0)spawnGate();}
  }
  // смена изгиба дороги
  run.curveT-=dt;if(run.curveT<=0){run.curveT=12+rnd()*10;W.curveTarget.set((rnd()-.5)*.006,-.0004-rnd()*.0018);}
 }
 // объекты
 for(var i=live.length-1;i>=0;i--){var o=live[i];
  if(!o.on){live.splice(i,1);continue;}
  o.z+=scroll;
  if(o.type===0){
   if(run.magnet>0&&o.z>-16&&o.z<1)o.mag=true;
   if(o.mag){var k=min(1,dt*9);o.x+=(pl.x-o.x)*k;o.y+=(pl.y-o.y)*k;o.z+=(0-o.z)*k*.6;}
   o.g.userData.spin.rotation.y+=dt*4;
   if(abs(o.x-pl.x)<.9&&abs(o.z)<.85&&abs(o.y+.75-(pl.y+.8))<1.3&&mode==='play')pickup(o);
  }else if(o.type===2){
   o.g.userData.ring.rotation.z+=dt*2;o.g.userData.icon.position.y=1.1+Math.sin(tAll*3)*.12;
   if(abs(o.x-pl.x)<1.1&&abs(o.z)<1&&mode==='play')pickup(o);
  }else if(mode==='play')collide(o,dt);
  if(o.on){o.g.position.set(o.x,o.y,o.z);if(o.z>10)kill(o);}
 }
 // таблички: подсветка выбранной дорожки
 if(gate.on){var me=pl.lane,near=gate.z>-50,signs=gate.g.userData.signs;
  for(i=0;i<3;i++){var s=signs[i],sel=near&&i===me,sc=s.g.scale.x+((sel?1.18:1)-s.g.scale.x)*min(1,dt*10);
   s.g.scale.setScalar(sc);s.glow.material.opacity=sel?.7+Math.sin(tAll*8)*.15:0;s.g.rotation.z=Math.sin(tAll*2.3+i)*.04;}}
 // частицы: пыль, след Fever
 if(pl.y<.05&&pl.slide<=0&&rnd()<.5)W.fx.spawn(pl.x+(rnd()-.5)*.4,.08,.3,(rnd()-.5)*1.5,rnd()*1.5,2,.4,'#6a6050',-2,2);
 if(pl.slide>0)W.fx.spawn(pl.x+(rnd()-.5)*.6,.1,.2,(rnd()-.5)*3,rnd()*2,3,.35,'#ffffff',-3,2);
 if(run.feverT>0||hero.glowOn){for(var q=0;q<(run.feverT>0?3:1);q++)if(fpK>.5)W.fx.spawn(pl.x+(rnd()<.5?-1:1)*(1+rnd()*1.6),.4+rnd()*2.6,-9,0,0,16,.6,rnd()<.5?'#ffd84d':'#ff9f1c',0,1);else W.fx.spawn(pl.x+(rnd()-.5)*.5,pl.y+.3+rnd()*1.2,.4,(rnd()-.5),rnd(),2+rnd()*2,.6,rnd()<.5?'#ffd84d':'#ff9f1c',0,1);}
 // HUD
 run.dScore+=(run.score-run.dScore)*min(1,dt*8);U.score(Math.round(run.dScore));U.coins(run.coins);
 U.fever(run.feverT>0?run.feverT/6:run.feverM,run.feverT>0);
 var bl=[];if(run.magnet>0)bl.push({k:'magnet',p:run.magnet/S.upTime('magnet')});
 if(run.shield>0)bl.push({k:'shield',p:run.shield/S.upTime('shield')});if(run.x2>0)bl.push({k:'x2',p:run.x2/S.upTime('x2')});
 U.boosts(bl);
 return scroll;
}

function wrap(a){return a-PI*2*Math.round(a/(PI*2));}      // угол в пределах ±π
function updateHero(dt){
 var md='idle',runSt=mode==='play'||mode==='dying'||mode==='pause'||mode==='offer';
 if(mode==='count'){md=run.cd<.5?'run':'idle';}
 else if(runSt){md=mode==='dying'||mode==='offer'?'dead':pl.hurt>.75?'hurt':pl.slide>0?'slide':pl.y>.05?'jump':'run';}
 else if(mode==='over')md=run.lastWon&&U.cur==='over'?'win':'idle';
 if(mode==='play'||mode==='count')pl.ph+=dt*(run.speed*.75+4)*(run.ts||1);
 var face=(mode==='menu'||mode==='over')?0:(mode==='count'&&run.cd>1.6)?0:PI;
 // в «Героях» — ровное медленное вращение, иначе — плавный поворот кратчайшим путём
 if(view==='heroes'){pl.rotV+=(.6-pl.rotV)*min(1,dt*4);pl.rotY+=pl.rotV*dt;}
 else{sr.p=pl.rotY;sr.v=pl.rotV;spring(sr,pl.rotY+wrap(face-pl.rotY),6,dt);pl.rotY=sr.p;pl.rotV=sr.v;}
 pl.rotY=wrap(pl.rotY);
 hero.root.position.set(pl.x,pl.y,0);
 hero.root.rotation.y=pl.rotY-(runSt?pl.vx*.035:0);
 if(mode!=='pause')hero.update(dt,{mode:md,ph:pl.ph,t:tAll,flip:runSt&&pl.flipOn?pl.flip:0,roll:pl.slide>0?min(1,(1-pl.slide/SLIDE_T)*1.15):0,lean:runSt?pl.vx/12:0});
 hero.root.visible=!(pl.invul>0&&mode==='play'&&Math.sin(tAll*40)>0);
 // своими глазами видны только руки: голова и шапка не рисуются, руки чуть подняты в кадр
 if(hero.firstPerson)hero.firstPerson(fpK>.6);else if(fpK>.6)hero.root.visible=false;
 if(fpK>.6){var wide=innerWidth>innerHeight;hero.root.position.y+=wide?.27:.44;hero.root.position.z=wide?-.5:-.42;      // на широком экране руки ниже: срез рукава не виден
 if(pl.slide>0)hero.root.visible=false;}
 pShadow.position.set(pl.x,.03,0);var sh=1.1/(1+pl.y*.5);pShadow.scale.set(sh,1,sh);
 shieldBub.visible=runSt&&fpK<.5&&(run.shield>0||run.feverT>1.5||run.feverT>0&&Math.sin(run.feverT*26)>-.2);    // под конец «Желдей» мигает
 if(shieldBub.visible){shieldBub.position.set(pl.x,pl.y+.95,0);shieldBub.material.color.set(run.feverT>0?'#ffd84d':'#5ec0f5');
  shieldBub.material.opacity=.18+Math.sin(tAll*6)*.06;shieldBub.scale.setScalar(1+Math.sin(tAll*5)*.03);}
}

/* Вид глазами героя: fpK 0 — камера сзади, 1 — в глазах. Падение и отсчёт показываем сзади */
var fpK=0,fpY=1.72,fpEye=new T.Vector3(),fpLook=new T.Vector3(),head=null;
function firstPerson(){return !!P.cam&&view==='run'&&(mode==='play'||mode==='pause'||mode==='count'&&run.cd<1.1);}
G.toggleCam=function(){if(mode!=='play'&&mode!=='count')return;P.cam=P.cam?0:1;S.persist();U.camBtn(!!P.cam);
 U.float(L(P.cam?'camEyes':'camBack'),innerWidth/2,innerHeight*.5,'#ffffff',24);};
function updateFirst(dt){
 if(mode==='pause')return;
 var on=firstPerson();fpK+=((on?1:0)-fpK)*(1-Math.exp(-dt*(on?6:9)));if(on&&fpK>.995)fpK=1;else if(!on&&fpK<.005)fpK=0;
 var low=pl.slide>0&&mode==='play',bob=mode==='play'&&pl.y<=.05&&!low?Math.sin(pl.ph*2)*.022:0;
 fpY+=((low?.72:1.72)-fpY)*(1-Math.exp(-dt*(low?16:10)));
 fpEye.set(pl.x,fpY+pl.y*.92+bob,-.12);fpLook.set(pl.x*.97+pl.vx*.05,fpY-.62+pl.y*.7+(low?.45:0),-9);
}
function updateCamera(dt){
 var k=1-Math.exp(-dt*(view==='run'&&mode==='play'?9:3.2)),fov=W.baseFov;
 var portrait=innerWidth<innerHeight;
 if(view==='run'){
  tp.set(pl.x*.55,(portrait?3.7:3.2)+pl.y*.35,portrait?6.8:6);tl.set(pl.x*.75,1.1+pl.y*.25,-8);
  if(mode==='play'||mode==='dying')fov+=(run.speed-11)*.35+(run.feverT>0?7:0)-(run.slow?7:0);
 }else if(view==='heroes'){                    // герой не должен прятаться за вкладками и костюмами
  if(portrait){tp.set(0,1.25,4.6);tl.set(0,.75,0);}
  else if(innerHeight<=560){tp.set(1.15,1.2,3.6);tl.set(1.15,.95,0);}      // телефон набок: герой слева, костюмы справа
  else{tp.set(0,1.25,4.7);tl.set(0,.5,0);}}
 else if(view==='over'){tp.set(1.1,1.5,portrait?5.2:3.8);tl.set(0,portrait?.7:1.1,0);}
 else{tp.set(1.1,1.45,portrait?4.3:4);tl.set(-.15,portrait?.55:1.1,0);}
 camPos.lerp(tp,k);camLook.lerp(tl,k);
 var c=W.cam;c.position.copy(camPos);
 if(run.shake>0){run.shake-=dt;var m=run.shake*.5;c.position.x+=(rnd()-.5)*m;c.position.y+=(rnd()-.5)*m;}
 updateFirst(dt);
 if(fpK>0){var e=fpK*fpK*(3-2*fpK);c.position.lerp(fpEye,e);tl.copy(camLook).lerp(fpLook,e);c.lookAt(tl);fov+=6*e;}
 else c.lookAt(camLook);
 if(view==='run')c.rotation.z+=-pl.vx*(.004-.0015*fpK);
 c.fov+=(fov-c.fov)*min(1,dt*3);c.updateProjectionMatrix();
}

/* === КАДР === */
var last=performance.now(),qAcc=0,qN=0,qPrev=0,qStop=false;
function frame(now){
 requestAnimationFrame(frame);
 var dt=min(.05,(now-last)/1000);last=now;if(!(dt>0))return;
 tAll+=dt;
 var scroll=0;
 if(mode==='count'){
  run.cd-=dt;var n=run.cd>.6?String(Math.ceil((run.cd-.6)/.66)):run.cd>0?L('go'):'';
  if(n!==cdLast){cdLast=n;U.countdown(n);if(n===L('go'))A.go();else if(n)A.tick();}
  if(run.cd<=0){mode='play';U.countdown('');cdLast='';}
 }
 if(mode==='play'||mode==='dying')scroll=updatePlay(dt);
 if(mode!=='pause')W.update(dt,scroll);
 if(mode==='menu'||mode==='over'){W.curveTarget.set(.0016,-.0011);}
 updateHero(dt);updateCamera(dt);
 document.body.classList.toggle('slowmo',!!run.slow&&(mode==='play'||mode==='pause'));
 W.render();
 // автокачество: если FPS долго ниже 55 — снижаем разрешение; если это не помогло, возвращаем чёткость
 if(mode==='play'&&!qStop){qAcc+=dt;qN++;if(qAcc>3){var fps=qN/qAcc;qAcc=0;qN=0;
  if(qPrev&&fps<qPrev+2){W.quality+=.15;W.resize();qStop=true;}
  else if(fps<55&&W.quality>.75){qPrev=fps;W.quality-=.15;W.resize();W.decGap+=1.5;}
  else qPrev=0;}}
}

/* === ВИД КАМЕРЫ ПО ЭКРАНУ === */
G.view=function(name){if(!name)return;view=name==='heroes'?'heroes':name==='over'?'over':'front';
 if(name==='heroes'){U.hp.h=P.hero;U.hp.i=P.sel[P.hero];}};
G.preview=function(h,i){useHero(h,i);};
G.celebrate=function(){W.burst(0,1.4,0,60,W.CONF,7,false,-10,1.2);A.levelUp();};
G.setMap=function(m){W.setMap(m);};
G.dbg=function(){return{hero:hero,mode:mode,view:view,run:run,pl:pl,live:live.length,gate:{on:gate.on,z:gate.z}};};

/* === УПРАВЛЕНИЕ === */
window.addEventListener('keydown',function(e){
 var k=e.key;A.ensure();
 if(U.modalOpen()){if(k==='Escape'){if(mode==='pause')G.resume();U.closeModal();}return;}
 if(mode==='play'){
  if(e.repeat){e.preventDefault();return;}                 // удержание клавиши — одно действие
  if(k==='ArrowLeft'||k==='a'||k==='A'||k==='ф'||k==='Ф')move(-1);
  else if(k==='ArrowRight'||k==='d'||k==='D'||k==='в'||k==='В')move(1);
  else if(k==='ArrowUp'||k==='w'||k==='W'||k==='ц'||k==='Ц'||k===' ')jump();
  else if(k==='ArrowDown'||k==='s'||k==='S'||k==='ы'||k==='Ы')slide();
  else if(k==='c'||k==='C'||k==='с'||k==='С')G.toggleCam();
  else if(k==='Escape'||k==='p'||k==='P'||k==='з'||k==='З')G.pause();
  else return;
  e.preventDefault();return;
 }
 if(k==='Enter'||k===' '){if(U.cur==='menu')U.show('modes');else if(U.cur==='modes')G.start(P.lang*4);else if(U.cur==='over')G.start(G.lastSet);e.preventDefault();}
 else if(k==='Escape'&&(U.cur==='modes'||U.cur==='shop'||U.cur==='missions'||U.cur==='heroes')){G.preview(P.hero,P.sel[P.hero]);U.show('menu');}
});
var sx=0,sy=0,tracking=false,fired=false;
function uiTarget(e){return e.target.closest&&e.target.closest('button,.screen,.modal,a');}
document.addEventListener('pointerdown',function(e){A.ensure();if(uiTarget(e))return;sx=e.clientX;sy=e.clientY;tracking=true;fired=false;},{passive:true});
document.addEventListener('pointermove',function(e){
 if(!tracking||fired)return;var dx=e.clientX-sx,dy=e.clientY-sy,lim=Math.max(22,Math.min(innerWidth,innerHeight)*.05);
 if(abs(dx)>lim&&abs(dx)>abs(dy)){fired=true;move(dx>0?1:-1);}
 else if(abs(dy)>lim){fired=true;if(dy<0)jump();else slide();}
},{passive:true});
document.addEventListener('pointerup',function(e){
 if(!tracking)return;tracking=false;
 if(!fired&&mode==='play'&&!uiTarget(e))move(e.clientX<innerWidth/2?-1:1);
},{passive:true});
document.addEventListener('pointercancel',function(){tracking=false;});
document.addEventListener('contextmenu',function(e){e.preventDefault();});
['gesturestart','gesturechange','dblclick'].forEach(function(ev){document.addEventListener(ev,function(e){e.preventDefault();},{passive:false});});
document.addEventListener('visibilitychange',function(){if(document.hidden)G.pause();});
window.addEventListener('resize',function(){if(mode!=='menu')U.layout();});

/* === ЗАПУСК === */
document.documentElement.lang=P.lang?'ru':'kk';
W.setMap(P.map);useHero(P.hero,P.sel[P.hero]);
U.show('menu');
requestAnimationFrame(frame);
})();
