import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const src=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(src);new Function(src);
const from=src.indexOf('function playType(p){');
const to=src.indexOf('/* Official ESPN team box score',from);
assert.ok(from>=0&&to>from);
const code=src.slice(from,to);
function api(){
 return new Function('env','const {allPlays,readPeriod,statusOf,periodLabel}=env;\n'+code+
  '\nreturn {liveStateLabel,timedBreakLabel,latestTimeout,latestTimeoutInfo,breakCountdown};')({
  allPlays:raw=>raw?.plays||[],
  readPeriod:p=>p.period?.number||0,
  statusOf:g=>g.status?.type?.completed?3:g.status?.type?.state==='in'?2:1,
  periodLabel:per=>per>4?'OT'+(per-4):'Q'+per
 });
}
function g(period=2,clock='0:00',detail='Halftime',id='g1'){
 return {id,away:{id:'2',abbr:'BOS',name:'Boston Celtics'},home:{id:'9',abbr:'GSW',name:'Golden State Warriors'},
  status:{period,displayClock:clock,type:{state:'in',shortDetail:detail}}};
}
function play(id,period,clock,team){
 return {id,period:{number:period},clock:{displayValue:clock},team:{id:team},
  type:{text:'Full Timeout'},text:'Full timeout'};
}
test('halftime is one compact label counting down with the existing repaint',()=>{
 const x=api(),game=g(),meta=x.liveStateLabel(game,{plays:[]});
 assert.equal(x.timedBreakLabel(game,meta,1000),'HALFTIME (~15:00) · Q2 0:00');
 assert.equal(x.timedBreakLabel(game,meta,270000),'HALFTIME (~10:31) · Q2 0:00');
 assert.equal(x.timedBreakLabel(game,meta,901000),'HALFTIME · Q2 0:00');
});
test('timeout team label stays primary and countdown resets on a new break',()=>{
 const x=api(),game=g(3,'5:30','');
 const first=play('first',3,'5:30','2');
 const meta=x.liveStateLabel(game,{plays:[first]});
 assert.equal(meta.label,'BOS TIMEOUT');
 assert.equal(x.timedBreakLabel(game,meta,1000),'BOS TIMEOUT (~2:45) · Q3 5:30');
 assert.equal(x.timedBreakLabel(game,meta,2000),'BOS TIMEOUT (~2:44) · Q3 5:30');
 const second={...first,id:'second'};
 assert.equal(x.timedBreakLabel(game,x.liveStateLabel(game,{plays:[first,second]}),3000),'BOS TIMEOUT (~2:45) · Q3 5:30');
});
test('later timeouts use 1:15; no extra timer or storage',()=>{
 const x=api(),game=g(3,'3:30','');
 const raw={plays:[play('p1',3,'8:30','2'),play('p2',3,'6:30','9'),play('p3',3,'3:30','2')]};
 const meta=x.liveStateLabel(game,raw);
 assert.equal(meta.seconds,75);
 assert.equal(x.timedBreakLabel(game,meta,10000),'BOS TIMEOUT (~1:15) · Q3 3:30');
 assert.equal((src.match(/setInterval\(renderScore,1000\)/g)||[]).length,1);
 const timerSource=src.slice(src.indexOf('var breakCountdown='),src.indexOf('/* Official ESPN team box score'));
 assert.doesNotMatch(timerSource,/localStorage|sessionStorage|fetch\(|setInterval|setTimeout/);
});
test('quarter breaks stay compact, and resuming play clears timer',()=>{
 const x=api(),game=g(1,'0:00','');
 const raw={plays:[{period:{number:1},type:{text:'End Period'},text:'End of the 1st Quarter'}]};
 const meta=x.liveStateLabel(game,raw);
 assert.equal(x.timedBreakLabel(game,meta,100),'Q1 BREAK (~2:30) · Q1 0:00');
 assert.equal(x.timedBreakLabel(game,{label:'Q2 · 12:00',isBreak:false},1000),'Q2 · 12:00');
 assert.equal(x.breakCountdown.key,'');
});
test('official timeout without known duration and final games have no countdown',()=>{
 const x=api(),game=g(3,'5:30','');
 assert.equal(x.timedBreakLabel(game,{label:'OFFICIAL TIMEOUT',isBreak:true,key:'official',seconds:0},1000),'OFFICIAL TIMEOUT · Q3 5:30');
 const final=g(4,'0:00','', 'g2');final.status.type={state:'post',completed:true};
 assert.equal(x.liveStateLabel(final,{plays:[]}).isBreak,false);
});
test('switching games uses new timing identity; expired count never claims game resumed',()=>{
 const x=api(),one=g(),two=g(2,'0:00','Halftime','other');
 const meta=x.liveStateLabel(one,{plays:[]});
 x.timedBreakLabel(one,meta,1000);
 assert.equal(x.timedBreakLabel(two,meta,5000),'HALFTIME (~15:00) · Q2 0:00');
 assert.equal(x.timedBreakLabel(two,meta,905000),'HALFTIME · Q2 0:00');
});

test('game clock remains visible without inventing time or affecting normal play',()=>{
 const x=api(),breakGame=g(4,'4:32',''),timeout=play('last',4,'4:32','2');
 const meta=x.liveStateLabel(breakGame,{plays:[timeout]});
 assert.equal(x.timedBreakLabel(breakGame,meta,1000),'BOS TIMEOUT (~2:45) · Q4 4:32');
 assert.equal(x.timedBreakLabel(breakGame,meta,2000),'BOS TIMEOUT (~2:44) · Q4 4:32');
 assert.equal(x.timedBreakLabel(breakGame,{label:'Q4 · 4:32',isBreak:false},3000),'Q4 · 4:32');
 const unavailable=g(2,'','Halftime');
 assert.equal(x.timedBreakLabel(unavailable,x.liveStateLabel(unavailable,{plays:[]}),4000),'HALFTIME (~15:00)');
});
