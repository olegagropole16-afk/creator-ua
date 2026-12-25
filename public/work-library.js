// Local, opt-in collection of text results. No AI, file upload, or sync requests.
(()=>{
  const keyPrefix="creator-ua:works:v1:";
  const modes=["text","social","idea","image","video","music"],limit=30;
  const copy={
    uk:["Мої роботи","Зберегти в мої роботи","До 30 текстових робіт. Зберігаються лише в цьому браузері, окремо для кожного акаунта та гостя. Не зберігай приватне на спільному пристрої; очищення даних браузера видалить роботи.","Поки немає робіт. Створи чернетку та натисни «Зберегти в мої роботи».","Відкрити","Видалити","Роботу збережено.","Ця робота вже збережена.","Ліміт 30 робіт. Видали непотрібну роботу або збережи результат як файл.","Не вдалося отримати доступ до сховища. Завантаж результат як .txt.","Видалити цю роботу з браузера?","Роботу видалено.","Роботу відкрито.","Демо","AI-текст","Зачекай на перевірку акаунта або онови сторінку.","Без назви"],
    en:["My works","Save to my works","Up to 30 text works, stored only in this browser, separately for each account and guest. Avoid saving private content on shared devices. Clearing browser data deletes works.","No saved works yet. Create a draft and choose Save to my works.","Open","Delete","Work saved.","Already saved.","30-work limit. Delete a work or download the result.","Storage unavailable. Download the result as a .txt file.","Delete this work from the browser?","Work deleted.","Work opened.","Demo","AI text","Wait for account verification or refresh the page.","Untitled"],
    pl:["Moje prace","Zapisz w moich pracach","Do 30 prac tekstowych, tylko w tej przeglądarce, osobno dla każdego konta i gościa. Nie zapisuj prywatnych treści na wspólnym urządzeniu. Wyczyszczenie danych przeglądarki usuwa prace.","Brak prac. Utwórz szkic i zapisz go.","Otwórz","Usuń","Praca zapisana.","Ta praca jest już zapisana.","Limit 30 prac. Usuń pracę lub pobierz plik.","Pamięć niedostępna. Pobierz plik .txt.","Usunąć tę pracę z przeglądarki?","Praca usunięta.","Praca otwarta.","Demo","Tekst AI","Poczekaj na sprawdzenie konta lub odśwież stronę.","Bez tytułu"],
    es:["Mis trabajos","Guardar en mis trabajos","Hasta 30 trabajos de texto, solo en este navegador, por cuenta e invitado. Evita guardar contenido privado en dispositivos compartidos. Borrar los datos del navegador elimina los trabajos.","No hay trabajos. Crea y guarda un borrador.","Abrir","Eliminar","Trabajo guardado.","Ya está guardado.","Límite de 30 trabajos. Elimina uno o descarga el archivo.","Almacenamiento no disponible. Descarga el archivo .txt.","¿Eliminar este trabajo del navegador?","Trabajo eliminado.","Trabajo abierto.","Demo","Texto IA","Espera la verificación de la cuenta o actualiza la página.","Sin título"],
    de:["Meine Werke","In meine Werke speichern","Bis zu 30 Textwerke nur in diesem Browser, getrennt nach Konto und Gast. Keine privaten Inhalte auf gemeinsam genutzten Geräten speichern. Löschen der Browserdaten entfernt die Werke.","Keine Werke gespeichert. Entwurf erstellen und speichern.","Öffnen","Löschen","Werk gespeichert.","Bereits gespeichert.","Limit von 30 Werken. Lösche ein Werk oder lade die Datei herunter.","Speicher nicht verfügbar. Lade die .txt-Datei herunter.","Dieses Werk aus dem Browser löschen?","Werk gelöscht.","Werk geöffnet.","Demo","KI-Text","Warte auf die Kontoprüfung oder lade die Seite neu.","Ohne Titel"],
    fr:["Mes créations","Enregistrer dans mes créations","Jusqu’à 30 créations textuelles, uniquement dans ce navigateur, séparées par compte et invité. Évitez les contenus privés sur un appareil partagé. Effacer les données du navigateur supprime les créations.","Aucune création. Créez puis enregistrez un brouillon.","Ouvrir","Supprimer","Création enregistrée.","Déjà enregistrée.","Limite de 30 créations. Supprimez-en une ou téléchargez le fichier.","Stockage indisponible. Téléchargez le fichier .txt.","Supprimer cette création du navigateur ?","Création supprimée.","Création ouverte.","Démo","Texte IA","Attendez la vérification du compte ou actualisez la page.","Sans titre"]
  };
  const l=()=>copy[currentLang()]||copy.en;
  const scopeCopy={
    uk:["Гостьові роботи на пристрої","Роботи акаунта","Відкрити гостя","Відкрити акаунт","Демочернетку можна зберегти локально без підтвердження акаунта.","Збережено у гостьові роботи цього браузера.","Для збереження AI-тексту онови сторінку та увійди.","Сховище недоступне. Відкрий сайт у Safari або завантаж .txt."],
    en:["Guest works on device","Account works","Open guest works","Open account works","Demo drafts can be saved locally without account verification.","Saved in this browser's guest works.","Refresh and sign in to save AI text.","Storage unavailable. Open in Safari or download .txt."],
    pl:["Prace gościa na urządzeniu","Prace konta","Otwórz prace gościa","Otwórz prace konta","Szkice demo można zapisać lokalnie bez weryfikacji konta.","Zapisano w pracach gościa.","Odśwież stronę i zaloguj się, aby zapisać tekst AI.","Otwórz stronę w Safari lub pobierz .txt."],
    es:["Trabajos locales de invitado","Trabajos de la cuenta","Abrir invitado","Abrir cuenta","Puedes guardar borradores de demo sin verificar la cuenta.","Guardado en trabajos de invitado.","Actualiza e inicia sesión para guardar texto IA.","Abre en Safari o descarga .txt."],
    de:["Gastwerke auf dem Gerät","Kontowerke","Gastwerke öffnen","Kontowerke öffnen","Demoentwürfe können ohne Kontoprüfung lokal gespeichert werden.","In Gastwerken gespeichert.","Aktualisiere die Seite und melde dich an, um KI-Text zu speichern.","In Safari öffnen oder .txt herunterladen."],
    fr:["Créations invité sur l’appareil","Créations du compte","Ouvrir invité","Ouvrir compte","Les brouillons démo sont enregistrables sans vérifier le compte.","Enregistré dans les créations invité.","Actualisez et connectez-vous pour enregistrer le texte IA.","Ouvrez dans Safari ou téléchargez .txt."]
  };
  const sc=()=>scopeCopy[currentLang()]||scopeCopy.en;
  const exportCopy={
    uk:["Завантажити всі (.txt)","Файл міститиме завдання й тексти лише поточної локальної бібліотеки. Файл не зашифрований. Продовжити?","Файл підготовлено.","Не вдалося підготувати файл.","Завдання","Результат"],
    en:["Download all (.txt)","Export prompts and texts from the current local library only? The file is not encrypted.","File prepared.","Could not prepare the file.","Prompt","Result"],
    pl:["Pobierz wszystkie (.txt)","Pobrać polecenia i teksty tylko z bieżącej lokalnej biblioteki? Plik nie jest szyfrowany.","Plik gotowy.","Nie udało się przygotować pliku.","Polecenie","Wynik"],
    es:["Descargar todo (.txt)","¿Exportar las solicitudes y textos solo de la biblioteca local actual? El archivo no está cifrado.","Archivo preparado.","No se pudo preparar el archivo.","Solicitud","Resultado"],
    de:["Alles herunterladen (.txt)","Anfragen und Texte nur aus der aktuellen lokalen Bibliothek exportieren? Die Datei ist nicht verschlüsselt.","Datei vorbereitet.","Datei konnte nicht vorbereitet werden.","Anfrage","Ergebnis"],
    fr:["Tout télécharger (.txt)","Exporter les demandes et les textes de la bibliothèque locale actuelle uniquement ? Le fichier n’est pas chiffré.","Fichier préparé.","Impossible de préparer le fichier.","Demande","Résultat"]
  };
  const ec=()=>exportCopy[currentLang()]||exportCopy.en;
  let scope=null,accountScope=null,result=null,items=[],available=false,fallbackChosen=false;
  const key=()=>keyPrefix+(scope==="guest"?"guest":"account:"+scope);
  const validResult=x=>x&&typeof x.text==="string"&&x.text.trim()&&x.text.length<=30000&&typeof x.prompt==="string"&&x.prompt.length<=4000&&modes.includes(x.mode)&&["demo","ai"].includes(x.kind);
  const validEntry=x=>validResult(x)&&typeof x.id==="string"&&x.id.length<=100&&Number.isSafeInteger(x.date)&&x.date>0&&x.date<8640000000000000;
  function read(){
    if(scope===null)throw Error("scope");
    const raw=localStorage.getItem(key());
    if(raw===null)return [];
    if(raw.length>1200000)throw Error("size");
    const data=JSON.parse(raw);
    if(!Array.isArray(data)||data.length>limit||!data.every(validEntry)||new Set(data.map(x=>x.id)).size!==data.length)throw Error("data");
    return data;
  }
  function status(message){$("workLibraryStatus").textContent=message||"";}
  function button(label,handler){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=handler;return b;}
  function canSave(){return !!(result&&hasResult&&$("output").textContent===result.text);}
  function updateSave(){ $("saveWork").disabled=!canSave(); cloudButtons(); }
  function render(){
    const w=l();$("saveWork").textContent=w[1];$("workLibraryHint").textContent=w[2];
    $("workLibraryList").replaceChildren();
    available=false;items=[];
    $("exportWorks").textContent=ec()[0];$("exportWorks").hidden=true;$("exportWorks").disabled=true;
    $("workLibrarySwitch").hidden=scope!==null&&!accountScope;
    $("workLibrarySwitch").textContent=scope==="guest"?sc()[3]:sc()[2];
    updateSave();
    if(scope===null){$("workLibraryTitle").textContent=w[0];status(sc()[4]);return;}
    try{items=read();available=true;}catch{status(sc()[7]);}
    $("workLibraryTitle").textContent=w[0]+" · "+items.length+"/"+limit;
    $("workLibraryHint").textContent=(scope==="guest"?sc()[0]:sc()[1])+". "+w[2];
    if(!available)return;
    const exportable=items.length>0&&(scope!=="guest"||items.every(x=>x.kind==="demo"));
    $("exportWorks").hidden=!exportable;$("exportWorks").disabled=!exportable;
    if(!items.length){const p=document.createElement("p");p.textContent=w[3];$("workLibraryList").append(p);}
    const own=scope;
    for(const item of items){
      const card=document.createElement("article"),title=document.createElement("strong"),meta=document.createElement("p"),preview=document.createElement("p"),actions=document.createElement("div");
      title.textContent=(item.prompt||item.text).replace(/\s+/g," ").trim().slice(0,100)||w[16];
      const kind=item.kind==="ai"?w[14]:w[13];
      const modeLabel=localeText[currentLang()]?.side?.[modes.indexOf(item.mode)]||item.mode;
      meta.textContent=kind+" · "+modeLabel+" · "+new Date(item.date).toLocaleString(currentLang(),{dateStyle:"short",timeStyle:"short"});
      preview.textContent=item.text.slice(0,160)+(item.text.length>160?"…":"");
      actions.className="outputtools";
      actions.append(button(w[4],()=>{if(scope!==own)return;open(item.id);}),button(w[5],()=>{if(scope!==own)return;remove(item.id);}));
      card.append(title,meta,preview,actions);$("workLibraryList").append(card);
    }
  }
  function setResult(value){
    result=validResult(value)?{text:value.text,prompt:value.prompt,mode:value.mode,kind:value.kind}:null;
    window.creatorGenre?.setResult(result);
    if(result?.kind==="ai"&&accountScope&&scope!==accountScope){scope=accountScope;fallbackChosen=false;status("");render();}
    updateSave();
  }
  function clearOutput(){
    result=null;window.creatorGenre?.setResult(null);window.creatorMusic?.clear();window.creatorLocalTrack?.clear();window.creatorDevice?.clear();window.creatorCover?.clear();window.creatorPhotoFormat?.clear();hasResult=false;$("prompt").value="";$("output").textContent=localeText[currentLang()].output;$("statusline").textContent="";
  }
  function setScope(next){
    if(next!==null&&(typeof next!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(next)))next=null;
    if(next===null){clearCloud();accountScope=null;fallbackChosen=false;if(scope!==null||result?.kind==="ai")clearOutput();scope=null;$("workLibrary").open=false;status("");render();return;}
    if(cloudAccess&&cloudAccess.uid!==next)clearCloud();
    accountScope=next==="guest"?null:next;
    if(accountScope&&scope==="guest"&&fallbackChosen){render();return;}
    if(next!==scope){
      // A demo made while the account is loading remains editable. Never carry an AI result to another account.
      if(result?.kind==="ai"||scope!==null)clearOutput();
      scope=next;status("");
    }
    render();
  }
  function save(){
    if(!canSave())return;
    $("workLibrary").open=true;
    if(result.kind==="ai"&&(!accountScope||scope!==accountScope)){status(sc()[6]);return;}
    if(scope===null){scope="guest";fallbackChosen=true;}
    try{
      const all=read();
      if(all.some(x=>x.text===result.text&&x.prompt===result.prompt&&x.mode===result.mode&&x.kind===result.kind)){status(l()[7]);return;}
      if(all.length>=limit){status(l()[8]);return;}
      const id=typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
      const entry={id,date:Date.now(),...result};
      const encoded=JSON.stringify([entry,...all]);
      if(encoded.length>1200000){status(l()[8]);return;}
      localStorage.setItem(key(),encoded);
      render();status(fallbackChosen?sc()[5]:l()[6]);
    }catch{render();status(sc()[7]);}
  }
  function open(id){
    try{
      const item=read().find(x=>x.id===id);if(!item){render();return;}
      if(item.kind==="ai"&&scope==="guest"){status(sc()[6]);return;}
      document.querySelector('[data-mode="'+item.mode+'"]')?.click();
      $("prompt").value=item.prompt;hasResult=true;$("output").textContent=item.text;
      setResult(item);$("statusline").textContent=l()[12];$("output").scrollIntoView?.({block:"nearest"});
    }catch{status(l()[9]);}
  }
  function exportLocal(){
    if(scope===null||!available)return;
    const own=scope;
    try{
      const all=read();if(!all.length||(own==="guest"&&all.some(x=>x.kind!=="demo"))){render();return;}
      if(!window.confirm(ec()[1])||scope!==own)return;
      const c=ec(),heading="KREATOR UA — "+(own==="guest"?sc()[0]:sc()[1]);
      const text=heading+"\n\n"+all.map((item,i)=>{
        const kind=item.kind==="ai"?l()[14]:l()[13];
        const label=localeText[currentLang()]?.side?.[modes.indexOf(item.mode)]||item.mode;
        return (i+1)+". "+kind+" · "+label+" · "+new Date(item.date).toISOString()+"\n"+c[4]+": "+item.prompt+"\n\n"+c[5]+":\n"+item.text;
      }).join("\n\n────────────────────\n\n");
      const blob=new Blob([text],{type:"text/plain;charset=utf-8"});
      const url=URL.createObjectURL(blob);
      try{const a=document.createElement("a");a.href=url;a.download="creator-ua-works.txt";a.click();status(c[2]);}
      finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }catch{status(ec()[3]);}
  }
  function remove(id){
    if(!window.confirm(l()[10]))return;
    try{
      const all=read(),remaining=all.filter(x=>x.id!==id);
      if(remaining.length===all.length){render();return;}
      localStorage.setItem(key(),JSON.stringify(remaining));render();status(l()[11]);
    }catch{status(l()[9]);}
  }
  // Separate, explicitly opt-in server library. Local save remains unchanged.
  const cloudCopy={
    uk:["Хмарні роботи","Зберегти у хмарі","Оновити список","Приватний тест: натискаючи «Зберегти у хмарі», ти передаєш текст і завдання на сервер для зберігання у своєму акаунті. До 30 робіт. Фото не завантажуються. Видалення прибирає роботу з активної бібліотеки; копії можуть залишатися у резервних копіях.","Робіт у хмарі поки немає.","Збережено у хмарі.","Вже є у хмарі.","Не вдалося з'єднатися з хмарою. Локальні роботи не змінено.","Ліміт 30 робіт. Видали непотрібну.","Видалити роботу з хмари?","Видалено з хмари.","Відкрито з хмари.","Зачекай…","Онови список, щоб побачити роботи.","Онови сторінку та увійди в акаунт.","Збережено, але список не оновився. Натисни «Оновити список»."],
    en:["Cloud works","Save to cloud","Refresh list","Private test: saving sends the text and prompt to the server in your account. Up to 30 works. Photos are not uploaded. Deletion removes the active record; backups may retain copies.","No cloud works yet.","Saved to cloud.","Already in cloud.","Cloud unavailable. Local works unchanged.","30-work limit. Delete an unwanted work.","Delete this cloud work?","Deleted from cloud.","Opened from cloud.","Please wait…","Refresh to view your works.","Refresh the page and sign in.","Saved, but the list could not refresh. Refresh the list."],
    pl:["Prace w chmurze","Zapisz w chmurze","Odśwież listę","Test prywatny: zapis przesyła tekst i polecenie na serwer konta. Do 30 prac. Zdjęcia nie są przesyłane. Kopie zapasowe mogą zachować usuniętą pracę.","Brak prac w chmurze.","Zapisano w chmurze.","Już zapisano.","Chmura niedostępna. Prace lokalne bez zmian.","Limit 30 prac. Usuń zbędną.","Usunąć pracę z chmury?","Usunięto z chmury.","Otwarto z chmury.","Czekaj…","Odśwież listę prac.","Odśwież stronę i zaloguj się.","Zapisano, ale lista się nie odświeżyła."],
    es:["Trabajos en la nube","Guardar en la nube","Actualizar lista","Prueba privada: guardar envía texto e instrucción al servidor de tu cuenta. Hasta 30 trabajos. No se suben fotos. Las copias de seguridad pueden conservar trabajos eliminados.","No hay trabajos en la nube.","Guardado en la nube.","Ya guardado.","Nube no disponible. Los trabajos locales no cambian.","Límite de 30 trabajos. Elimina uno.","¿Eliminar de la nube?","Eliminado de la nube.","Abierto desde la nube.","Espera…","Actualiza la lista de trabajos.","Actualiza la página e inicia sesión.","Guardado, pero no se actualizó la lista."],
    de:["Cloud-Werke","In der Cloud speichern","Liste aktualisieren","Privater Test: Speichern sendet Text und Auftrag an den Server deines Kontos. Bis zu 30 Werke. Keine Fotos werden hochgeladen. Sicherungen können gelöschte Werke enthalten.","Keine Cloud-Werke.","In der Cloud gespeichert.","Bereits gespeichert.","Cloud nicht verfügbar. Lokale Werke unverändert.","Limit 30 Werke. Lösche ein Werk.","Aus der Cloud löschen?","Aus Cloud gelöscht.","Aus Cloud geöffnet.","Bitte warten…","Aktualisiere die Werkliste.","Seite neu laden und anmelden.","Gespeichert, Liste konnte nicht aktualisiert werden."],
    fr:["Créations dans le cloud","Enregistrer dans le cloud","Actualiser la liste","Test privé : l'enregistrement envoie le texte et la consigne au serveur de votre compte. Jusqu'à 30 créations. Aucune photo envoyée. Les sauvegardes peuvent conserver les créations supprimées.","Aucune création dans le cloud.","Enregistré dans le cloud.","Déjà enregistré.","Cloud indisponible. Créations locales inchangées.","Limite de 30 créations. Supprimez-en une.","Supprimer du cloud ?","Supprimé du cloud.","Ouvert depuis le cloud.","Patientez…","Actualisez la liste des créations.","Actualisez la page et connectez-vous.","Enregistré, mais la liste n'a pas été actualisée."]
  };
  const cc=()=>cloudCopy[currentLang()]||cloudCopy.en;
  let cloudAccess=null,cloudVersion=0,cloudBusy=false,cloudItems=null;
  const cloudStatus=i=>{$("cloudStatus").textContent=i===null?"":cc()[i];};
  function cloudReady(){return !!cloudAccess&&!!accountScope&&cloudAccess.uid===accountScope;}
  function cloudSaveReady(){return cloudReady()&&!cloudBusy&&canSave()&&(result.kind!=="ai"||scope===accountScope);}
  function cloudButtons(){
    $("saveCloudWork").disabled=!cloudSaveReady();
    $("cloudRefresh").disabled=!cloudReady()||cloudBusy;
    $("cloudList").querySelectorAll?.("button").forEach(b=>{b.disabled=cloudBusy;});
  }
  function cloudRender(){
    const c=cc(),w=l();
    $("cloudWorks").hidden=!cloudReady();
    $("cloudTitle").textContent=c[0]+(cloudItems===null?"":" · "+cloudItems.length+"/30");
    $("cloudHint").textContent=c[3];$("saveCloudWork").textContent=c[1];$("cloudRefresh").textContent=c[2];
    $("cloudList").replaceChildren();
    if(cloudReady()&&cloudItems!==null){
      if(!cloudItems.length){const p=document.createElement("p");p.textContent=c[4];$("cloudList").append(p);}
      for(const item of cloudItems){
        const card=document.createElement("article"),title=document.createElement("strong"),preview=document.createElement("p"),meta=document.createElement("p"),actions=document.createElement("div");
        title.textContent=(item.prompt||item.preview).replace(/\s+/g," ").trim().slice(0,100)||w[16];
        meta.textContent=(item.kind==="ai"?w[14]:w[13])+" · "+new Date(item.date).toLocaleString(currentLang(),{dateStyle:"short",timeStyle:"short"});
        preview.textContent=item.preview;
        actions.className="outputtools";actions.append(button(w[4],()=>cloudAction("open",item.id)),button(w[5],()=>cloudAction("delete",item.id)));
        card.append(title,meta,preview,actions);$("cloudList").append(card);
      }
    }
    cloudButtons();
  }
  function clearCloud(){
    cloudVersion++;cloudAccess=null;cloudItems=null;cloudBusy=false;
    $("cloudWorks").open=false;cloudStatus(null);cloudRender();
  }
  function setCloudAccess(uid,request){
    clearCloud();
    if(typeof request!=="function"||uid!==accountScope||!uid)return;
    cloudAccess={uid,request};cloudStatus(13);cloudRender();
  }
  const cloudID=id=>typeof id==="string"&&/^[a-f0-9]{64}$/.test(id);
  const cloudMeta=x=>x&&cloudID(x.id)&&modes.includes(x.mode)&&["demo","ai"].includes(x.kind)&&typeof x.prompt==="string"&&x.prompt.length<=4000&&typeof x.preview==="string"&&x.preview.length<=320&&Number.isSafeInteger(x.date)&&x.date>0&&x.date<8640000000000000;
  async function cloudAction(action,id){
    if(!cloudReady()||cloudBusy)return;
    if(action==="save"&&!cloudSaveReady())return;
    if((action==="open"||action==="delete")&&!cloudID(id))return;
    if(action==="delete"&&!window.confirm(cc()[9]))return;
    const access=cloudAccess,version=cloudVersion;
    const current=()=>cloudReady()&&cloudVersion===version&&cloudAccess===access;
    const send=async(path,body)=>{
      const r=await access.request(path,body);
      if(!current())throw Error("stale");
      if(r.status===401||r.status===403){clearCloud();$("statusline").textContent=cc()[14];throw Error("auth");}
      return {ok:r.ok,data:await r.json()};
    };
    const refresh=async()=>{
      const r=await send("",null);
      if(!r.ok||!Array.isArray(r.data.works)||r.data.works.length>30||!r.data.works.every(cloudMeta))throw Error("list");
      if(current()){cloudItems=r.data.works;cloudRender();}
    };
    cloudBusy=true;cloudStatus(12);cloudButtons();
    try{
      if(action==="refresh"){await refresh();if(current())cloudStatus(null);}
      if(action==="save"){
        // Snapshot the visible text only; no photo attachment or local library upload.
        const r=await send("",{action:"save",text:result.text,prompt:result.prompt,mode:result.mode,kind:result.kind});
        if(!current())return;
        if(!r.ok){cloudStatus(r.data.error==="limit"?8:7);return;}
        if(!["saved","already_saved"].includes(r.data.state)||!cloudID(r.data.id))throw Error("save");
        const msg=r.data.state==="saved"?5:6;
        try{await refresh();if(current())cloudStatus(msg);}catch{if(current())cloudStatus(15);}
      }
      if(action==="open"){
        const r=await send("?id="+id,null),x=r.data.work;
        if(!r.ok||!validEntry(x)||x.id!==id)throw Error("open");
        if(!current())return;
        scope=accountScope;fallbackChosen=false;
        document.querySelector('[data-mode="'+x.mode+'"]')?.click();
        $("prompt").value=x.prompt;hasResult=true;$("output").textContent=x.text;
        setResult(x);render();$("statusline").textContent=cc()[11];cloudStatus(11);
        $("output").scrollIntoView?.({block:"nearest"});
      }
      if(action==="delete"){
        const r=await send("",{action:"delete",id});
        if(!r.ok||r.data.state!=="deleted")throw Error("delete");
        if(current()){cloudItems=cloudItems?.filter(x=>x.id!==id)??null;cloudRender();cloudStatus(10);}
      }
    }catch{if(current())cloudStatus(7);}
    finally{if(current()){cloudBusy=false;cloudButtons();}}
  }
  $("saveCloudWork").onclick=()=>cloudAction("save");
  $("cloudRefresh").onclick=()=>cloudAction("refresh");
  $("cloudWorks").addEventListener("toggle",()=>{if($("cloudWorks").open&&cloudReady()&&cloudItems===null&&!cloudBusy)cloudAction("refresh");});

  $("saveWork").onclick=save;
  $("exportWorks").onclick=exportLocal;
  $("workLibrarySwitch").onclick=()=>{
    if(scope===null){scope="guest";fallbackChosen=true;status("");render();return;}
    if(!accountScope)return;
    if(scope===accountScope&&result?.kind==="ai")clearOutput();
    scope=scope==="guest"?accountScope:"guest";
    fallbackChosen=scope==="guest";status("");render();
  };
  $("lang").addEventListener("change",()=>{status("");render();cloudRender();});
  window.addEventListener("storage",event=>{if(scope!==null&&(event.key===null||event.key===key()))render();});
  window.creatorLibrary={setScope,setResult,setCloudAccess};
  render();cloudRender();
})();
