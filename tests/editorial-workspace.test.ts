import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeBlock, parseBlock, safeArticleUrl, readSettings, visibleBody, withSettings } from '../features/articles/editorial-blocks.ts'
import { articleBlocks } from '../features/articles/social-embeds.ts'
test('valid internal and external links are accepted; executable URLs are rejected',()=>{
  assert.equal(safeArticleUrl('/games/guess'),'/games/guess')
  assert.equal(safeArticleUrl('https://example.com/post'),'https://example.com/post')
  for(const url of ['javascript:alert(1)','//bad.example','/\\bad.example','data:text/html,hi','https://a:b@example.com'])assert.equal(safeArticleUrl(url),null)
})
test('game blocks cannot override the fixed game destinations',()=>{
  const valid=encodeBlock({type:'game',game:'auction'})
  assert.deepEqual(parseBlock(valid),{type:'game',game:'auction'})
  assert.equal(parseBlock('[[block:'+encodeURIComponent(JSON.stringify({type:'game',game:'__proto__'}))+']]'),null)
})
test('editorial settings do not appear in public article text or overwrite its content',()=>{
  const value=withSettings('Hello article',{focusKeyword:'IPL',related:['a-story']})
  assert.equal(visibleBody(value),'Hello article')
  assert.equal(readSettings(value).focusKeyword,'IPL')
  assert.deepEqual(articleBlocks(value),[{markdown:'Hello article'}])
})
test('content blocks retain position between paragraphs and never activate in code fences',()=>{
  const marker=encodeBlock({type:'game',game:'quiz'})
  assert.deepEqual(articleBlocks('First\n\n'+marker+'\n\nLast').map(b=>'content' in b?'game':'text'),['text','game','text'])
  assert.deepEqual(articleBlocks('```\n'+marker+'\n```'),[{markdown:'```\n'+marker+'\n```'}])
})
test('table rows and image metadata are validated',()=>{
  assert.equal(parseBlock(encodeBlock({type:'table',title:'Scorecard',rows:[['Name','Runs'],['A']]})),null)
  assert.equal(parseBlock(encodeBlock({type:'image',url:'javascript:bad',alt:'A',caption:'',credit:''})),null)
  assert.ok(parseBlock(encodeBlock({type:'chart',title:'Runs',rows:[['Player A',30]]})))
})
