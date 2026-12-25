// Owner-only text preview. Demo controls never call the provider.
(async()=>{
  const library=window.creatorLibrary;
  const setScope=id=>{library?.setScope(id);window.creatorBrand?.setScope(id);};
  if(!window.supabase?.createClient){setScope("guest");return;}
  const client=window.supabase.createClient("https://motjgrcobujzfhjbfgkg.supabase.co","sb_publishable_yvS_0a2LKo7MTWI9Qqa6XA_ZpQkqjRv",{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
  });
  const words={
    uk:["Приватний тест","Створити текст з AI","Спроб залишилося","OpenAI отримає запит і може списати кошти з API-балансу. Усі режими повертають лише текст. Кнопка вище створює безкоштовну демочернетку.","Історія AI у цій вкладці","Очистити історію","Створюю…","Введи щонайменше 3 символи.","Чернетка · Досягнуто ліміту довжини.","Перевір доступ і залишок спроб у кабінеті.","Збережи важливі тексти до закриття вкладки.","Демо безкоштовне. Приватний тест OpenAI запускається окремою кнопкою."],
    en:["Private test","Generate AI text","Attempts left","OpenAI receives your request. API charges may apply. Text only in all modes. The button above runs a free demo.","AI history in this tab","Clear history","Writing…","Enter at least 3 characters.","Draft · Length limit reached.","Check access and attempts in your account.","Download important texts before closing this tab.","Free demo. Use the separate button for the private OpenAI test."],
    pl:["Test prywatny","Utwórz tekst AI","Pozostałe próby","Zapytanie trafi do OpenAI. Możliwe opłaty API. Tylko tekst. Powyżej bezpłatne demo.","Historia AI w tej karcie","Wyczyść historię","Tworzenie…","Wpisz minimum 3 znaki.","Szkic · Limit długości.","Sprawdź dostęp i próby na koncie.","Pobierz tekst przed zamknięciem karty.","Bezpłatne demo i osobny test OpenAI."],
    es:["Prueba privada","Crear texto con IA","Intentos restantes","OpenAI recibe la solicitud. Puede haber cargos de API. Solo texto. Demo gratis arriba.","Historial de IA en esta pestaña","Borrar historial","Escribiendo…","Escribe al menos 3 caracteres.","Borrador · Límite de longitud.","Revisa tu cuenta y los intentos.","Guarda el texto antes de cerrar la pestaña.","Demo gratuita y prueba privada de OpenAI por separado."],
    de:["Privater Test","KI-Text erstellen","Versuche übrig","Anfrage an OpenAI. API-Kosten möglich. Nur Text. Kostenlose Demo oben.","KI-Verlauf in diesem Tab","Verlauf löschen","Erstelle…","Mindestens 3 Zeichen eingeben.","Entwurf · Längenlimit erreicht.","Zugang und Versuche im Konto prüfen.","Vor dem Schließen Texte herunterladen.","Kostenlose Demo und separater OpenAI-Test."],
    fr:["Test privé","Créer un texte IA","Essais restants","Envoi à OpenAI. Frais API possibles. Texte uniquement. Démo gratuite ci-dessus.","Historique IA de cet onglet","Effacer l’historique","Rédaction…","Saisissez au moins 3 caractères.","Brouillon · Limite atteinte.","Vérifiez votre accès et vos essais.","Enregistrez le texte avant de fermer cet onglet.","Démo gratuite et test privé OpenAI séparé."]
  };
  const labels=()=>words[currentLang()]||words.en;
  const photoActions={
    uk:["Проаналізувати фото з AI","Спроб для фото не залишилося","Спроби для тексту закінчилися. Додай фото для окремого тесту.","Спроби закінчилися"],
    en:["Analyze photo with AI","No photo attempts left","Text limit reached. Add a photo for the separate test.","No attempts left"],
    pl:["Analizuj zdjęcie z AI","Brak prób ze zdjęciem","Dodaj zdjęcie do osobnego testu.","Brak prób"],
    de:["Foto mit KI analysieren","Keine Fotoversuche mehr","Foto für separaten Test hinzufügen.","Keine Versuche mehr"],
    fr:["Analyser la photo avec l’IA","Aucun essai photo restant","Ajoutez une photo pour le test séparé.","Aucun essai restant"],
    es:["Analizar foto con IA","No quedan intentos de foto","Añade una foto para la prueba aparte.","No quedan intentos"]
  };
  const key="creator:recent";
  let items=[],owner="",subject="",left=0,busy=false,version=0,showingAI=false,sessionChecked=false;
  function show(text,entry={}){
    hasResult=true;
    showingAI=true;
    $("output").textContent=text;
    library?.setResult({text,mode:entry.mode||"text",prompt:entry.prompt||"",kind:"ai"});
    $("statusline").textContent="OpenAI";
    $("aiMessage").textContent="";
    $("output").scrollIntoView({block:"nearest"});
  }
  let photoLeft=0;
  const hasPhoto=()=>window.creatorCapture?.hasPhoto()===true;
  const available=()=>hasPhoto()?photoLeft:left;
  function render(){
    const l=labels();
    $("aiLabel").textContent=l[0]+" · "+l[2]+" "+left+"/3";
    $("aiNote").textContent=l[3]+" "+l[10];
    if(window.creatorCapture){
      $("aiLabel").textContent=l[0]+" · "+l[2]+" · "+({uk:"Текст",pl:"Tekst",fr:"Texte",es:"Texto"}[currentLang()]||"Text")+" "+left+"/3 · "+({uk:"Фото",pl:"Zdjęcie",es:"Foto",de:"Foto"}[currentLang()]||"Photo")+" "+photoLeft+"/1";
    }
    $("aiRun").disabled=busy||available()<1;
    const actions=photoActions[currentLang()]||photoActions.en;
    $("aiRun").textContent=busy?l[6]:hasPhoto()?(photoLeft?actions[0]:actions[1]):left?l[1]:photoLeft?actions[2]:actions[3];
    $("sendPhotoLabel").hidden=!hasPhoto()||!photoLeft;
    if(hasPhoto()&&!photoLeft)$("photoInfo").textContent=actions[1];
    $("hero-status").textContent=l[0]+" · OpenAI";
    $("aiSummary").textContent=l[4]+" ("+items.length+")";
    $("aiForget").textContent=l[5];
    $("aiForget").hidden=!items.length;
    $("aiForget").disabled=busy;
    $("aiList").replaceChildren();
    for(const entry of items){
      const button=document.createElement("button");
      button.type="button";
      button.disabled=busy;
      button.textContent=new Date(entry.date).toLocaleTimeString(currentLang(),{hour:"2-digit",minute:"2-digit"})+" · "+entry.text.slice(0,70);
      button.onclick=()=>show(entry.text,entry);
      $("aiList").append(button);
    }
    document.querySelector("#studio .notice").textContent=l[11];
    document.querySelector("#studio .secthead p").textContent=l[11];
    if(!hasResult)$("output").textContent="…";
  }
  function reset(){
    window.creatorTracks?.reset();
    setScope(null);
    window.creatorCapture?.clear();
    version++;
    owner=subject="";
    if(typeof extra!=="undefined")$("hero-status").textContent=extra[currentLang()].beta;
    items=[];
    $("privateTools").hidden=true;
    $("aiList").replaceChildren();
    $("aiMessage").textContent="";
    if(showingAI)$("clearoutput").click();
    try{sessionStorage.removeItem(key);}catch{}
  }
  client.auth.onAuthStateChange((event,session)=>{
    if(event==="SIGNED_OUT"){reset();setScope("guest");}
    else if((subject&&session?.user?.id!==subject)||(!subject&&sessionChecked&&session?.user?.id&&event!=="INITIAL_SESSION"))reset();
  });
  const epoch=version;
  const {data:{session}}=await client.auth.getSession();
  if(epoch!==version)return;
  sessionChecked=true;
  if(!session){setScope("guest");return;}
  subject=session.user.id;
  const response=await fetch("/api/v1/me",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
  if(!response.ok)return;
  const profile=await response.json();
  if(epoch!==version)return;
  setScope(typeof profile.user?.id==="string"?profile.user.id:null);
  if(typeof profile.user?.id==="string"){
    const connectTracks=()=>{if(epoch===version)window.creatorTracks?.connect(currentLang(),profile.user.id,async()=>{
      const {data:{session:current}}=await client.auth.getSession();
      if(epoch!==version||!current||current.user.id!==subject)throw Error("session");
      return current.access_token;
    });};
    connectTracks();
    $("lang").addEventListener("change",connectTracks);
  }
  if(profile.worksCloudTest===true&&typeof profile.user?.id==="string"){
    library?.setCloudAccess?.(profile.user.id,async(path,body)=>{
      const {data:{session:current}}=await client.auth.getSession();
      if(epoch!==version||!current||current.user.id!==subject)throw Error("session");
      return fetch("/api/v1/works"+path,{
        method:body?"POST":"GET",cache:"no-store",
        headers:{Authorization:"Bearer "+current.access_token,...(body?{"Content-Type":"application/json"}:{})},
        ...(body?{body:JSON.stringify(body)}:{})
      });
    });
  }
  if(!profile.textPreview||!Number.isInteger(profile.remaining))return;
  owner=profile.user.id;
  left=profile.remaining;
  photoLeft=profile.photoRemaining===1?1:0;
  window.addEventListener?.("creator-photo",()=>{if(owner){$("aiMessage").textContent="";render();}});
  try{
    const old=JSON.parse(sessionStorage.getItem(key));
    if(old?.user===owner&&Array.isArray(old.items))items=old.items.filter(x=>typeof x?.text==="string"&&Number.isFinite(x.date)).slice(0,10);
  }catch{}
  $("aiForget").onclick=()=>{
    items=[];
    try{sessionStorage.removeItem(key);}catch{}
    render();
  };
  $("aiRun").onclick=async()=>{
    if(!owner||busy||!available())return;
    const prompt=$("prompt").value.trim(), language=currentLang();
    if(prompt.length<3){$("aiMessage").textContent=labels()[7];return;}
    const tone=["creative","professional","friendly","energetic"][$("tone").selectedIndex],requestMode=mode;
    const media=window.creatorCapture?.selection() || {};
    if(media.blocked){$("aiMessage").textContent=media.blocked;return;}
    const body=JSON.stringify({prompt,language,tone,mode,...media});
    window.creatorCapture?.lock(true);
    const own=version;
    busy=true;
    $("aiMessage").textContent="";
    $("generate").disabled=$("clearoutput").disabled=true;
    render();
    try{
      const {data:{session}}=await client.auth.getSession();
      if(own!==version||!session||session.user.id!==subject){reset();return;}
      const r=await fetch("/api/v1/text-preview",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body});
      const result=await r.json();
      if(version!==own)return;
      if(result.photoRemaining===0)photoLeft=0;
      if(Number.isInteger(result.remaining))left=result.remaining;
      if(!r.ok||!result.text){
        const errors={empty_balance:"Баланс OpenAI API вичерпано.",quota:"Перевір квоту OpenAI API.",permission:"Перевір дозволи ключа OpenAI.",authentication:"OpenAI не підтвердив доступ.",model:"Модель недоступна.",rate:"Перевищено частоту запитів.",length_limit:"Досягнуто ліміту довжини.",filtered:"Відповідь зупинено фільтром вмісту.",busy_or_limit:"Спроби вичерпано або запит обробляється."};
        $("aiMessage").textContent=currentLang()==="uk"&&Object.hasOwn(errors,result.error)?errors[result.error]:labels()[9]+" ("+r.status+")";
        return;
      }
      const text=(result.partial?labels()[8]+"\n\n":"")+result.text;
      const entry={text,date:Date.now(),prompt,mode:requestMode};
      items.unshift(entry);
      items=items.slice(0,10);
      try{sessionStorage.setItem(key,JSON.stringify({user:owner,items}));}catch{}
      show(text,entry);
    }catch{if(own===version)$("aiMessage").textContent=labels()[9];}
    finally{
      window.creatorCapture?.lock(false);
      busy=false;
      $("generate").disabled=$("clearoutput").disabled=false;
      if(owner)render();
    }
  };
  for(const id of ["generate","clearoutput"])$(id).addEventListener("click",()=>{showingAI=false;$("aiMessage").textContent="";});
  $("lang").addEventListener("change",()=>{if(owner)render();});
  $("privateTools").hidden=false;
  render();
})().catch(()=>{document.getElementById("privateTools").hidden=true;});

