import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const source = await readFile(new URL('../web/desk-pet.js',import.meta.url),'utf8');
const {deskMessage,formatFocus} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('private file/command detail hidden by default',()=>{
 const state={mood:'work',say:'내부 파일 읽는 중'};
 assert.equal(deskMessage(state,false),'집중해서 일하는 중이에요.');
 assert.equal(deskMessage(state,true),state.say);
});
test('care reminder remains visible even with details hidden',()=>assert.equal(deskMessage({mood:'remind',say:'물 한 잔 마셔요!'},false),'물 한 잔 마셔요!'));
test('focus timer formats and clamps',()=>{
 assert.equal(formatFocus(25*60000),'25:00');
 assert.equal(formatFocus(58001),'00:59');
 assert.equal(formatFocus(-10),'00:00');
});
