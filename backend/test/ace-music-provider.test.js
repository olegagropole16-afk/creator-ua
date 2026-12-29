import test from 'node:test';
import assert from 'node:assert/strict';
import {startAceMusic,aceMusicStatus,aceModel,aceProviderCostCents} from '../src/ace-music-provider.js';
const env={ACE_MUSIC_ENABLED:'private-pilot',ACE_API_KEY:'mock-secret'};
const brief={style:'Original folk pop, warm male vocal',lyrics:'[Verse]\nСвітло сходить над землею',confirmApiCost:true,confirmOriginalRights:true};
const id='t_'+'a'.repeat(32);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
const noNetwork=()=>{assert.fail('Unexpected network call')};
const success={task_id:id,capability:'song_generate',status:'succeeded',result:{songs:[{
  audio_url:'https://api.acemusic.ai/v1/dl/mp3-token',wav_url:'https://api.acemusic.ai/v1/dl/wav-token'}]}};
test('disabled and missing secret fail before network',async()=>{
  await assert.rejects(startAceMusic({},brief,'job1',noNetwork),/disabled/);
  await assert.rejects(startAceMusic({ACE_MUSIC_ENABLED:'private-pilot'},brief,'job1',noNetwork),/missing_key/);
});
test('requires explicit cost and input rights confirmation and bounded text',async()=>{
  for(const invalid of [{...brief,confirmApiCost:false},{...brief,confirmOriginalRights:false},{...brief,lyrics:''},{...brief,style:'x'.repeat(2001)}])
    await assert.rejects(startAceMusic(env,invalid,'job1',noNetwork),/invalid/);
  await assert.rejects(startAceMusic(env,brief,'bad key',noNetwork),/invalid_request_id/);
});
test('fixed one-song v1 request preserves Ukrainian lyrics and ignores overrides',async()=>{
  let calls=0;
  const got=await startAceMusic(env,{...brief,model:'other',duration_sec:360,formats:['flac'],abc:'reference'},'job1',async(url,options)=>{
    calls++;
    assert.equal(url,'https://api.acemusic.ai/v1/tasks');
    assert.equal(options.method,'POST');
    assert.equal(options.headers.Authorization,'Bearer mock-secret');
    assert.equal(options.headers['Idempotency-Key'],'creator-music-job1');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),{capability:'song_generate',params:{
      model:aceModel,caption:brief.style,lyrics:brief.lyrics,instrumental:false,duration_sec:120,formats:['mp3','wav'],stream:false}});
    return json({task_id:id,status:'queued'},202);
  });
  assert.equal(calls,1);assert.deepEqual(got,{providerTaskId:id});assert.equal(aceProviderCostCents,12);
});
test('uncertain or rejected submission never retries',async()=>{
  for(const fake of [()=>{throw new Error('timeout')},()=>json({},409),()=>json({},429),()=>json({},500),()=>json({task_id:'bad'},202)]){
    let calls=0;
    await assert.rejects(startAceMusic(env,brief,'job1',async()=>{calls++;return fake()}),/unknown_start/);
    assert.equal(calls,1);
  }
});
test('status lookup is GET and normalizes pending and confirmed failure',async()=>{
  for(const status of ['queued','running','streaming','failed']){
    const got=await aceMusicStatus(env,id,async(url,options)=>{
      assert.equal(url,'https://api.acemusic.ai/v1/tasks/'+id);
      assert.equal(options.method,'GET');
      assert.equal(options.redirect,'error');
      return json({task_id:id,capability:'song_generate',status});
    });
    assert.equal(got.state,status==='failed'?'failed':'processing');
  }
});
test('completed task returns private descriptors only, not audio or charges',async()=>{
  const got=await aceMusicStatus(env,id,async()=>json(success));
  assert.deepEqual(got,{state:'succeeded',originals:[{format:'mp3',internalUrl:success.result.songs[0].audio_url},
    {format:'wav',internalUrl:success.result.songs[0].wav_url}]});
});
test('invalid task and mismatched status stay unresolved',async()=>{
  await assert.rejects(aceMusicStatus(env,'../',noNetwork),/invalid_task/);
  await assert.rejects(aceMusicStatus(env,id,async()=>json({...success,task_id:'t_'+'b'.repeat(32)})),/status_unavailable/);
  await assert.rejects(aceMusicStatus(env,id,async()=>json({},404)),/status_unavailable/);
});
test('missing format, duplicate songs, foreign or malformed URL are rejected',async()=>{
  for(const patch of [{wav_url:undefined},{wav_url:'http://api.acemusic.ai/v1/dl/wav-token'},
    {wav_url:'https://evil.test/v1/dl/wav-token'},{wav_url:'https://api.acemusic.ai/other'},
    {wav_url:success.result.songs[0].audio_url}]){
    await assert.rejects(aceMusicStatus(env,id,async()=>json({...success,result:{songs:[{...success.result.songs[0],...patch}]}})),/invalid_result/);
  }
  await assert.rejects(aceMusicStatus(env,id,async()=>json({...success,result:{songs:[success.result.songs[0],success.result.songs[0]]}})),/invalid_result/);
});
