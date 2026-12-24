import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../public/content-templates.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
const keys=['general','beauty','food','shop','services','creator','artist'];
const buttons=['templatePost','templateReels','templateAd'];
function open(lang='uk'){
  const nodes={};
  const $=id=>nodes[id]??={value:'',textContent:'',hidden:false,focus(){this.focused=true},addEventListener(k,fn){this[k]=fn}};
  $('templateCategory').options=keys.map(value=>({value,textContent:''}));$('templateCategory').value='general';
  let switches=0;
  const document={documentElement:{lang},getElementById:$,querySelector(selector){assert.equal(selector,'[data-mode="social"]');return {click(){switches++}}}};
  runInNewContext(source,{document,fetch(){throw Error('unexpected network')},localStorage:{setItem(){throw Error('unexpected storage')}}});
  return {$,document,get switches(){return switches}};
}
test('all 21 combinations provide distinct, localized, editable text prompts without submitting',()=>{
  for(const lang of ['uk','en','pl','es','de','fr']){
    const a=open(lang);const prompts=new Set();
    for(const key of keys){a.$('templateCategory').value=key;for(const button of buttons){a.$('prompt').value='';a.$(button).click();const p=a.$('prompt').value;assert.ok(p.length>100&&p.length<4000);prompts.add(p);assert.ok(a.$('prompt').focused);}}
    assert.equal(prompts.size,21);assert.equal(a.switches,21);
  }
});
test('templates preserve existing text, avoid exact repeated insertion, and do not exceed the prompt limit',()=>{
  const a=open();a.$('templateCategory').value='beauty';a.$('prompt').value='Мій бренд — салон';a.$('templateAd').click();
  const p=a.$('prompt').value;assert.match(p,/^Мій бренд — салон\n\nНапиши рекламний текст/);assert.match(p,/Салон краси та перукар/);assert.match(p,/Не вигадуй ціни/);
  a.$('templateAd').click();assert.equal(a.$('prompt').value,p);assert.equal(a.switches,1);assert.match(a.$('templateStatus').textContent,/уже додано/);
  a.$('prompt').value='x'.repeat(3999);a.$('templatePost').click();assert.equal(a.$('prompt').value.length,3999);assert.equal(a.switches,1);assert.match(a.$('templateStatus').textContent,/4000/);
});
test('language moves labels without changing selection or any existing prompt',()=>{
  const a=open();const titles=new Set();a.$('templateCategory').value='shop';a.$('prompt').value='Keep existing draft';
  for(const lang of ['uk','en','pl','es','de','fr']){a.document.documentElement.lang=lang;a.$('lang').change();titles.add(a.$('templateTitle').textContent);assert.equal(a.$('templateCategory').value,'shop');assert.ok(a.$('templateCategory').options.every(x=>x.textContent));assert.equal(a.$('prompt').value,'Keep existing draft');}
  assert.equal(titles.size,6);assert.equal(a.switches,0);
});
test('the new panel remains compact and collapsed by default, with unchanged generation controls',()=>{
  assert.match(html,/<details id="contentTemplates" hidden>/);assert.match(html,/content-templates\.js\?v=1/);
  const panel=html.slice(html.indexOf('<details id="contentTemplates"'),html.indexOf('<details id="brandProfile"'));
  assert.equal((panel.match(/<select\b/g)||[]).length,1);assert.equal((panel.match(/<button\b/g)||[]).length,3);assert.doesNotMatch(panel,/<form|type="submit"|\bopen\b/);
  assert.match(html,/<button[^>]*id="generate"/);
});
