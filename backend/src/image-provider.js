// Private image pilot. Model, output size and quality are fixed on the server.
export const imageModel="gpt-image-2.6-flare";
export function imageInput(body){
  if(!body||!["generate","edit"].includes(body.action)||body.confirmApiCost!==true||
     typeof body.prompt!=="string"||body.prompt.trim().length<3||body.prompt.length>1000)throw Error("invalid");
  let image;
  if(body.action==="edit"){
    const prefix="data:image/jpeg;base64,";
    if(body.photoConsent!==true||typeof body.photo!=="string"||body.photo.length>1000000||!body.photo.startsWith(prefix))throw Error("invalid photo");
    image=Uint8Array.from(atob(body.photo.slice(prefix.length)),c=>c.charCodeAt(0));
    if(image.length<32||image[0]!==255||image[1]!==216||image[2]!==255||
       image.at(-2)!==255||image.at(-1)!==217)throw Error("invalid photo");
  }else if(body.photo!==undefined)throw Error("unexpected photo");
  return {action:body.action,prompt:body.prompt.trim(),image};
}
export class ImageFailure extends Error {}
export async function createImage(env,input,fetcher=fetch){
  const headers={Authorization:"Bearer "+env.OPENAI_API_KEY};
  const params={model:imageModel,prompt:input.prompt,n:1,size:"1024x1024",quality:"low",
    complexity:"low",output_format:"jpeg",output_compression:80};
  let body;
  if(input.action==="edit"){
    body=new FormData();
    for(const [key,value] of Object.entries(params))body.append(key,String(value));
    body.append("image[]",new Blob([input.image],{type:"image/jpeg"}),"source.jpg");
  }else{
    headers["Content-Type"]="application/json";
    body=JSON.stringify(params);
  }
  const response=await fetcher("https://api.openai.com/v1/images/"+(input.action==="edit"?"edits":"generations"),
    {method:"POST",headers,body,signal:AbortSignal.timeout(120000)});
  if(!response.ok){
    if(response.status>=400&&response.status<500&&![408,409].includes(response.status)){
      throw new ImageFailure(response.status===403?"permission":response.status===429?"quota_or_rate":"provider_rejected");
    }
    throw Error("unknown outcome");
  }
  const result=await response.json();
  const data=result.data?.[0]?.b64_json;
  if(typeof data!=="string"||data.length>7000000||!data.startsWith("/9j/")||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error("unknown output");
  const raw=atob(data);
  if(!raw.endsWith("\xff\xd9"))throw Error("unknown output");
  return data;
}
