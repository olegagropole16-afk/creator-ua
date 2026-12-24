import test from "node:test";
import assert from "node:assert/strict";
import {generateText,textInput} from "../src/text-provider.js";

test("text provider is server-only, uses configured model and bounded output",async()=>{
  const result=await generateText({OPENAI_API_KEY:"fake-key",OPENAI_TEXT_MODEL:"test-model"},{prompt:"Write a post",language:"uk",mode:"social",tone:"friendly"},async(url,opts)=>{
    assert.equal(url,"https://api.openai.com/v1/responses");
    assert.equal(opts.headers.Authorization,"Bearer fake-key");
    const body=JSON.parse(opts.body);
    assert.equal(body.model,"test-model");assert.equal(body.max_output_tokens,1600);
    assert.equal(body.store,false);assert.match(body.instructions,/Ukrainian/);
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Sample output"}]}],usage:{input_tokens:20,output_tokens:25}});
  });
  assert.equal(result.partial,false);assert.equal(result.text,"Sample output");assert.equal(result.usage.outputTokens,25);
});
test("missing provider keys and malformed inputs cannot call the provider",async()=>{
  const noCall=()=>assert.fail("Provider should not be called");
  await assert.rejects(generateText({}, {prompt:"Write a post"},noCall),/not configured/);
  for(const input of [{prompt:"x"},{prompt:"a".repeat(4001)},{prompt:"test",mode:"unknown"},{prompt:"test",language:"constructor"}])assert.throws(()=>textInput(input));
});
test("provider errors and incomplete or empty results are not treated as success",async()=>{
  const env={OPENAI_API_KEY:"fake",OPENAI_TEXT_MODEL:"test"};
  for(const result of [new Response("private provider error",{status:429}),Response.json({status:"incomplete"}),Response.json({status:"completed",output:[]})]){
    await assert.rejects(generateText(env,{prompt:"A valid prompt"},async()=>result));
  }
});

test("only a length-truncated answer can be displayed as a draft",async()=>{
  const request=reason=>generateText({OPENAI_API_KEY:"mock",OPENAI_TEXT_MODEL:"test-model"},{prompt:"Write a post"},async()=>Response.json({
    status:"incomplete",incomplete_details:{reason},
    output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Draft"}]}]
  }));
  const draft=await request("max_output_tokens");
  assert.equal(draft.partial,true);
  assert.equal(draft.text,"Draft");
  await assert.rejects(request("content_filter"),/filtered/);
  await assert.rejects(request("unknown"),/incomplete/);
});
