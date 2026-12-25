(()=>{
  "use strict";
  const strings={
    uk:["Диктувати","Стоп","Галерея","Камера","Прибрати фото","Браузер може передати голос сервісу розпізнавання. Диктування не запускає AI.","Торкнись поля й натисни мікрофон на клавіатурі.","Слухаю…","Обери фото до 15 МБ. Якщо воно не відкривається, спробуй JPEG.","Фото лише для перегляду. Демо його не аналізує.","Надіслати це фото в OpenAI разом із запитом. Можлива додаткова плата.","Підтвердь надсилання фото або прибери його.","Поділитися","Завершуй диктування або зачекай на фото.","Ліміт тексту — 4000 символів.","Фото готове. Для AI постав галочку нижче."],
    en:["Dictate","Stop","Gallery","Camera","Remove photo","Your browser may send voice to a speech service. Dictation does not run AI.","Tap the field and use the keyboard microphone.","Listening…","Select a photo up to 15 MB. Try JPEG if it fails.","Preview only. The demo ignores photos.","Send this photo to OpenAI with my prompt. Extra charges may apply.","Confirm photo sharing or remove it.","Share","Finish dictating or wait for the photo.","Limit reached (4000 characters).","Photo ready. Tick the box below for AI."],
    pl:["Dyktuj","Stop","Galeria","Aparat","Usuń zdjęcie","Przeglądarka może wysłać głos do usługi rozpoznawania mowy.","Użyj mikrofonu na klawiaturze.","Słucham…","Wybierz zdjęcie do 15 MB. Spróbuj JPEG.","Tylko podgląd w demo.","Wyślij zdjęcie z zapytaniem do OpenAI. Możliwe dodatkowe koszty.","Potwierdź wysłanie lub usuń zdjęcie.","Udostępnij","Zakończ dyktowanie lub poczekaj na zdjęcie.","Limit 4000 znaków.","Zdjęcie gotowe. Zaznacz pole poniżej."],
    de:["Diktieren","Stopp","Galerie","Kamera","Foto entfernen","Der Browser kann Audio an einen Spracherkennungsdienst senden.","Nutze das Mikrofon der Tastatur.","Höre zu…","Foto bis 15 MB wählen. JPEG versuchen.","In der Demo nur Vorschau.","Foto mit Anfrage an OpenAI senden. Zusatzkosten möglich.","Foto bestätigen oder entfernen.","Teilen","Diktat beenden oder auf Foto warten.","Maximal 4000 Zeichen.","Foto bereit. Unten bestätigen."],
    es:["Dictar","Parar","Galería","Cámara","Quitar foto","El navegador puede enviar audio a un servicio de reconocimiento.","Usa el micrófono del teclado.","Escuchando…","Elige una foto de hasta 15 MB. Prueba JPEG.","Solo vista previa en la demo.","Enviar la foto con la solicitud a OpenAI. Puede haber cargos adicionales.","Confirma el envío o quita la foto.","Compartir","Termina de dictar o espera la foto.","Límite de 4000 caracteres.","Foto lista. Marca la casilla de abajo."],
    fr:["Dicter","Arrêter","Galerie","Caméra","Retirer la photo","Le navigateur peut envoyer la voix à un service de reconnaissance.","Utilisez le micro du clavier.","Écoute…","Photo de 15 Mo max. Essayez le format JPEG.","Aperçu uniquement en démo.","Envoyer cette photo avec la demande à OpenAI. Frais possibles.","Confirmez l’envoi ou retirez la photo.","Partager","Terminez la dictée ou attendez la photo.","Limite de 4000 caractères.","Photo prête. Cochez la case ci-dessous."]
  };
  const tr=i=>(strings[currentLang()]||strings.en)[i];
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  const field=$("prompt"), box=$("photoBox"), check=$("sendPhoto");
  let rec=null,photo="",pending=false,seq=0,used=false,locked=false;
  function note(s=""){$("mediaStatus").textContent=s;}
  function labels(){
    $("micLabel").textContent=tr(rec?1:0);
    $("dictate").setAttribute("aria-pressed",String(Boolean(rec)));
    $("galleryLabel").textContent=tr(2);
    $("cameraLabel").textContent=tr(3);
    $("removePhoto").textContent=tr(4);
    $("mediaHint").textContent=tr(Speech?5:6);
    $("photoInfo").textContent=tr($("privateTools").hidden?9:15);
    $("consentText").textContent=tr(10);
    $("shareResult").textContent=tr(12);
  }
  function stop(){
    const old=rec;
    rec=null;
    if(old){try{old.abort();}catch{}}
    note();labels();
  }
  function keyboard(){stop();field.focus();note(tr(6));}
  $("dictate").onclick=()=>{
    if(locked||window.creatorDevice?.recording())return;
    if(rec){try{rec.stop();}catch{stop();}return;}
    if(!Speech){keyboard();return;}
    try{
      const r=rec=new Speech();
      r.lang=({uk:"uk-UA",en:"en-US",de:"de-DE",pl:"pl-PL",fr:"fr-FR",es:"es-ES"})[currentLang()]||"uk-UA";
      r.continuous=false;r.interimResults=false;
      used=false;
      r.onresult=e=>{
        if(rec!==r)return;
        for(let i=e.resultIndex||0;i<e.results.length;i++){
          const result=e.results[i];
          if(!result.isFinal)continue;
          const words=result[0].transcript.trim();
          if(!words)continue;
          const value=field.value+(field.value&&!/\s$/.test(field.value)?" ":"")+words;
          field.value=value.slice(0,4000);
          field.dispatchEvent(new Event("input",{bubbles:true}));
          used=true;note(value.length>4000?tr(14):"");
        }
      };
      r.onerror=()=>{if(rec===r)keyboard();};
      r.onend=()=>{if(rec!==r)return;rec=null;labels();if(!used)note(tr(6));};
      r.start();labels();note(tr(7));
    }catch{keyboard();}
  };
  function refresh(){window.dispatchEvent(new Event("creator-photo"));}
  function remove(){
    seq++;pending=false;photo="";check.checked=false;
    $("sendPhotoLabel").hidden=box.hidden=true;
    $("photoThumb").removeAttribute("src");
    note();refresh();
  }
  async function select(file){
    if(!file||locked)return;
    remove();
    if(file.size>15*1024*1024||!/^image\/(jpeg|png|heic|heif|webp)$/i.test(file.type)){note(tr(8));return;}
    const id=seq;
    pending=true;note("…");
    let url;
    try{
      url=URL.createObjectURL(file);
      const img=new Image();
      img.src=url;
      await img.decode();
      if(seq!==id)return;
      const w=img.naturalWidth,h=img.naturalHeight;
      if(!w||!h||w*h>60000000)throw Error();
      const scale=Math.min(1,1024/Math.max(w,h));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(w*scale));
      canvas.height=Math.max(1,Math.round(h*scale));
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let jpg=canvas.toDataURL("image/jpeg",0.81);
      if(jpg.length>1000000)jpg=canvas.toDataURL("image/jpeg",0.55);
      canvas.width=canvas.height=1;
      if(jpg.length>1000000||!jpg.startsWith("data:image/jpeg;base64,"))throw Error();
      photo=jpg;
      $("photoThumb").src=photo;
      box.hidden=$("sendPhotoLabel").hidden=false;
      labels();note();
    }catch{if(id===seq)note(tr(8));}
    finally{if(url)URL.revokeObjectURL(url);if(id===seq){pending=false;refresh();}}
  }
  for(const type of ["gallery","camera"]){
    const input=$(type+"File");
    $(type+"Btn").onclick=()=>{stop();input.click();};
    input.onchange=()=>{const file=input.files[0];input.value="";select(file);};
  }
  $("removePhoto").onclick=remove;
  function clear(){stop();remove();}
  $("clearoutput").addEventListener("click",clear);
  $("lang").addEventListener("change",stop);
  window.addEventListener("pagehide",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&rec)stop();});
  new MutationObserver(labels).observe($("privateTools"),{attributes:true,attributeFilter:["hidden"]});
  window.creatorCapture={
    stopDictation:stop,
    clear,
    hasPhoto:()=>Boolean(photo),
    lock(value){
      locked=value;
      for(const id of ["dictate","galleryBtn","cameraBtn","removePhoto","sendPhoto"])$(id).disabled=value;
      if(!value)check.checked=false;
    },
    selection(){
      if(rec||pending)return {blocked:tr(13)};
      if(!photo)return {};
      return check.checked?{photo,photoConsent:true}:{blocked:tr(11)};
    }
  };
  if(typeof navigator.share==="function"){
    $("shareResult").hidden=false;
    $("shareResult").onclick=async()=>{
      if(!hasResult)return;
      try{await navigator.share({text:$("output").textContent});}
      catch(e){if(e.name!=="AbortError")$("statusline").textContent=extra[currentLang()].copyError;}
    };
  }
  labels();$("capture").hidden=false;
})();
