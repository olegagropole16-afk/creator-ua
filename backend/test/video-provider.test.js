import test from "node:test";
import assert from "node:assert/strict";
import {videoInput,startVideo,videoStatus,videoProviderCredits} from "../src/video-provider.js";
const env={RUNWAYML_API_SECRET:"fixture-key"};
const body={prompt:"Мальовничий берег на світанку",confirmApiCost:true};
const id="17f20503-6c24-4c16-946b-35dbbce2af2f";
test("video request fixed to one five-second vertical Gen-4.5 clip, no client pricing/model overrides",async()=>{
  assert.equal(videoProviderCredits,60);
  assert.deepEqual(videoInput({...body,model:"other",duration:60,ratio:"4k",outputFormat:"prores"}),{
    model:"gen4.5",promptText:body.prompt,ratio:"720:1280",duration:5
  });
  let calls=0;
  const data=await startVideo(env,body,async(url,opts)=>{
    calls++;
    assert.equal(url,"https://api.dev.runwayml.com/v1/text_to_video");
    assert.equal(opts.method,"POST");assert.equal(opts.headers.Authorization,"Bearer fixture-key");
    assert.equal(opts.headers["X-Runway-Version"],"2024-11-06");
    assert.equal(opts.redirect,"error");
    assert.deepEqual(JSON.parse(opts.body),videoInput(body));
    return Response.json({id});
  });
  assert.equal(calls,1);assert.deepEqual(data,{providerTaskId:id});
});
test("cost confirmation and provider key are required before a request",async()=>{
  const never=()=>assert.fail("Unexpected provider request");
  await assert.rejects(startVideo(env,{...body,confirmApiCost:false},never),/invalid/);
  await assert.rejects(startVideo(env,{...body,prompt:"a".repeat(1001)},never),/invalid/);
  await assert.rejects(startVideo({},body,never),/missing_key/);
});
test("unknown start never resubmits; status uses the original ID and distinguishes terminal outcomes",async()=>{
  let calls=0;
  await assert.rejects(startVideo(env,body,async()=>{calls++;throw Error("timeout");}),/unknown_start/);
  assert.equal(calls,1);
  await assert.rejects(startVideo(env,body,async()=>Response.json({error:"bad"},{status:403})),/provider_rejected/);
  for(const [status,state] of [["PENDING","processing"],["THROTTLED","processing"],["RUNNING","processing"],["FAILED","failed"],["CANCELED","cancelled"]]){
    const result=await videoStatus(env,id,async(url,opts)=>{
      assert.equal(url,"https://api.dev.runwayml.com/v1/tasks/"+id);
      assert.equal(opts.method,"GET");
      return Response.json({id,status});
    });
    assert.deepEqual(result,{state});
  }
  await assert.rejects(videoStatus(env,"../other",()=>assert.fail("unexpected fetch")),/invalid_task/);
  await assert.rejects(videoStatus(env,id,async()=>Response.json({id,status:"SUCCEEDED",output:["http://example.org/video.mp4"]})),/status_unavailable/);
  await assert.rejects(videoStatus(env,id,async()=>Response.json({id,status:"SUCCEEDED",output:[]})),/status_unavailable/);
  assert.deepEqual(await videoStatus(env,id,async()=>Response.json({id,status:"SUCCEEDED",output:["https://example.org/video.mp4"]})),{state:"succeeded",internalOutputUrl:"https://example.org/video.mp4"});
});
