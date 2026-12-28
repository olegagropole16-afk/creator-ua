import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateTextMicros } from './text-cost.mjs';
const example = {model:'gpt-5.4-mini',inputTokens:1000,outputTokens:800};
test('standard OpenAI token prices in integer micros',()=>{
  assert.equal(estimateTextMicros(example),4350);
  assert.equal(estimateTextMicros({...example,model:'gpt-5.4-mini-2026-03-17'}),4350);
});
test('discount only the cache count actually supplied',()=>{
  assert.equal(estimateTextMicros({...example,cachedInputTokens:400}),4080);
  assert.equal(estimateTextMicros({...example,cachedInputTokens:0}),4350);
});
test('round upper to the next micro',()=>{
  assert.equal(estimateTextMicros({...example,inputTokens:1,outputTokens:0}),1);
  assert.equal(estimateTextMicros({...example,inputTokens:0,outputTokens:1}),5);
});
test('refuse unknown model and missing or malformed usage',()=>{
  for(const fields of [{model:'unpriced'},{inputTokens:undefined},{outputTokens:-1},{outputTokens:0.1},{cachedInputTokens:1001},{cachedInputTokens:null}]) {
    assert.throws(()=>estimateTextMicros({...example,...fields}));
  }
});
