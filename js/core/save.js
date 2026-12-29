/* Профиль игрока: монеты, опыт, покупки, ежедневные задания, серия дней, достижения,
   веса вопросов для повторения ошибок. Всё хранится одним JSON в localStorage. */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var KEY='zr3_profile';

// Наборы вопросов: по 4 на язык — бесконечный забег по пословицам и три уровня фразеологизмов
Z.SETS=[
 {items:PRV, endless:true, spd:12,key:'mm_best',    lang:0,lvl:0},
 {items:F1,  endless:false,spd:11,key:'mm_best_f1', lang:0,lvl:1},
 {items:F2,  endless:false,spd:13,key:'mm_best_f2', lang:0,lvl:2},
 {items:F3,  endless:false,spd:15,key:'mm_best_f3', lang:0,lvl:3},
 {items:RPRV,endless:true, spd:12,key:'mm_best_ru', lang:1,lvl:0},
 {items:RF1, endless:false,spd:11,key:'mm_best_rf1',lang:1,lvl:1},
 {items:RF2, endless:false,spd:13,key:'mm_best_rf2',lang:1,lvl:2},
 {items:RF3, endless:false,spd:15,key:'mm_best_rf3',lang:1,lvl:3}
];

// Скины: первый у каждого героя — основной; платные можно купить, а с lvl — ещё и получить за уровень игрока
Z.SKINS=[
 [{id:'bp0',price:0},{id:'bp1',price:0},{id:'bk1',price:800},{id:'bk2',price:3000,lvl:5},{id:'bk3',price:6000,lvl:10}],
 [{id:'gp0',price:0},{id:'gk1',price:800},{id:'gk2',price:1500},{id:'gk3',price:3000,lvl:5},{id:'gk4',price:6000,lvl:10}]
];
// Прокачка бустов: 5 ступеней, каждая +2 с
Z.UPS={magnet:{base:8},shield:{base:15},x2:{base:10}};
Z.UP_PRICE=[200,350,500,750,1000];
Z.START_SHIELD_PRICE=100;
Z.CONTINUE_PRICE=50;

// Ежедневные задания: t — цели по сложности, r — награды
Z.MISSIONS={
 correct:{t:[8,12,15],r:[60,90,120]},
 coins:{t:[60,100,150],r:[50,80,120]},
 jumps:{t:[10,15,25],r:[50,70,100]},
 slides:{t:[5,8,12],r:[50,70,100]},
 combo:{t:[4,6,8],r:[60,90,130],max:true},
 fever:{t:[1,2,3],r:[70,110,150]},
 fix:{t:[1,2,3],r:[80,120,150]},
 dist:{t:[800,1500,2500],r:[50,80,120]},
 level:{t:[1],r:[150]}
};
Z.STREAK=[50,75,100,125,150,200,500];
Z.ACH=['first_run','first_fever','correct100','correct500','coins1000','combo10',
 'stars_all','streak7','first_skin','level5','level10','proverbs50'];

var DEF={coins:0,xp:0,level:1,hero:0,map:0,lang:0,cam:0,sfx:true,music:true,
 skins:{},sel:[0,0],roster:0,up:{magnet:0,shield:0,x2:0},startShield:0,
 daily:{date:'',list:[]},streak:{last:'',count:0},ach:{},
 stats:{runs:0,correct:0,fevers:0,coins:0,maxCombo:0,prov:{}},
 w:{},best:{},stars:{},tutorial:false,migrated:false};

function today(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function dayNum(s){if(!s)return -9;var p=s.split('-');return Math.round(new Date(+p[0],+p[1]-1,+p[2]).getTime()/864e5);}
function clone(o){return JSON.parse(JSON.stringify(o));}
function merge(dst,src){for(var k in src){if(!src.hasOwnProperty(k))continue;
 if(dst[k]&&typeof dst[k]==='object'&&!Array.isArray(dst[k])&&src[k]&&typeof src[k]==='object'&&!Array.isArray(src[k]))merge(dst[k],src[k]);
 else dst[k]=src[k];}return dst;}

var P=clone(DEF);
function ls(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function load(){
 var raw=ls(KEY);
 if(raw){try{merge(P,JSON.parse(raw));}catch(e){}}
 if(!P.migrated){                       // перенос рекордов и монет из старой версии игры
  P.migrated=true;
  P.coins+=parseInt(ls('mm_coins'),10)||0;
  for(var i=0;i<Z.SETS.length;i++){var k=Z.SETS[i].key;
   P.best[k]=Math.max(P.best[k]||0,parseInt(ls(k),10)||0);
   P.stars[k]=Math.max(P.stars[k]||0,parseInt(ls(k+'_s'),10)||0);}
  var h=parseInt(ls('mm_hero'),10);if(h===0||h===1)P.hero=h;
  var m=parseInt(ls('mm_map'),10);if(m===0||m===1)P.map=m;
  var s=ls('mm_snd');if(s!==null)P.sfx=P.music=(s==='1');
  persist();
 }
 if(P.roster!==3){migrateSkins(!!raw);P.roster=3;persist();}
}
// Состав костюмов изменился: выбранный костюм ищем по id, за убранные купленные возвращаем монеты
function migrateSkins(had){
 if(!had)return;
 var was=P.roster===2?[['bp0','bp1'],['gp0']]:[['b0','b1','b2','b3','bp0','bp1'],['g0','g1','g2','g3','gp0']],
  back={b1:300,b2:800,b3:1500,g1:300,g2:800,g3:1500};
 for(var h=0;h<2;h++){var id=was[h][P.sel[h]],n=0;
  Z.SKINS[h].forEach(function(s,i){if(s.id===id)n=i;});P.sel[h]=n;}
 for(var k in back)if(P.skins[k]){P.coins+=back[k];delete P.skins[k];}
}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(P));}catch(e){}}

var S=Z.save={};
Z.P=P;
S.persist=persist;
S.today=today;

/* --- Монеты и опыт --- */
S.addCoins=function(n){P.coins+=n;if(n>0)P.stats.coins+=n;persist();};
S.spend=function(n){if(P.coins<n)return false;P.coins-=n;persist();return true;};
S.xpNeed=function(l){return 200+100*l*l;};      // до 10 уровня — 30 300 опыта, около 4 часов игры
// Возвращает список новых уровней (для праздника на экране итога)
S.addXP=function(n){
 var ups=[];P.xp+=n;
 while(P.xp>=S.xpNeed(P.level)){P.xp-=S.xpNeed(P.level);P.level++;ups.push(P.level);P.coins+=50*P.level;}
 if(P.level>=5)S.ach('level5');if(P.level>=10)S.ach('level10');
 persist();return ups;
};

/* --- Скины и прокачка --- */
S.skinOwned=function(h,i){var sk=Z.SKINS[h][i];return !sk.price||!!P.skins[sk.id]||(sk.lvl&&P.level>=sk.lvl);};
S.buySkin=function(h,i){var sk=Z.SKINS[h][i];if(S.skinOwned(h,i))return true;
 if(!S.spend(sk.price))return false;P.skins[sk.id]=1;S.ach('first_skin');persist();return true;};
S.selectSkin=function(h,i){if(!S.skinOwned(h,i))return false;P.sel[h]=i;persist();return true;};
S.upTime=function(k){return Z.UPS[k].base+2*P.up[k];};
S.buyUp=function(k){var l=P.up[k];if(l>=5)return false;if(!S.spend(Z.UP_PRICE[l]))return false;P.up[k]++;persist();return true;};

/* --- Ежедневные задания --- */
function rollMissions(){
 var ids=Object.keys(Z.MISSIONS),list=[];
 while(list.length<3){var id=ids[(Math.random()*ids.length)|0];
  if(list.some(function(m){return m.id===id;}))continue;
  var d=Z.MISSIONS[id],t=(Math.random()*d.t.length)|0;
  list.push({id:id,target:d.t[t],reward:d.r[t],p:0,done:false,claimed:false});}
 P.daily={date:today(),list:list};persist();
}
S.missions=function(){if(P.daily.date!==today())rollMissions();return P.daily.list;};
// Событие для заданий. Для combo — максимум за забег, для остальных — сумма за день
S.track=function(id,n){
 var list=S.missions(),fresh=[];
 for(var i=0;i<list.length;i++){var m=list[i];if(m.id!==id||m.done)continue;
  m.p=Z.MISSIONS[id].max?Math.max(m.p,n):m.p+n;
  if(m.p>=m.target){m.p=m.target;m.done=true;fresh.push(m);}}
 if(fresh.length)persist();
 return fresh;
};
S.claim=function(i){var m=S.missions()[i];if(!m||!m.done||m.claimed)return 0;
 m.claimed=true;S.addCoins(m.reward);return m.reward;};
S.unclaimed=function(){return S.missions().filter(function(m){return m.done&&!m.claimed;}).length;};
S.msUntilReset=function(){var d=new Date(),n=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1);return n-d;};

/* --- Серия дней --- */
// Если сегодня награда ещё не получена — номер дня серии (1..7), иначе 0
S.streakPending=function(){
 var t=today();if(P.streak.last===t)return 0;
 var c=(dayNum(t)-dayNum(P.streak.last)===1)?P.streak.count%7+1:1;
 return c;
};
S.claimStreak=function(){
 var c=S.streakPending();if(!c)return null;
 P.streak.last=today();P.streak.count=c;
 var res={day:c,coins:Z.STREAK[c-1],skin:null};
 if(c===7){                              // сундук: монеты и случайный неоткрытый скин
  var free=[];for(var h=0;h<2;h++)for(var i=0;i<Z.SKINS[h].length;i++)if(!S.skinOwned(h,i)&&!(Z.SKINS[h][i].lvl>=10))free.push([h,i]);      // костюмы 10 уровня в сундук не попадают
  if(free.length){var f=free[(Math.random()*free.length)|0];P.skins[Z.SKINS[f[0]][f[1]].id]=1;res.skin=f;}
  S.ach('streak7');
 }
 S.addCoins(res.coins);persist();return res;
};

/* --- Достижения --- */
var achQ=[];
S.ach=function(id){if(P.ach[id])return false;P.ach[id]=1;achQ.push(id);persist();return true;};
S.popAch=function(){return achQ.shift();};

/* --- Рекорды и звёзды --- */
S.best=function(si){return P.best[Z.SETS[si].key]||0;};
S.stars=function(si){return P.stars[Z.SETS[si].key]||0;};
S.setResult=function(si,score,stars){
 var k=Z.SETS[si].key,nb=score>(P.best[k]||0);
 if(nb)P.best[k]=score;if(stars>(P.stars[k]||0))P.stars[k]=stars;
 var all=true;for(var i=1;i<4;i++)if((P.stars[Z.SETS[i].key]||0)<3)all=false;
 if(all)S.ach('stars_all');
 persist();return nb;
};
// Уровень открыт, если предыдущий пройден хотя бы на 1 звезду
S.unlocked=function(si){var s=Z.SETS[si];if(s.lvl<=1)return true;return S.stars(si-1)>=1;};

/* --- Повторение ошибок: вес вопроса растёт после ошибки и падает после верного ответа --- */
S.wKey=function(si,i){return Z.SETS[si].key+':'+i;};
S.weight=function(si,i){var v=P.w[S.wKey(si,i)];return v===undefined?1:v;};
S.answer=function(si,i,ok){
 var k=S.wKey(si,i),w=S.weight(si,i),wasWrong=w>1.5;
 P.w[k]=ok?Math.max(.4,w*.6):Math.min(5,w+2);
 if(ok){P.stats.correct++;P.stats.prov[k]=1;
  if(P.stats.correct>=100)S.ach('correct100');if(P.stats.correct>=500)S.ach('correct500');
  if(Object.keys(P.stats.prov).length>=50)S.ach('proverbs50');}
 return ok&&wasWrong;     // «исправил ошибку»
};

load();
// Для проверки игры: index.html?test даёт много монет
if(/[?&]test\b/.test(location.search)&&P.coins<99999){P.coins=99999;persist();}
S.missions();
})();
