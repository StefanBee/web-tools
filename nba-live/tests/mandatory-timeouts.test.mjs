import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const src=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(src);new Function(src);
const from=src.indexOf('function playType(p){');
const end=src.indexOf('function latestTimeoutInfo(',from);
const code=src.slice(from,end);
const api=new Function('env','const {allPlays,readPeriod}=env;\n'+code+
 '\nreturn {timeoutPlay,mandatoryTimeoutPlay,nonTeamTimeout,calculateTimeouts,parseTimeoutSituation,fallbackTimeoutRemaining};')({
 allPlays:r=>r.plays||[],
 readPeriod:p=>p.period?.number||0
});
function game(period=2,clock='1:30'){
 return {away:{id:'2',abbr:'BOS',name:'Boston Celtics'},home:{id:'9',abbr:'GSW',name:'Golden State Warriors'},
  status:{period,displayClock:clock,type:{state:'in'}}};
}
function event(p,clock,type,id,team=''){
 return {id,period:{number:p},clock:{displayValue:clock},type:{text:type},team:{id:team},text:type};
}
test('NBA mandatory TV timeouts are charged; uncharged referee stops are not',()=>{
 const mandatory=event(1,'6:59','Mandatory Timeout','m1','9');
 assert.equal(api.timeoutPlay(mandatory),true);
 assert.equal(api.nonTeamTimeout(mandatory),false);
 const official=event(1,'6:59','Official Timeout','m2','9');
 assert.equal(api.timeoutPlay(official),false);
 const review=event(1,'2:22',"Coach's Challenge (Overturned)",'m3','2');
 review.text='Celtics retain their timeout';
 assert.equal(api.timeoutPlay(review),false);
});
test('untagged first mandatory is charged to home; second to the other team',()=>{
 const raw={plays:[event(1,'6:35','Mandatory Timeout','m1'),event(1,'2:50','Mandatory Timeout','m2')]};
 const result=api.calculateTimeouts(raw,game(1,'1:59'));
 assert.equal(result.counts.REG['9'],1);
 assert.equal(result.counts.REG['2'],1);
 assert.equal(result.approx.REG,undefined,'NBA-rule attribution to explicit mandatory event is not a fabricated timeout');
});
test('one missing mandatory is inferred only after regulation clock threshold',()=>{
 const raw={plays:[event(1,'9:00','Full Timeout','t1','9'),event(1,'1:34','Jump Shot','shot')]};
 const done=api.calculateTimeouts(raw,game(2));
 assert.equal(done.counts.REG['9'],1);
 assert.equal(done.counts.REG['2'],1);
 assert.equal(done.approx.REG['2'],true);
 const before=api.calculateTimeouts(raw,game(1,'4:30'));
 assert.equal(before.counts.REG['2'],undefined);
 const later=api.calculateTimeouts(raw,game(1,'2:10'));
 assert.equal(later.counts.REG['2'],1);
});
test('no recorded timeout after both mandatory thresholds gives one to each team',()=>{
 const raw={plays:[event(1,'10:10','Jump Shot','s'),event(1,'1:40','Rebound','r')]};
 const result=api.calculateTimeouts(raw,game(1,'1:10'));
 assert.equal(result.counts.REG['9'],1);
 assert.equal(result.counts.REG['2'],1);
 assert.equal(result.approx.REG['9'],true);
 assert.equal(result.approx.REG['2'],true);
});
test('missing team or incomplete feed is not passed off as an exact count',()=>{
 const raw={plays:[event(3,'1:40','Jump Shot','s')]};
 const result=api.calculateTimeouts(raw,game(3,'1:20'));
 assert.equal(result.complete,false);
 assert.equal(api.fallbackTimeoutRemaining(result,game(3,'1:20'),'away'),null);
});
test('remaining timeouts respect Q4 four-then-two limits and OT reset',()=>{
 const raw={plays:[
  event(1,'8:11','Full Timeout','a','9'),event(1,'4:10','Full Timeout','b','2'),
  event(2,'9:24','Full Timeout','c','9'),event(2,'7:41','Full Timeout','d','2'),
  event(3,'10:25','Full Timeout','e','9'),event(3,'6:21','Full Timeout','f','2'),
  event(4,'8:13','Full Timeout','g','2'),event(4,'3:44','Full Timeout','h','9')
 ]};
 const game4=game(4,'2:10'),count=api.calculateTimeouts(raw,game4);
 assert.equal(api.fallbackTimeoutRemaining(count,game(4,'10:00'),'away'),4);
 assert.equal(api.fallbackTimeoutRemaining(count,game4,'away'),2);
 assert.equal(api.fallbackTimeoutRemaining(count,game4,'home'),2);
 const game5=game(5,'4:30'),over=api.calculateTimeouts({...raw,plays:[...raw.plays,event(5,'4:10','Full Timeout','ot','2')]},game5);
 assert.equal(api.fallbackTimeoutRemaining(over,game5,'away'),1);
 assert.equal(api.fallbackTimeoutRemaining(over,game5,'home'),2);
});
test('official ESPN situation timeoutsRemainingCurrent preferred, with bounded values',()=>{
 const official=api.parseTimeoutSituation({homeTimeouts:{timeoutsRemainingCurrent:3},awayTimeouts:{timeoutsRemainingCurrent:4}});
 assert.deepEqual(official,{away:4,home:3});
 assert.equal(api.parseTimeoutSituation({homeTimeouts:{timeoutsRemainingCurrent:20},awayTimeouts:{timeoutsRemainingCurrent:4}}),null);
 assert.equal(api.parseTimeoutSituation({}),null);
});
test('lightweight official lookup is throttled and ignores stale games',()=>{
 assert.match(src,/Date\.now\(\)-state\.timeoutPollAt>=36000/);
 assert.match(src,/serial!==state\.serial\|\|state\.id!==gameId/);
 assert.match(src,/statusOf\(g\)===2/);
 assert.match(src,/TIMEOUTS LEFT/);
});
