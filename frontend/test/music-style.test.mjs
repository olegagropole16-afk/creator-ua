import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../../public/music-style.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../public/index.html',import.meta.url),'utf8');
function open(language='uk'){
 const nodes=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],{value:'',textContent:'',addEventListener(event,fn){this[event]=fn},focus(){this.focused=true},select(){this.selected=true}}]));
 nodes.genreChoice.options=['rap','pop','ballad','rock','house','techno','folk','rnb'].map(value=>({value}));
 nodes.ownChoice.options=[];nodes.ownChoice.append=option=>nodes.ownChoice.options.push(option);
 const clipboard=[], window={};let blocked=false;
 const context={window,document:{createElement:()=>({})},$:id=>nodes[id],hasResult:false,currentLang:()=>language,navigator:{clipboard:{async writeText(value){if(blocked)throw Error("unavailable");clipboard.push(value)}}}};
 vm.runInNewContext(source,context);
 function result(text,prompt='',mode='text',kind='ai'){
  context.hasResult=true;nodes.output.textContent=text;window.creatorGenre.setResult({text,prompt,mode,kind});
 }
 return {nodes,context,result,clipboard,block:()=>blocked=true,clear:()=>window.creatorGenre.setResult(null)};
}
test('song text automatically suggests rap from explicit request and copies only the generic style',async()=>{
 const {nodes,result,clipboard}=open();
 assert.equal(nodes.genreTools.hidden,true);
 result('**Куплет 1**\nМрія мого життя, мій шлях\n**Приспів**\nМи йдемо!','Напиши сучасний український реп');
 assert.equal(nodes.genrePanel.hidden,false);assert.equal(nodes.genreChoice.value,'rap');
 assert.match(nodes.genrePrompt.value,/Modern hip-hop/);assert.match(nodes.genrePrompt.value,/rap delivery/);
 await nodes.genreCopy.click();assert.deepEqual(clipboard,[nodes.genrePrompt.value]);
 assert.doesNotMatch(clipboard[0],/Мрія мого життя|Напиши сучасний/);
 assert.equal(nodes.genreStatus.textContent,'Стиль скопійовано.');
});
test('infers contrasting genres using lyric content and lets the user override',()=>{
 const {nodes,result}=open();
 result('[Куплет 1]\nКохаю тебе, серце сумує, ніч без тебе','Пісня');
 assert.equal(nodes.genreChoice.value,'ballad');
 result('[Verse]\nТанцюй до ранку, клуб і неон, ритм у серці','Пісня');
 assert.equal(nodes.genreChoice.value,'house');
 nodes.genreChoice.value='rock';nodes.genreChoice.change();assert.match(nodes.genrePrompt.value,/Modern rock/);
 result('Я встаю, боротися за мрію, свій шлях та успіх','Пісня');
 assert.equal(nodes.genreChoice.value,'rap');
});
test('ordinary text requires explicit click and pictures/videos are excluded',()=>{
 const {nodes,result}=open('en');
 result('An ordinary publication about a restaurant.','write a post','social');
 assert.equal(nodes.genreTools.hidden,false);assert.equal(nodes.genrePanel.hidden,true);
 nodes.genreOpen.click();assert.equal(nodes.genrePanel.hidden,false);assert.equal(nodes.genreChoice.value,'pop');
 result('picture prompt','generate a photo','image');assert.equal(nodes.genreTools.hidden,true);
 result('video script','generate a video','video');assert.equal(nodes.genreTools.hidden,true);
});
test('instrumental prompt has no conflicting vocal direction',()=>{
 const {nodes,result}=open('en');
 result('Future track\nTrack type: Instrumental','Modern techno instrumental','music');
 assert.equal(nodes.genreChoice.value,'techno');assert.match(nodes.genrePrompt.value,/Instrumental only, no vocals/);
 assert.doesNotMatch(nodes.genrePrompt.value,/vocal delivery|supplied lyrics|expressive vocal/);
});
test('stale results are not copied; clipboard fallback and reset',async()=>{
 const {nodes,result,clipboard,block,clear}=open();
 result('[Куплет]\nПривіт','Реп');block();await nodes.genreCopy.click();
 assert.equal(nodes.genrePrompt.selected,true);assert.match(nodes.genreStatus.textContent,/скопіюй вручну/);
 nodes.output.textContent='other';await nodes.genreCopy.click();assert.equal(clipboard.length,0);
 clear();assert.equal(nodes.genreTools.hidden,true);assert.equal(nodes.genrePrompt.value,'');
});
test('six localizations, no network or persistent storage and hooked to live result lifecycle',()=>{
 for(const lang of ['uk','en','pl','es','de','fr']){
  const {nodes,result}=open(lang);result('[Verse]\nhello','rap song');
  assert.ok(nodes.genreLabel.textContent);assert.ok(nodes.genreCopy.textContent);
 }
 assert.doesNotMatch(source,/\bfetch\s*\(|XMLHttpRequest|new Audio\s*\(|localStorage|sessionStorage|innerHTML/);
 assert.match(html,/window\.creatorGenre\?\.setResult\(result\)/);
 assert.match(html,/window\.creatorGenre\?\.setResult\(null\)/);
 assert.match(html,/src="\/music-style.js\?v=3"/);
});

test('transfer targets real short lyric text only; demo, prose and excessive text use style only',()=>{
 const {nodes,result,context,clear}=open();
 const transfers=[];context.window.creatorMusic={fromStyle:v=>transfers.push(v)};
 const original='[Verse]\nMy supplied lyric';
 result(original,'rap song');
 assert.equal(nodes.genreTransfer.hidden,false);
 assert.equal(nodes.genreTransfer.textContent,'Перенести слова й стиль');
 nodes.genreTransfer.click();assert.equal(transfers.at(-1).lyrics,original);
 assert.match(transfers.at(-1).style,/hip-hop/);
 result('[Verse]\nLocal demo template','rap song','text','demo');
 nodes.genreTransfer.click();assert.equal(transfers.at(-1).lyrics,null);
 result('ordinary post','write a cafe post','social');nodes.genreOpen.click();nodes.genreTransfer.click();
 assert.equal(transfers.at(-1).lyrics,null);
 result('[Verse]\n'+'x'.repeat(5001),'rap song');nodes.genreTransfer.click();
 assert.equal(transfers.at(-1).lyrics,null);
 result('[Verse]\nWords','techno instrumental');nodes.genreTransfer.click();
 assert.equal(transfers.at(-1).instrumental,true);assert.equal(transfers.at(-1).lyrics,null);
 const before=transfers.length;
 nodes.output.textContent='stale';nodes.genreTransfer.click();assert.equal(transfers.length,before);
 clear();nodes.genreTransfer.click();assert.equal(transfers.length,before);
});

test('own lyrics offer a style without a result and copy only the style',async()=>{
 const {nodes:n,clipboard}=open();
 n.musicType.value='song';n.musicLyrics.value='Я кохаю тебе, серце чекає';n.musicLyrics.input();
 assert.equal(n.ownStyle.hidden,false);
 n.ownSuggest.click();assert.equal(n.ownChoice.value,'ballad');
 assert.equal(n.ownChoice.options.length,8);
 n.ownChoice.value='rap';n.ownChoice.change();await n.ownCopy.click();
 assert.match(clipboard[0],/hip-hop/);assert.doesNotMatch(clipboard[0],/кохаю/);
 assert.equal(n.prompt.value,'');assert.equal(n.musicLyrics.value,'Я кохаю тебе, серце чекає');
 n.musicLyrics.value='інший текст';n.musicLyrics.input();
 assert.equal(n.ownSuggestion.hidden,true);assert.equal(n.ownPrompt.value,'');
 n.musicType.value='instrumental';n.musicType.change();assert.equal(n.ownStyle.hidden,true);
});
test('local suggestion ignores previous instrumental result and offers manual copy',async()=>{
 const {nodes:n,result,block,clear}=open();
 result('Instrumental','instrumental');n.musicType.value='song';
 n.musicLyrics.value='Техно';n.musicLyrics.input();n.ownSuggest.click();
 assert.match(n.ownPrompt.value,/techno/);assert.doesNotMatch(n.ownPrompt.value,/no vocals/);
 block();await n.ownCopy.click();assert.ok(n.ownPrompt.selected);
 clear();assert.equal(n.ownPrompt.value,'');
});

test('own style copies current voice, requested tempo and direct start without copying the brief',async()=>{
 const {nodes:n,clipboard}=open();
 n.musicType.value='song';n.musicLyrics.value='Реп про місто';n.musicVoice.value='male';
 n.prompt.value='Особисте завдання, 145 BPM, без інтро';n.ownSuggest.click();
 assert.match(n.ownPrompt.value,/145 BPM.*Male lead vocal.*no intro/);
 n.musicVoice.value='female';n.musicVoice.change();
 n.prompt.value='Особисте завдання, 102 уд.\/хв';n.prompt.input();
 await n.ownCopy.click();
 assert.match(clipboard[0],/102 BPM.*Female lead vocal/);
 assert.doesNotMatch(clipboard[0],/Особисте|no intro|Male lead|145/);
 assert.equal(clipboard[0],n.ownPrompt.value);
});
test('style adapts to genre and leaves an automatic voice unspecified',()=>{
 const {nodes:n}=open();
 n.musicType.value='song';n.musicLyrics.value='Техно';n.prompt.value='999 BPM';n.ownSuggest.click();
 assert.match(n.ownPrompt.value,/136 BPM/);
 n.ownChoice.value='house';n.ownChoice.change();
 assert.match(n.ownPrompt.value,/124 BPM/);
 assert.doesNotMatch(n.ownPrompt.value,/lead vocal|999/);
});
