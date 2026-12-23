import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const html=readFileSync(new URL("../../public/account.html",import.meta.url),"utf8");
const js=readFileSync(new URL("../../public/account.js",import.meta.url),"utf8");
const home=readFileSync(new URL("../../public/index.html",import.meta.url),"utf8");
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function mock({initialSession=null,hash=""}={}){
  const elements=new Map(),calls=[];
  const element=id=>{
    if(!elements.has(id))elements.set(id,{hidden:true,value:"",textContent:"",disabled:false,classList:{toggle(){}},setAttribute(){}});
    return elements.get(id);
  };
  const session={access_token:"test-access-token"};
  let cb=null;
  const auth={
    onAuthStateChange(fn){cb=fn;},
    async getSession(){return {data:{session:initialSession}};},
    async getUser(){return {data:{user:{email:"tester@example.test"}}};},
    async signUp(input){calls.push(["signup",input]);return {data:{session:null}};},
    async signInWithPassword(input){calls.push(["login",input]);return {data:{session}};},
    async resetPasswordForEmail(email,options){calls.push(["reset",email,options]);return {};},
    async updateUser(input){calls.push(["update",input]);return {};},
    async signOut(){calls.push(["logout"]);if(cb)cb("SIGNED_OUT",null);return {};}
  };
  const context={
    document:{documentElement:{},getElementById:element,querySelectorAll:()=>[]},
    navigator:{language:"en"},localStorage:{getItem:()=>null},
    location:{origin:"https://creator.example.test",hash},
    URLSearchParams,setTimeout,
    window:{supabase:{createClient:(url,key)=>{assert.match(url,/^https:\/\/[a-z]+\.supabase\.co$/);assert.match(key,/^sb_publishable_/);return {auth};}}},
    fetch:async(path,options)=>{calls.push(["profile",path,options.headers.Authorization]);return {status:503};}
  };
  vm.runInNewContext(js,context);
  return {el:element,calls,emit:(...args)=>cb(...args)};
}
const submit={preventDefault(){}};
test("account is reachable and has no embedded service secret",()=>{
  assert.match(home,/href="\/account"/);
  assert.match(html,/id="authForm"/);
  assert.match(html,/id="recovery"/);
  assert.match(html,/Content-Security-Policy/);
  assert.doesNotMatch(js,/sb_secret_|service_role/);
});
test("signup uses correct redirect and requests email confirmation",async()=>{
  const {el,calls}=mock();await settle();
  el("signupTab").onclick();el("email").value="tester@example.test";el("password").value="test-password";
  await el("authForm").onsubmit(submit);
  assert.equal(calls[0][0],"signup");
  assert.equal(calls[0][1].options.emailRedirectTo,"https://creator.example.test/account");
  assert.match(el("status").textContent,/confirm your registration/);
  assert.equal(el("password").value,"");
});
test("sign-in verifies identity, sends bearer token and never invents credit balance",async()=>{
  const {el,calls}=mock();await settle();el("email").value="tester@example.test";el("password").value="test-password";
  await el("authForm").onsubmit(submit);
  assert.equal(el("profileEmail").textContent,"tester@example.test");
  assert.equal(el("balance").textContent,"—");
  assert.equal(calls.find(x=>x[0]==="profile")[2],"Bearer test-access-token");
  await el("logout").onclick();
  assert.equal(el("profile").hidden,true);
});
test("password recovery sends redirect and handles recovery state",async()=>{
  const {el,calls,emit}=mock();await settle();
  el("forgot").onclick();el("email").value="tester@example.test";
  await el("authForm").onsubmit(submit);
  assert.equal(calls[0][0],"reset");
  assert.equal(calls[0][2].redirectTo,"https://creator.example.test/account");
  emit("PASSWORD_RECOVERY",{access_token:"test-access-token"});
  assert.equal(el("recovery").hidden,false);
  el("newPassword").value="new-password";
  await el("recovery").onsubmit(submit);
  assert.equal(calls[1][0],"update");
  assert.equal(el("newPassword").value,"");
});
