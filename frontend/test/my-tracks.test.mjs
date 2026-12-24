import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('tracks load on demand and are discarded on account change',async()=>{
  const nodes={},revoked=[];
  function node(tag){
    return {tag,children:[],get firstChild(){return this.children[0]},
      replaceChildren(...kids){this.children=kids},append(...kids){this.children.push(...kids)},
      pause(){this.paused=true},load(){},remove(){},removeAttribute(){},setAttribute(){}};
  }
  const window={},document={createElement:node,getElementById:id=>nodes[id]??=node(id)};
  let calls=0,release;
  const fetch=async path=>{
    calls++;
    if(path.endsWith('.mp3'))return new Response(new Uint8Array(3),{headers:{'Content-Type':'audio/mpeg'}});
    if(calls>2)return new Promise(resolve=>{release=resolve});
    return Response.json({userId:'a',tracks:[{id:'song',created:'now',formats:[{bytes:3,format:'mp3'}]}]});
  };
  vm.runInNewContext(readFileSync(new URL('../../public/my-tracks.js',import.meta.url),'utf8'),
    {window,document,AbortController,fetch,URL:{createObjectURL:()=>'blob:test',revokeObjectURL:url=>revoked.push(url)}});
  window.creatorTracks.connect('uk','a',async()=>'token');
  assert.equal(calls,0);
  nodes.myTracks.open=true;
  await nodes.tracksRefresh.onclick();
  const card=nodes.trackList.firstChild;
  assert.equal(card.children[1].children.length,1);
  await card.children[1].firstChild.onclick();
  assert.equal(card.children[2].controls,true);
  assert.equal(card.children[3].download,'kreator-song.mp3');
  window.creatorTracks.reset();
  assert.equal(card.children[2].paused,true);
  assert.deepEqual(revoked,['blob:test']);
  assert.equal(nodes.trackList.children.length,0);
  window.creatorTracks.connect('uk','a',async()=>'token');
  nodes.myTracks.open=true;
  const pending=nodes.tracksRefresh.onclick();
  await Promise.resolve();
  await new Promise(resolve=>setImmediate(resolve));
  window.creatorTracks.connect('uk','b',async()=>'other');
  nodes.myTracks.open=true;
  release(Response.json({userId:'a',tracks:[{id:'old',formats:[{bytes:3,format:'mp3'}]}]}));
  await pending;
  assert.equal(nodes.trackList.children.length,0);
});
