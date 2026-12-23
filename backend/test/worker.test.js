import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../worker.js";

test("production Worker serves the site and backend on the same hostname",async()=>{
 const env={ASSETS:{fetch:async()=>new Response("site")}};
 assert.equal(await(await worker.fetch(new Request("https://creator-ua.example/"),env)).text(),"site");
 const health=await(await worker.fetch(new Request("https://creator-ua.example/health"),env)).json();
 assert.equal(health.generationEnabled,false);
 const validation=await worker.fetch(new Request("https://creator-ua.example/api/v1/generations/validate",{method:"POST",headers:{"content-type":"application/json",Origin:"https://creator-ua.example"},body:JSON.stringify({type:"text",prompt:"Write a post"})}),env);
 assert.equal(validation.status,200);
 assert.equal((await validation.json()).generationEnabled,false);
});
