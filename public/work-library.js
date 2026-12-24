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
  function updateSave(){ $("saveWork").disabled=!canSave(); }
  function render(){
    const w=l();$("saveWork").textContent=w[1];$("workLibraryHint").textContent=w[2];
    $("workLibraryList").replaceChildren();
    available=false;items=[];
    $("workLibrarySwitch").hidden=scope!==null&&!accountScope;
    $("workLibrarySwitch").textContent=scope==="guest"?sc()[3]:sc()[2];
    updateSave();
    if(scope===null){$("workLibraryTitle").textContent=w[0];status(sc()[4]);return;}
    try{items=read();available=true;}catch{status(sc()[7]);}
    $("workLibraryTitle").textContent=w[0]+" · "+items.length+"/"+limit;
    $("workLibraryHint").textContent=(scope==="guest"?sc()[0]:sc()[1])+". "+w[2];
    if(!available)return;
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
    if(result?.kind==="ai"&&accountScope&&scope!==accountScope){scope=accountScope;fallbackChosen=false;status("");render();}
    updateSave();
  }
  function clearOutput(){
    result=null;hasResult=false;$("prompt").value="";$("output").textContent=localeText[currentLang()].output;$("statusline").textContent="";
  }
  function setScope(next){
    if(next!==null&&(typeof next!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(next)))next=null;
    if(next===null){accountScope=null;fallbackChosen=false;if(scope!==null||result?.kind==="ai")clearOutput();scope=null;$("workLibrary").open=false;status("");render();return;}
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
  function remove(id){
    if(!window.confirm(l()[10]))return;
    try{
      const all=read(),remaining=all.filter(x=>x.id!==id);
      if(remaining.length===all.length){render();return;}
      localStorage.setItem(key(),JSON.stringify(remaining));render();status(l()[11]);
    }catch{status(l()[9]);}
  }
  $("saveWork").onclick=save;
  $("workLibrarySwitch").onclick=()=>{
    if(scope===null){scope="guest";fallbackChosen=true;status("");render();return;}
    if(!accountScope)return;
    if(scope===accountScope&&result?.kind==="ai")clearOutput();
    scope=scope==="guest"?accountScope:"guest";
    fallbackChosen=scope==="guest";status("");render();
  };
  $("lang").addEventListener("change",()=>{status("");render();});
  window.addEventListener("storage",event=>{if(scope!==null&&(event.key===null||event.key===key()))render();});
  window.creatorLibrary={setScope,setResult};
  render();
})();
