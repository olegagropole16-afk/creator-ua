const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../public');
let privateOwner=false, signedIn=false, writes=0;
const profile=()=>({user:{id:'local-owner'},credits:0,textPreview:privateOwner,remaining:1,ownerCreditTest:privateOwner,videoPilot:privateOwner?'succeeded':undefined,imagePilot:{generate:'failed'},mediaProbe:privateOwner?'succeeded':undefined,audioCheck:privateOwner?'succeeded':undefined});
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p.startsWith('/api/')){
   if(req.method!=='GET')writes++;
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify(p==='/api/v1/me'?profile():p==='/api/v1/credits'?{userId:'local-owner',balance:0,entries:[]}:p==='/api/v1/tracks'?{userId:'local-owner',tracks:[]}:{}));return;
 }
 const file=path.join(root,p==='/'?'index.html':p==='/account'?'account.html':p);
 if(!file.startsWith(root)||!fs.existsSync(file)){res.statusCode=404;res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},locale:'uk-UA'});
 page.setDefaultTimeout(10000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // All third-party network is blocked in this offline preview. Stub the SDK only.
 await page.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(origin))return route.continue();
   if(url.includes('cdn.jsdelivr.net/npm/@supabase/supabase-js')){
     const session=signedIn?{access_token:'test-token',user:{id:'fixture-auth'}}:null;
     const body='window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:'+JSON.stringify(session)+'}}),getUser:async()=>({data:{user:{id:"fixture-auth",email:"owner@example.invalid"}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})}})};';
     return route.fulfill({status:200,contentType:'application/javascript',body});
   }
   return route.abort();
 });
 await page.goto(origin);await page.waitForSelector('#generate');
 assert.equal(await page.locator('[data-mode]').count(),6);
 async function noOverflow(width,lang){
   await page.setViewportSize({width,height:844});
   await page.selectOption('#lang',lang);
   const result=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,viewport:innerWidth,overflow:[...document.querySelectorAll('body *')].filter(el=>{const b=el.getBoundingClientRect();return b.width&&b.right>innerWidth+1}).map(el=>({tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className:'',right:Math.round(el.getBoundingClientRect().right),text:el.innerText?.slice(0,70)})).slice(0,15),tiles:[...document.querySelectorAll('[data-mode]')].map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,scroll:el.scrollWidth,client:el.clientWidth,txt:el.innerText}))}));
   if(result.doc>result.viewport+1)await page.screenshot({path:'studio-overflow.png',fullPage:true});
   assert.ok(result.doc<=result.viewport+1,JSON.stringify({width,lang,result}));
   assert.ok(result.tiles.every(t=>t.h>=76&&t.w>=110&&t.scroll<=t.client+2),JSON.stringify({width,lang,result}));
 }
 for(const lang of ['uk','en','pl','es','de','fr'])for(const w of [320,390,768,1280])await noOverflow(w,lang);
 await page.setViewportSize({width:390,height:844});await page.selectOption('#lang','uk');
 await page.screenshot({path:'studio-mobile.png'});
 // Every tile preserves mode switching, active state, local demo and mode-specific controls.
 for(const mode of ['text','social','idea','image','video','music']){
   await page.locator('[data-mode="'+mode+'"]').click();
   assert.equal(await page.locator('[data-mode="'+mode+'"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('[data-mode][aria-pressed=true]').count(),1);
   await page.fill('#prompt','Тестове оригінальне завдання');
   if(mode==='music')await page.fill('#musicLyrics','Ранок над землею');
   await page.click('#generate');
   assert.ok((await page.locator('#output').innerText()).trim().length>20);
 }
 await page.locator('[data-mode="music"]').click();await page.locator('#studioExtras summary').first().click();assert.equal(await page.locator('#coverEditor').isVisible(),true);
 assert.equal(await page.locator('#deviceTools').isVisible(),true);
 assert.equal(await page.locator('#localTrack').isVisible(),true);
 await page.locator('[data-mode="image"]').click();assert.equal(await page.locator('#photoFormat').isVisible(),true);
 await page.locator('[data-mode="video"]').click();assert.equal(await page.locator('#deviceTools').isVisible(),true);
 await page.locator('[data-mode="text"]').click();await page.fill('#prompt','Моя тестова робота');await page.click('#generate');
 await page.click('#saveWork');
 await page.click('#dockWorks');assert.equal(await page.locator('#workLibrary').getAttribute('open'),'');
 assert.ok((await page.locator('#workLibraryList').innerText()).includes('Моя тестова робота'));
 await page.click('#dockCredits');await page.locator('[data-plan="free"] button').click();assert.equal(await page.locator('#packDialog').isVisible(),true);
 await page.click('#packClose');
 await page.setViewportSize({width:1280,height:900});await page.goto(origin);await page.screenshot({path:'studio-desktop.png'});
 // Account login and mocked regular/owner profiles; no real credentials and no paid endpoint.
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/account');await page.waitForSelector('#auth:not([hidden])');
 assert.equal(await page.locator('#ownerTools').isVisible(),false);await page.screenshot({path:'studio-login.png'});
 signedIn=true;await page.goto(origin+'/account');await page.waitForSelector('#profile:not([hidden])');await page.waitForFunction(()=>document.getElementById('balance').textContent==='0');
 assert.equal(await page.locator('#ownerTools').isVisible(),false);
 privateOwner=true;await page.goto(origin+'/account');await page.waitForSelector('#ownerTools:not([hidden])');
 assert.equal(await page.locator('#ownerTools').getAttribute('open'),null);await page.screenshot({path:'studio-account.png'});
 await page.locator('#ownerToolsTitle').click();assert.ok(await page.locator('#videoPilot').isVisible());
 assert.equal(writes,0);assert.deepEqual(errors,[]);
 console.log('PASS: 24 language/viewport combinations, 6 studio modes, local save, demo store, guest/regular/owner account, zero POSTs and no uncaught JS errors.');
 await browser.close();server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
