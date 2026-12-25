/* Звук: файлы из sound/, синтезированные эффекты, генерируемая музыка в духе домбры, вибрация */
var Z=window.Z||(window.Z={});
(function(){
'use strict';
var A=Z.A={},P=Z.P,ctx=null,master=null,musGain=null,sfxGain=null;

A.ensure=function(){
 if(!ctx){try{ctx=new (window.AudioContext||window.webkitAudioContext)();
  master=ctx.createGain();master.connect(ctx.destination);
  sfxGain=ctx.createGain();sfxGain.gain.value=.9;sfxGain.connect(master);
  musGain=ctx.createGain();musGain.gain.value=0;musGain.connect(master);}catch(e){ctx=null;}}
 if(ctx&&ctx.state==='suspended'){try{ctx.resume();}catch(e){}}
};

/* --- Файлы: HTMLAudio работает и при открытии index.html с диска; у частых звуков пул копий --- */
var F={};
function file(k,name,vol,n){var p=[];for(var i=0;i<n;i++){var a=new Audio('sound/'+name);a.preload='auto';a.volume=vol;p.push(a);}F[k]={p:p,i:0};}
file('coin','ui/coin.mp3',.35,6);file('hit','ui/hit.mp3',.8,2);file('fail','ui/lose.mp3',.6,1);file('win','ui/win.mp3',.6,1);
file('bjump','ui/batyr_jump.mp3',.7,2);file('zjump','ui/zhuyrik_jump.mp3',.7,2);
file('click','ui/click.wav',.35,3);file('select','ui/select.wav',.3,3);file('buy','ui/buy.wav',.4,2);
file('ok','ui/ok.wav',.45,2);file('bad','ui/bad.wav',.45,2);file('combo','ui/combo.mp3',.5,2);
file('power','ui/power.mp3',.45,2);file('fever','ui/fever.mp3',.5,1);file('level','ui/level.mp3',.55,1);
file('bcheer','batyr_cheer.mp3',.9,1);file('zcheer','zhuyrik_cheer.mp3',.9,1);
function play(k){if(!P.sfx)return;var s=F[k];if(!s)return;var a=s.p[s.i];s.i=(s.i+1)%s.p.length;
 try{a.currentTime=0;var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}}
function stop(k){var s=F[k];if(s)for(var i=0;i<s.p.length;i++)try{s.p[i].pause();}catch(e){}}
A.play=play;A.stop=stop;

/* --- Диктор: фразы по событиям, одна за раз, без повтора подряд; музыка на это время тише --- */
var VOICE={start:['start1','start2','start3','start4','start5'],right:['right1'],wrong:['wrong1']},VF={},vNow=null,vLast={},ducked=false;
for(var vk in VOICE)VOICE[vk].forEach(function(n){var a=VF[n]=new Audio('sound/voice/'+n+'.mp3');a.preload='auto';a.volume=1;
 a.onended=a.onerror=function(){if(vNow===a){vNow=null;mix();}};});
function mix(){if(musGain&&ctx&&mOn)musGain.gain.setTargetAtTime(ducked?.15:vNow?.2:.5,ctx.currentTime,.12);}
A.hush=function(){if(!vNow)return;try{vNow.pause();}catch(e){}vNow=null;mix();};
A.say=function(k){
 if(!P.sfx)return;var l=VOICE[k],n;do{n=l[(Math.random()*l.length)|0];}while(l.length>1&&n===vLast[k]);vLast[k]=n;
 A.hush();var a=vNow=VF[n];mix();
 try{a.currentTime=0;var pr=a.play();if(pr&&pr.catch)pr.catch(function(){if(vNow===a){vNow=null;mix();}});}catch(e){vNow=null;}
};

/* --- Синтез --- */
function tone(f1,f2,t0,dur,type,vol,dest){
 if(!ctx||!P.sfx)return;
 var t=ctx.currentTime+t0,o=ctx.createOscillator(),g=ctx.createGain();
 o.type=type;o.frequency.setValueAtTime(f1,t);if(f2!==f1)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(dest||sfxGain);o.start(t);o.stop(t+dur+.03);
}
var noiseBuf=null;
function noise(t0,dur,vol,freq,dest,force){
 if(!ctx||(!P.sfx&&!force))return;
 if(!noiseBuf){noiseBuf=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate);var d=noiseBuf.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 var t=ctx.currentTime+t0,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
 s.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;f.Q.value=.8;
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 s.connect(f);f.connect(g);g.connect(dest||sfxGain);s.start(t);s.stop(t+dur+.02);
}
A.ok=function(){play('ok');};
A.combo=function(){play('combo');};
A.bad=function(){play('bad');};
A.move=function(){tone(420,640,0,.06,'sine',.07);};
A.slide=function(){noise(0,.28,.25,900);};
A.tick=function(){tone(660,660,0,.1,'square',.07);};
A.go=function(){tone(880,1320,0,.3,'triangle',.2);};
A.select=function(){play('select');};
A.click=function(){play('click');};
A.star=function(n){var f=880+n*220;tone(f,f,0,.2,'triangle',.14);};
A.power=function(){play('power');};
A.shieldBreak=function(){noise(0,.25,.35,2500);tone(1200,300,0,.25,'triangle',.12);};
A.fever=function(){play('fever');};
A.levelUp=function(){play('level');};
A.buy=function(){play('buy');};
A.coin=function(){play('coin');};
A.hit=function(){play('hit');};
A.jump=function(h){play(h===0?'bjump':'zjump');};
A.lose=function(){A.musicStop();play('fail');};
A.win=function(h){A.musicStop();play('win');setTimeout(function(){play(h===0?'bcheer':'zcheer');},500);};

/* --- Музыка: пентатоника ре-минор, ритм «галопа» (длинная + две короткие), темп растёт с бегом --- */
var SCALE=[146.83,164.81,174.61,196,220,261.63,293.66,329.63,349.23,392,440,523.25];
var MEL=[[7,-1,6,4,5,-1,4,2,4,-1,2,1,0,-1,2,4],[7,9,7,6,7,-1,4,-1,5,6,5,4,2,-1,0,-1],
 [4,-1,5,6,7,-1,6,5,4,-1,2,4,5,-1,4,-1],[9,-1,7,6,7,-1,5,4,2,4,5,4,2,-1,0,-1]];
var BASS=[0,0,3,4];
var mOn=false,timer=null,nextT=0,step=0,bar=0;
A.tempo=1;A.feverMode=false;
function pluck(f,t,dur,vol){
 var o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),lp=ctx.createBiquadFilter();
 o.type='triangle';o2.type='sawtooth';o.frequency.value=f;o2.frequency.value=f*1.005;
 lp.type='lowpass';lp.frequency.setValueAtTime(f*8,t);lp.frequency.exponentialRampToValueAtTime(f*1.5,t+dur);
 var g2=ctx.createGain();g2.gain.value=.35;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(g);g.connect(musGain);
 o.start(t);o2.start(t);o.stop(t+dur+.02);o2.stop(t+dur+.02);
}
function kick(t){var o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);
 g.gain.setValueAtTime(.5,t);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g);g.connect(musGain);o.start(t);o.stop(t+.18);}
function hat(t,v){noise(t-ctx.currentTime,.04,v,7000,musGain,true);}
function schedule(){
 if(!ctx)return;
 var spb=60/(118*A.tempo*(A.feverMode?1.12:1))/4;   // длительность 1/16
 while(nextT<ctx.currentTime+.12){
  var t=nextT,s=step%16,mel=MEL[bar%4],n=mel[s];
  var gal=(s%4===0)?1:(s%4===2||s%4===3)?.75:0;    // галоп: 1 _ 1 1
  if(gal)pluck(SCALE[BASS[bar%4]]/2,t,spb*2.2,.18*gal);
  if(n>=0)pluck(SCALE[n],t,spb*1.8,.13);
  if(A.feverMode&&n>=0&&s%2===0)pluck(SCALE[Math.min(11,n+2)]*2,t,spb,.05);
  if(s%8===0)kick(t);
  if(s%2===1)hat(t,A.feverMode?.12:.07);
  nextT+=spb;step++;if(step%16===0)bar++;
 }
}
A.musicStart=function(){
 A.ensure();if(!ctx)return;stop('win');stop('fail');
 if(!P.music){A.musicStop();return;}
 musGain.gain.cancelScheduledValues(ctx.currentTime);ducked=false;musGain.gain.setTargetAtTime(vNow?.2:.5,ctx.currentTime,.3);
 if(mOn)return;mOn=true;nextT=ctx.currentTime+.05;step=0;bar=0;timer=setInterval(schedule,30);
};
A.musicStop=function(){mOn=false;if(timer){clearInterval(timer);timer=null;}if(musGain&&ctx)musGain.gain.setTargetAtTime(0,ctx.currentTime,.1);};
A.duck=function(on){ducked=on;mix();};
document.addEventListener('visibilitychange',function(){if(!ctx)return;if(document.hidden)ctx.suspend();else ctx.resume();});

/* --- Вибрация (Android) --- */
A.vib=function(ms){try{if(P.sfx&&navigator.vibrate)navigator.vibrate(ms);}catch(e){}};
})();
