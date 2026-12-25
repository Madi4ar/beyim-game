/* Интерфейс на HTML поверх 3D-сцены: экраны, HUD, модальные окна, всплывающие тексты */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var U=Z.U={},L=Z.L,Lf=Z.Lf,P=Z.P,S=Z.save,A=Z.A;
function $(id){return document.getElementById(id);}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function coins(n){return '<span class="coin-amt"><i class="ic-coin"></i>'+n+'</span>';}
function stars(n,tot){var h='';for(var i=0;i<(tot||3);i++)h+='<i class="star'+(i<n?' on':'')+'"></i>';return h;}
var SET_COL=[['#7fc8ff','#3a8de0','#22609e'],['#8be07a','#3fae4a','#2a7a32'],['#ffd166','#ff9f1c','#c96a0a'],['#ff8a8a','#e0403a','#9e2420']];
var SET_IC=[Z.ic('infinity'),'1','2','3'];
var ACH_IC={first_run:'footprints',first_fever:'flame',correct100:'check-check',correct500:'graduation-cap',coins1000:'coins',combo10:'zap',stars_all:'sparkles',streak7:'calendar-check',first_skin:'shirt',level5:'award',level10:'crown',proverbs50:'scroll-text'};

/* === ЭКРАНЫ === */
var SCREENS=['menu','modes','heroes','maps','shop','missions','over'];
U.cur='';
U.show=function(name){
 for(var i=0;i<SCREENS.length;i++)$(SCREENS[i]).classList.toggle('hidden',SCREENS[i]!==name);
 U.cur=name;if(R[name])R[name]();
 if(Z.G&&Z.G.view)Z.G.view(name);
 if(name==='menu')setTimeout(U.dailyCheck,400);
};
U.refresh=function(){if(R[U.cur])R[U.cur]();};
var R={};

R.menu=function(){
 var need=S.xpNeed(P.level),un=S.unclaimed(),pend=S.streakPending();
 $('menu').innerHTML=
 '<div class="topbar">'+
  '<button class="pill lvl-badge" data-act="level"><span class="lvl-num">'+P.level+'</span><span><span class="lvl-t">'+L('lvl')+'</span><span class="xpbar"><i style="width:'+Math.round(P.xp/need*100)+'%"></i></span></span></button>'+
  '<div class="grow"></div>'+
  '<div class="pill">'+coins(P.coins)+'</div>'+
  '<div class="pill streak-flame" title="'+L('streak')+'">'+Z.ic('flame')+''+(P.streak.count||0)+'</div>'+
  '<button class="icon-btn" data-act="settings" aria-label="settings">'+Z.ic('settings')+'</button>'+
 '</div>'+
 '<div class="logo"><h1>'+L('title')+'</h1><div class="orn"></div></div>'+
 '<div class="menu-bottom">'+
  '<div class="chips"><button class="chip'+(P.lang===0?' on':'')+'" data-act="lang" data-v="0">ҚАЗ</button><button class="chip'+(P.lang===1?' on':'')+'" data-act="lang" data-v="1">РУС</button></div>'+
  '<button class="btn btn-gold btn-big shine pulse" data-act="toModes">'+Z.ic('play')+''+L('play')+'</button>'+
  '<div class="nav">'+
   '<button class="btn" data-act="go" data-v="heroes"><b>'+Z.ic('shirt')+'</b>'+L('heroes')+'</button>'+
   '<button class="btn btn-violet" data-act="go" data-v="maps"><b>'+Z.ic('map')+'</b>'+L('maps')+'</button>'+
   '<button class="btn btn-green" data-act="go" data-v="shop"><b>'+Z.ic('shopping-cart')+'</b>'+L('shop')+'</button>'+
   '<button class="btn btn-red" data-act="go" data-v="missions">'+(un||pend?'<span class="badge">'+(un+(pend?1:0))+'</span>':'')+'<b>'+Z.ic('target')+'</b>'+L('missions')+'</button>'+
   '<button class="btn btn-glass nav-help" data-act="help"><b>'+Z.ic('circle-help')+'</b>'+L('help')+'</button>'+
  '</div>'+
 '</div>';
};

R.modes=function(){
 var base=P.lang*4,h='<div class="topbar"><button class="btn btn-sm btn-glass" data-act="go" data-v="menu">'+Z.ic('arrow-left')+''+L('back')+'</button><div class="grow"></div>'+
  '<div class="chips"><button class="chip'+(P.lang===0?' on':'')+'" data-act="lang" data-v="0">ҚАЗ</button><button class="chip'+(P.lang===1?' on':'')+'" data-act="lang" data-v="1">РУС</button></div></div>'+
  '<div class="mode-wrap scroll"><h2 class="screen-title">'+L('modeT')+'</h2><div class="path">';
 for(var j=0;j<4;j++){
  var si=base+j,st=Z.SETS[si],c=SET_COL[j],lock=!S.unlocked(si);
  if(j===1)h+='<div class="path-title">'+L('levels')+'</div>';
  h+='<button class="mode-card'+(lock?' locked':'')+'" style="--b1:'+c[0]+';--b2:'+c[1]+';--b3:'+c[2]+'" data-act="start" data-v="'+si+'">'+
   '<div class="mc-ic">'+(lock?Z.ic('lock'):SET_IC[j])+'</div><div><h3>'+(j===0?L('endless'):Z.TX.setName[P.lang][j])+'</h3>'+
   '<p>'+(j===0?Z.TX.setName[P.lang][0]+' • ':'')+st.items.length+' '+L('items')+' • '+L('best')+': '+S.best(si)+'</p>'+
   (lock?'<p>'+L('locked')+'</p>':'')+'</div><div class="stars">'+stars(S.stars(si))+'</div></button>';
 }
 $('modes').innerHTML=h+'</div></div>';
};

// Герои: 3D-модель видна в центре экрана, снизу — костюмы
U.hp={h:0,i:0};
R.heroes=function(){
 var h=U.hp.h,i=U.hp.i,sk=Z.SKINS[h][i],own=S.skinOwned(h,i),sel=P.hero===h&&P.sel[h]===i;
 var html='<div class="topbar"><button class="btn btn-sm btn-glass" data-act="heroBack">'+Z.ic('arrow-left')+''+L('back')+'</button><div class="grow"></div><div class="pill">'+coins(P.coins)+'</div></div>'+
  '<div style="flex:1"></div><div class="hero-tabs" role="tablist">';
 for(var k=0;k<2;k++)html+='<button class="hero-tab'+(h===k?' on':'')+'" role="tab" aria-selected="'+(h===k)+'" data-act="heroTab" data-v="'+k+'">'+Z.TX.heroName[P.lang][k]+'</button>';
 html+='</div><div class="skins">';
 for(k=0;k<Z.SKINS[h].length;k++){var s=Z.SKINS[h][k],o=S.skinOwned(h,k),c=Z.SKIN_COL[h][k];
  html+='<button class="skin'+(k===i?' sel':'')+'" data-act="skin" data-v="'+k+'">'+(o?'':'<span class="lock">'+Z.ic('lock')+'</span>')+
   '<div class="sw" style="background:linear-gradient(135deg,'+c.coat+' 50%,'+(h?c.pants:c.hat)+' 50%)"></div>'+
   Z.TX.skinName[P.lang][h][k]+'<small>'+(P.hero===h&&P.sel[h]===k?L('selected'):o?L('owned'):coins(s.price))+'</small></button>';}
 html+='</div><div class="hero-actions">';
 if(sel)html+='<button class="btn btn-green" data-act="heroBack">'+Z.ic('check')+''+L('selected')+'</button>';
 else if(own)html+='<button class="btn btn-green" data-act="selSkin">'+L('select')+'</button>';
 else html+='<button class="btn btn-gold"'+(P.coins<sk.price?' disabled':'')+' data-act="buySkin">'+L('buy')+' '+coins(sk.price)+'</button>'+
  (sk.lvl?'<span class="hud-small" style="align-self:center;margin-left:8px">'+Lf('orLvl',sk.lvl)+'</span>':'');
 var strip=$('heroes').querySelector('.skins'),sl=strip&&R.heroes.h===h?strip.scrollLeft:-1;R.heroes.h=h;
 $('heroes').innerHTML=html+'</div>';
 strip=$('heroes').querySelector('.skins');var on=strip.children[i];
 if(sl>=0)strip.scrollLeft=sl;                                  // лента не прыгает при выборе
 if(sl<0||on.offsetLeft<strip.scrollLeft||on.offsetLeft+on.offsetWidth>strip.scrollLeft+strip.clientWidth)
  strip.scrollLeft=on.offsetLeft-(strip.clientWidth-on.offsetWidth)/2;
};

// Карты: нажатие на карточку сразу меняет карту на фоне
R.maps=function(){
 var h='<div class="topbar"><button class="btn btn-sm btn-glass" data-act="go" data-v="menu">'+Z.ic('arrow-left')+''+L('back')+'</button></div>'+
  '<div class="mode-wrap"><h2 class="screen-title">'+L('mapT')+'</h2><div class="map-grid scroll">';
 for(var i=0;i<2;i++){var on=P.map===i;
  h+='<button class="map-card'+(on?' sel':'')+'" data-act="map" data-v="'+i+'" aria-pressed="'+on+'"><img src="img/ui/map'+i+'.jpg" alt="" draggable="false">'+
   '<span class="mp-in"><span><b>'+L('map'+i)+'</b><small>'+Z.TX.mapD[i][P.lang]+'</small></span><i class="mp-ok">'+(on?Z.ic('check'):'')+'</i></span></button>';}
 $('maps').innerHTML=h+'</div><button class="btn btn-gold btn-big" data-act="toModes">'+Z.ic('play')+''+L('play')+'</button></div>';
};

// Иконка буста: цветной круг с глифом Lucide
function pw(k,cls){return '<span class="pw'+(cls?' '+cls:'')+'" style="--c:'+Z.W.PCOL[k]+'">'+(k==='x2'?'<b>×2</b>':Z.ic(k))+'</span>';}
R.shop=function(){
 var h='<div class="topbar"><button class="btn btn-sm btn-glass" data-act="go" data-v="menu">'+Z.ic('arrow-left')+''+L('back')+'</button><div class="grow"></div><div class="pill">'+coins(P.coins)+'</div></div>'+
  '<div class="scroll" style="flex:1"><div class="shop-list"><h2 class="screen-title">'+L('upT')+'</h2>';
 ['magnet','shield','x2'].forEach(function(k){var l=P.up[k],pr=Z.UP_PRICE[l],pips='';
  for(var q=0;q<5;q++)pips+='<i'+(q<l?' class="on"':'')+'></i>';
  h+='<div class="up-row">'+pw(k)+'<div class="info"><h4>'+Z.TX.upName[k][P.lang]+' · '+S.upTime(k)+' '+L('sec')+'</h4><p>'+Z.TX.upDesc[k][P.lang]+'</p><div class="pips">'+pips+'</div></div>'+
   (l>=5?'<b>'+L('max')+'</b>':'<button class="btn btn-sm btn-gold"'+(P.coins<pr?' disabled':'')+' data-act="buyUp" data-v="'+k+'">'+coins(pr)+'</button>')+'</div>';});
 h+='<div class="up-row">'+pw('shield')+'<div class="info"><h4>'+L('startShield')+'</h4><p>'+L('startShieldD')+'</p><p>'+L('have')+P.startShield+'</p></div>'+
  '<button class="btn btn-sm btn-gold"'+(P.coins<Z.START_SHIELD_PRICE?' disabled':'')+' data-act="buyStart">'+coins(Z.START_SHIELD_PRICE)+'</button></div>';
 $('shop').innerHTML=h+'</div></div>';
};

function fmtTime(ms){var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h+':'+(m<10?'0':'')+m;}
R.missions=function(){
 var list=S.missions(),h='<div class="topbar"><button class="btn btn-sm btn-glass" data-act="go" data-v="menu">'+Z.ic('arrow-left')+''+L('back')+'</button><div class="grow"></div><div class="pill">'+coins(P.coins)+'</div></div>'+
  '<div class="scroll" style="flex:1"><div style="width:min(560px,100%);margin:0 auto">'+
  '<div class="sec-title">'+L('daily')+' <span class="hud-small">'+L('newIn')+fmtTime(S.msUntilReset())+'</span></div><div class="shop-list" style="margin:0">';
 list.forEach(function(m,i){
  h+='<div class="m-row"><div class="info"><h4>'+mText(m)+'</h4><div class="bar"><i style="width:'+Math.round(m.p/m.target*100)+'%"></i></div>'+
   '<div class="rw">'+m.p+' / '+m.target+' · '+coins(m.reward)+'</div></div>'+
   (m.claimed?'<b style="color:#3fae4a">'+Z.ic('check')+'</b>':'<button class="btn btn-sm btn-green'+(m.done?' pulse':'')+'"'+(m.done?'':' disabled')+' data-act="claim" data-v="'+i+'">'+L('claim')+'</button>')+'</div>';});
 h+='</div><div class="sec-title">'+L('streak')+'</div><div class="streak-row">';
 var pend=S.streakPending(),cnt=P.streak.last===S.today()?P.streak.count:(pend?pend-1:0);
 for(var d=1;d<=7;d++)h+='<div class="sday'+(d<=cnt?' got':'')+(pend===d?' today':'')+'">'+d+' '+L('day')+'<br>'+(d===7?Z.ic('gift'):coins(Z.STREAK[d-1]))+'</div>';
 h+='</div>'+(pend?'<div style="text-align:center;margin-top:10px"><button class="btn btn-gold pulse" data-act="streak">'+L('take')+' '+coins(Z.STREAK[pend-1])+'</button></div>':'');
 h+='<div class="sec-title">'+L('ach')+'</div><div class="ach-grid">';
 Z.ACH.forEach(function(a){h+='<div class="ach'+(P.ach[a]?' on':'')+'"><b>'+Z.ic(ACH_IC[a])+'</b>'+Z.TX.a[a][P.lang]+'</div>';});
 $('missions').innerHTML=h+'</div></div></div>';
};
function mText(m){return Z.TX.m[m.id][P.lang].replace('{n}',m.target);}
U.mText=mText;

/* === МОДАЛЬНЫЕ ОКНА === */
var modalCb=null;
U.modal=function(html,cb){$('modalCard').innerHTML=html;$('modal').classList.remove('hidden');modalCb=cb||null;};
U.closeModal=function(){$('modal').classList.add('hidden');modalCb=null;};
U.modalOpen=function(){return !$('modal').classList.contains('hidden');};
function toggles(){return '<div class="toggles"><button class="chip'+(P.sfx?' on':'')+'" data-act="tSfx">'+Z.ic('volume-2')+''+L('sound')+'</button><button class="chip'+(P.music?' on':'')+'" data-act="tMus">'+Z.ic('music')+''+L('music')+'</button></div>';}
// Что такое уровень: сколько осталось, как получить опыт и какие награды впереди
U.level=function(){
 var need=S.xpNeed(P.level),h='<h2 class="lv-h"><span class="lvl-num">'+P.level+'</span>'+Lf('lvN',P.level)+'</h2>'+
  '<div class="bar lv-bar"><i style="width:'+Math.round(P.xp/need*100)+'%"></i><b>'+P.xp+' / '+need+'</b></div><p>'+Lf('lvLeft',need-P.xp)+'</p>'+
  '<div class="lv-t">'+L('lvHow')+'</div>';
 ['check-check','zap','footprints'].forEach(function(ic,i){h+='<div class="lv-row"><span class="lv-ic">'+Z.ic(ic)+'</span><span>'+Z.TX.lvH[i][P.lang]+'</span></div>';});
 h+='<div class="lv-t">'+L('lvGive')+'</div><div class="lv-row"><span class="lv-ic g">'+Z.ic('coins')+'</span><span>'+Lf('lvNext',P.level+1)+'</span>'+coins('+'+50*(P.level+1))+'</div>';
 var by={};Z.SKINS.forEach(function(a,hh){a.forEach(function(s,i){if(s.lvl)(by[s.lvl]=by[s.lvl]||[]).push(Z.TX.skinName[P.lang][hh][i]);});});
 Object.keys(by).forEach(function(n){var got=P.level>=+n;
  h+='<div class="lv-row"><span class="lv-ic '+(got?'ok':'g')+'">'+Z.ic(got?'check':'shirt')+'</span><span>'+Lf('lvSkin',n)+'<small>'+by[n].join(', ')+'</small></span></div>';});
 U.modal(h+'<div class="btns"><button class="btn btn-gold" data-act="close">'+L('ok')+'</button></div>');
};
U.settings=function(){U.modal('<h2>'+Z.ic('settings')+'</h2>'+toggles()+'<div class="btns"><button class="btn btn-gold" data-act="help">'+Z.ic('circle-help')+''+L('help')+'</button><button class="btn" data-act="close">'+L('ok')+'</button></div>');};
U.help=function(){var h='<h2>'+L('helpT')+'</h2><ul class="help-list">';
 Z.TX.h.forEach(function(x,i){h+='<li data-i="'+(i+1)+'">'+x[P.lang]+'</li>';});
 U.modal(h+'</ul><div class="btns"><button class="btn btn-green" data-act="close">'+L('ok')+'</button></div>');};
U.pauseMenu=function(){
 var list=S.missions(),mh='';
 list.forEach(function(m){if(!m.claimed)mh+='<div class="m-row" style="padding:6px 10px;margin-top:6px;background:#eef3fb"><div class="info"><h4 style="font-size:14px;margin-bottom:4px">'+mText(m)+'</h4><div class="bar"><i style="width:'+Math.round(m.p/m.target*100)+'%"></i></div></div></div>';});
 U.modal('<h2>'+L('pause')+'</h2>'+toggles()+(mh?'<div style="text-align:left;margin-top:10px">'+mh+'</div>':'')+
  '<div class="btns"><button class="btn btn-green btn-big" data-act="resume">'+Z.ic('play')+''+L('resume')+'</button>'+
  '<button class="btn btn-gold" data-act="restart">'+Z.ic('rotate-ccw')+''+L('restart')+'</button><button class="btn" data-act="quit">'+L('menu')+'</button></div>');};
// Предложение продолжить: 5 секунд, кольцо обратного отсчёта
var contTimer=null;
U.offerContinue=function(cost,can,cb){
 var t=5;
 U.modal('<h2>'+L('cont')+'</h2><div class="ring" id="contRing" style="--p:100%"><b>5</b></div>'+
  '<div class="btns"><button class="btn btn-gold btn-big"'+(can?'':' disabled')+' data-act="contYes">'+Z.ic('play')+''+Lf('contFor',cost)+'</button><button class="btn" data-act="contNo">'+L('noThanks')+'</button></div>',cb);
 clearInterval(contTimer);var t0=Date.now();
 contTimer=setInterval(function(){var left=5-(Date.now()-t0)/1000,r=$('contRing');
  if(!r||left<=0){clearInterval(contTimer);if(modalCb){var c=modalCb;U.closeModal();c(false);}return;}
  r.style.setProperty('--p',(left/5*100)+'%');r.firstChild.textContent=Math.ceil(left);},50);
};
U.dailyCheck=function(){
 if(U.cur!=='menu'||U.modalOpen())return;
 var d=S.streakPending();if(!d)return;
 var h='<h2>'+L('streakT')+'</h2><p style="font-size:18px">'+Lf('streakD',d)+'</p><div class="streak-row">';
 for(var i=1;i<=7;i++)h+='<div class="sday'+(i<d?' got':'')+(i===d?' today':'')+'">'+i+'<br>'+(i===7?Z.ic('gift'):Z.STREAK[i-1])+'</div>';
 U.modal(h+'</div><p>'+(d===7?L('chest'):'')+'</p><div class="btns"><button class="btn btn-gold btn-big pulse" data-act="streak">'+L('take')+' '+coins(Z.STREAK[d-1])+'</button></div>');
};

/* === HUD === */
var hud=$('hud'),banner=$('banner'),bannerText=$('bannerText');
U.hud=function(on){hud.classList.toggle('hidden',!on);$('toasts').classList.toggle('run',!!on);if(on)U.layout();};
U.layout=function(){var b=banner.offsetTop+banner.offsetHeight;hud.style.setProperty('--hudTop',(banner.classList.contains('hide')?Math.max(10,b-banner.offsetHeight):b+8)+'px');};
U.hearts=function(n,lost){var h='';for(var i=0;i<3;i++)h+='<i class="heart'+(i<n?(n===1?' beat':''):' off')+(i===lost?' lost':'')+'"></i>';$('hearts').innerHTML=h;};
var lastC=-1,lastS=-1;
U.coins=function(n){if(n===lastC)return;$('coinNum').textContent=n;if(lastC>=0){bump($('coinPill'));}lastC=n;};
U.score=function(n){if(n===lastS)return;$('scoreNum').textContent=n;lastS=n;};
U.scoreBump=function(){bump($('scorePill'));};
function bump(el){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');}
U.best=function(n){$('bestTxt').textContent=L('best')+': '+n;};
U.progress=function(a,b){$('progress').textContent=b?L('q')+': '+a+'/'+b:'';};
U.banner=function(q,state,ans){   // state: 'q' — вопрос, 'ok'/'bad' — итог с ответом, null — скрыть
 if(!q){banner.className='hide';U.layout();return;}
 var parts=q.split('____');
 if(state==='q')bannerText.innerHTML=esc(parts[0])+'<span class="gap">____</span>'+esc(parts[1]||'');
 else bannerText.innerHTML=esc(parts[0])+'<span class="ans">'+esc(ans)+'</span>'+esc(parts[1]||'');
 banner.className='';void banner.offsetWidth;banner.className=state==='q'?'show':state;
 U.layout();
};
var comboEl=$('combo');
U.combo=function(n,mult){if(n<2){comboEl.classList.add('hidden');return;}
 comboEl.classList.remove('hidden');comboEl.textContent=L('combo')+' '+n+(mult>1?'  ×'+mult:'');bump(comboEl);};
U.fever=function(v,on){var t=L('fever').replace('!','');if($('feverTxt').textContent!==t)$('feverTxt').textContent=t;$('feverFill').style.width=Math.round(Math.min(1,v)*100)+'%';$('feverBar').classList.toggle('on',!!on);};
var boostEls={};
U.boosts=function(list){   // [{k,p}] p — доля оставшегося времени
 var box=$('boosts'),seen={};
 for(var i=0;i<list.length;i++){var b=list[i];seen[b.k]=1;var el=boostEls[b.k];
  if(!el){el=boostEls[b.k]=document.createElement('div');el.className='boost';el.innerHTML=pw(b.k,'sm');
   el.style.setProperty('--c',{magnet:'#ff6b7a',shield:'#5ec0f5',x2:'#ffd84d'}[b.k]);box.appendChild(el);}
  el.style.setProperty('--p',Math.round(b.p*100)+'%');}
 for(var k in boostEls)if(!seen[k]){boostEls[k].remove();delete boostEls[k];}
};
U.countdown=function(txt){var c=$('countdown');c.textContent=txt||'';c.classList.remove('go');if(txt){void c.offsetWidth;c.classList.add('go');}};
U.hint=function(k){var h=$('hint');if(!k){h.classList.add('hidden');return;}h.textContent=L(k);h.classList.remove('hidden');};
// Всплывающий текст в экранных координатах
U.float=function(txt,x,y,color,size){var d=document.createElement('div');d.className='float';d.textContent=txt;
 d.style.left=x+'px';d.style.top=y+'px';d.style.color=color||'#ffe14d';d.style.fontSize=(size||34)+'px';
 $('floats').appendChild(d);setTimeout(function(){d.remove();},1150);};
var flash=$('flash');
U.flash=function(rgb,a){flash.style.transition='none';flash.style.background='radial-gradient(ellipse at center,rgba('+rgb+',0) 40%,rgba('+rgb+','+(a||.55)+') 100%)';
 flash.style.opacity=1;void flash.offsetWidth;flash.style.transition='opacity .5s';flash.style.opacity=0;};
// в забеге награды идут снизу и по одной, чтобы не закрывать вопрос
var toastQ=[];
U.toast=function(ic,title,sub){var box=$('toasts');if(box.classList.contains('run')&&box.children.length){toastQ.push([ic,title,sub]);return;}
 var t=document.createElement('div');t.className='toast';t.innerHTML='<b>'+Z.ic(ic)+'</b><div><div>'+esc(title)+'</div><small>'+esc(sub||'')+'</small></div>';
 $('toasts').appendChild(t);setTimeout(function(){t.remove();var n=toastQ.shift();if(n)U.toast.apply(U,n);},box.classList.contains('run')?2300:3100);};
U.flushAch=function(){var a;while((a=S.popAch()))U.toast(ACH_IC[a],L('achGot'),Z.TX.a[a][P.lang]);};
$('pauseBtn').innerHTML=Z.ic('pause');$('camBtn').innerHTML=Z.ic('eye');
U.camBtn=function(on){$('camBtn').classList.toggle('on',on);};

/* === ИТОГ ЗАБЕГА === */
U.over=function(r){
 U.show('over');
 var h='<div class="panel"><h2>'+(r.won?L('win'):L('over'))+'</h2><div class="big-stars">'+
  '<i class="star'+(r.stars>0?' on':'')+'"></i><i class="star'+(r.stars>1?' on':'')+'"></i><i class="star'+(r.stars>2?' on':'')+'"></i></div>'+
  '<div style="color:#5a6b80">'+L('score')+'</div><div class="score-big" id="ovScore">0</div>'+(r.newBest?'<div><span class="newrec">'+L('newRec')+'</span></div>':'')+
  '<div class="stats"><div>'+L('correct')+'<b>'+r.correct+(r.total?'/'+r.total:'')+'</b></div><div>'+L('maxCombo')+'<b>'+r.maxCombo+'</b></div>'+
  '<div>'+L('coinsW')+'<b>'+coins('+'+r.coins)+'</b></div><div>'+L('xp')+'<b>+'+r.xp+'</b></div>'+
  '<div>'+L('dist')+'<b>'+r.dist+' м</b></div><div>'+L('lvl')+'<b>'+P.level+'</b></div></div>';
 if(r.levelUps.length)h+='<div class="nudge" style="background:#e3f7dc;color:#2a7a32">'+Lf('levelUp',r.levelUps[r.levelUps.length-1])+'</div>';
 if(!r.newBest&&r.best-r.score>0&&r.best-r.score<=Math.max(60,r.best*.35))h+='<div class="nudge">'+Lf('toRec',r.best-r.score)+'</div>';
 if(r.almost)h+='<div class="nudge">'+Lf('almost',r.almost.n,r.almost.m)+'</div>';
 if(r.mistakes.length){h+='<div class="mist"><h4>'+L('mistakes')+'</h4>';
  r.mistakes.slice(0,4).forEach(function(it){var p=it.text.split('____');h+='<p>• '+esc(p[0])+'<b>'+esc(it.answer)+'</b>'+esc(p[1]||'')+'</p>';});h+='</div>';}
 h+='<div class="over-btns">'+(r.next>=0?'<button class="btn btn-green" data-act="start" data-v="'+r.next+'">'+L('next')+Z.ic('play')+'</button>':
  '<button class="btn btn-gold shine" data-act="again">'+Z.ic('rotate-ccw')+''+L('again')+'</button>')+'<button class="btn" data-act="go" data-v="modes">'+L('menu')+'</button></div></div>';
 $('over').innerHTML=h;
 // звёзды по очереди и счётчик очков
 var st=$('over').querySelectorAll('.big-stars .star');
 for(var i=0;i<3;i++)(function(i){setTimeout(function(){st[i].classList.add('show');if(i<r.stars)A.star(i);},300+i*280);})(i);
 var t0=performance.now(),el=$('ovScore');
 (function tick(){var q=Math.min(1,(performance.now()-t0)/900);el.textContent=Math.round(r.score*(1-Math.pow(1-q,3)));if(q<1&&U.cur==='over')requestAnimationFrame(tick);})();
 if(r.levelUps.length)setTimeout(A.levelUp,1200);
};

/* === НАЖАТИЯ === */
document.addEventListener('click',function(e){
 var b=e.target.closest('[data-act]');if(!b||b.disabled)return;
 A.ensure();var act=b.getAttribute('data-act'),v=b.getAttribute('data-v'),G=Z.G;
 if(act!=='close')A.click();
 switch(act){
  case 'go':if(v==='modes'||v==='menu')G.toIdle();U.show(v);break;
  case 'toModes':U.show('modes');break;
  case 'lang':P.lang=+v;S.persist();document.documentElement.lang=P.lang?'ru':'kk';A.select();U.refresh();break;
  case 'map':P.map=+v;S.persist();G.setMap(+v);A.select();U.refresh();break;
  case 'start':var si=+v;if(!S.unlocked(si)){U.toast('lock',L('locked'));break;}U.closeModal();G.start(si);break;
  case 'again':G.start(G.lastSet);break;
  case 'settings':U.settings();break;
  case 'level':U.level();break;
  case 'help':U.help();break;
  case 'close':U.closeModal();break;
  case 'tSfx':P.sfx=!P.sfx;S.persist();b.classList.toggle('on',P.sfx);break;
  case 'tMus':P.music=!P.music;S.persist();b.classList.toggle('on',P.music);if(G.playing())(P.music?A.musicStart:A.musicStop)();break;
  case 'heroTab':U.hp.h=+v;U.hp.i=P.sel[+v];G.preview(U.hp.h,U.hp.i);A.select();R.heroes();break;
  case 'skin':U.hp.i=+v;G.preview(U.hp.h,U.hp.i);A.select();R.heroes();break;
  case 'selSkin':if(S.selectSkin(U.hp.h,U.hp.i)){P.hero=U.hp.h;S.persist();G.preview(P.hero,P.sel[P.hero]);U.show('menu');G.celebrate();}break;       // выбрал — сразу в меню к кнопке «Играть»
  case 'buySkin':if(S.buySkin(U.hp.h,U.hp.i)){A.buy();S.selectSkin(U.hp.h,U.hp.i);P.hero=U.hp.h;S.persist();G.preview(P.hero,P.sel[P.hero]);U.show('menu');G.celebrate();U.flushAch();}else U.toast('coins',L('noCoins'));break;
  case 'heroBack':G.preview(P.hero,P.sel[P.hero]);U.show('menu');break;
  case 'buyUp':if(S.buyUp(v))A.buy();R.shop();break;
  case 'buyStart':if(S.spend(Z.START_SHIELD_PRICE)){P.startShield++;S.persist();A.buy();}R.shop();break;
  case 'claim':var got=S.claim(+v);if(got){A.buy();U.float('+'+got,e.clientX,e.clientY,'#ffe14d',30);}R.missions();break;
  case 'streak':var res=S.claimStreak();U.closeModal();if(res){A.levelUp();U.toast('flame',Lf('streakD',res.day),'+'+res.coins);
   if(res.skin)U.toast('gift',Z.TX.skinName[P.lang][res.skin[0]][res.skin[1]]);U.flushAch();}U.refresh();break;
  case 'resume':U.closeModal();G.resume();break;
  case 'restart':U.closeModal();G.start(G.lastSet);break;
  case 'quit':U.closeModal();G.quit();break;
  case 'contYes':clearInterval(contTimer);var cb=modalCb;U.closeModal();if(cb)cb(true);break;
  case 'contNo':clearInterval(contTimer);var cb2=modalCb;U.closeModal();if(cb2)cb2(false);break;
 }
});
$('pauseBtn').addEventListener('click',function(){A.click();Z.G.pause();});
$('camBtn').addEventListener('click',function(){A.click();Z.G.toggleCam();this.blur();});
})();
