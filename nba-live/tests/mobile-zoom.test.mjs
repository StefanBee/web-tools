import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

test('mobile viewport begins at device width with scale one',()=>{
 assert.match(html,/<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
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
test('no double-tap zoom on the app or overlays; scrolling still works',()=>{
 const mobile=html.slice(html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(mobile,/\.app,\.overlay\{touch-action:manipulation\}/);
 assert.match(mobile,/\.scroll\{[^}]*touch-action:pan-x pan-y/);
});
test('do not restrict user-scalable zoom or alter desktop font sizes',()=>{
 const viewport=html.match(/<meta name="viewport" content="([^"]+)">/)?.[1]||'';
 assert.doesNotMatch(viewport,/user-scalable=no|maximum-scale=1/);
 const desktop=html.slice(0,html.indexOf('@media(max-width:750px){\n html,body'));
 assert.match(desktop,/\.game-picker\{[^}]*font-weight:750/);
});
