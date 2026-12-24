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
file('coin','coin.wav',.35,6);file('hit','hit.wav',.8,2);file('fail','fail.wav',.75,1);file('win','victory.wav',.7,1);
file('bjump','batyr_jump.wav',.7,2);file('zjump','zhuyrik_jump.wav',.7,2);
file('bcheer','batyr_cheer.mp3',.9,1);file('zcheer','zhuyrik_cheer.mp3',.9,1);
function play(k){if(!P.sfx)return;var s=F[k];if(!s)return;var a=s.p[s.i];s.i=(s.i+1)%s.p.length;
 try{a.currentTime=0;var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}}
function stop(k){var s=F[k];if(s)for(var i=0;i<s.p.length;i++)try{s.p[i].pause();}catch(e){}}
A.play=play;A.stop=stop;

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
A.ok=function(){tone(660,660,0,.1,'triangle',.22);tone(990,990,.08,.18,'triangle',.2);};
A.combo=function(){[660,880,1100,1320].forEach(function(f,i){tone(f,f,i*.07,i===3?.24:.09,'triangle',.18);});};
A.bad=function(){tone(220,90,0,.32,'sawtooth',.16);};
A.move=function(){tone(420,640,0,.06,'sine',.07);};
A.slide=function(){noise(0,.28,.25,900);};
A.tick=function(){tone(660,660,0,.1,'square',.07);};
A.go=function(){tone(880,1320,0,.3,'triangle',.2);};
A.select=function(){tone(520,880,0,.12,'triangle',.14);};
A.click=function(){tone(700,500,0,.05,'sine',.08);};
A.star=function(n){var f=880+n*220;tone(f,f,0,.2,'triangle',.14);};
A.power=function(){[523,659,784,1046].forEach(function(f,i){tone(f,f*1.01,i*.05,.14,'square',.06);});};
A.shieldBreak=function(){noise(0,.25,.35,2500);tone(1200,300,0,.25,'triangle',.12);};
A.fever=function(){[440,554,659,880,1108].forEach(function(f,i){tone(f,f,i*.06,.2,'sawtooth',.07);});};
A.levelUp=function(){[523,659,784,1046,1318].forEach(function(f,i){tone(f,f,i*.09,.25,'triangle',.16);});};
A.buy=function(){tone(988,988,0,.08,'square',.08);tone(1318,1318,.08,.2,'square',.08);};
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
 musGain.gain.cancelScheduledValues(ctx.currentTime);musGain.gain.setTargetAtTime(.5,ctx.currentTime,.3);
 if(mOn)return;mOn=true;nextT=ctx.currentTime+.05;step=0;bar=0;timer=setInterval(schedule,30);
};
A.musicStop=function(){mOn=false;if(timer){clearInterval(timer);timer=null;}if(musGain&&ctx)musGain.gain.setTargetAtTime(0,ctx.currentTime,.1);};
A.duck=function(on){if(musGain&&ctx&&mOn)musGain.gain.setTargetAtTime(on?.15:.5,ctx.currentTime,.15);};
document.addEventListener('visibilitychange',function(){if(!ctx)return;if(document.hidden)ctx.suspend();else ctx.resume();});

/* --- Вибрация (Android) --- */
A.vib=function(ms){try{if(P.sfx&&navigator.vibrate)navigator.vibrate(ms);}catch(e){}};
})();
