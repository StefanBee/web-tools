import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

test('mobile viewport begins at device width with scale one',()=>{
 assert.match(html,/<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">/);
});
test('mobile game selector uses 16px font to prevent iOS focus auto-zoom',()=>{
 const mobile=html.slice(html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(mobile,/\.game-picker\{[^}]*font-size:16px/);
 assert.doesNotMatch(mobile,/\.game-picker\{[^}]*font-size:11px/);
});
test('mobile search input retains 16px focus font',()=>{
 const mobile=html.slice(html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(mobile,/\.search\{[^}]*font-size:16px/);
});
test('mobile pinch and double-tap zoom are blocked without blocking scrolling',()=>{
 const mobile=html.slice(html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(mobile,/html,body\{[^}]*touch-action:pan-x pan-y\}/);
 assert.match(mobile,/\.app,\.overlay\{touch-action:pan-x pan-y\}/);
 assert.match(mobile,/\.scroll\{[^}]*touch-action:pan-x pan-y/);
});
test('mobile viewport requests locked 100% scale without a JS zoom timer',()=>{
 const viewport=html.match(/<meta name="viewport" content="([^"]+)">/)?.[1]||'';
 assert.match(viewport,/initial-scale=1/);
 assert.match(viewport,/minimum-scale=1/);
 assert.match(viewport,/maximum-scale=1/);
 assert.match(viewport,/user-scalable=no/);
 const desktop=html.slice(0,html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(desktop,/\.game-picker\{[^}]*font-weight:750/);
 assert.doesNotMatch(html,/visualViewport\.scale|window\.scrollTo\(0,\s*0\)/);
});
