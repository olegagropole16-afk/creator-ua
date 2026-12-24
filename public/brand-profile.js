// Voluntary local brand brief: never calls an API and never submits a prompt.
(()=>{
  const $=id=>document.getElementById(id);
  const copy={
    uk:["Мій бренд","Додай відкриті відомості про бізнес або блог. Профіль зберігається лише в цьому браузері, окремо для гостя та акаунта. Не вводь секретні дані. Дані потраплять у завдання лише після натискання кнопки.","Назва","Що пропонуєш","Для кого","Стиль спілкування","Додати до завдання","Зберегти профіль","Видалити профіль","Профіль збережено.","Додано до завдання. Перевір текст перед генерацією.","Введи хоча б одне поле.","Завдання перевищить 4000 символів. Скороти його.","Видалити збережений профіль із цього браузера?","Профіль видалено. Текст завдання не змінено.","Сховище браузера недоступне.","Дочекайся перевірки входу для збереження. Вставляти дані можна вже зараз.","Контекст бренду"],
    en:["My brand","Add public information about your business or blog. Saved in this browser only, separately for guests and accounts. Do not enter secrets. Details are added to your prompt only when you click the button.","Name","What you offer","Audience","Brand voice","Add to prompt","Save profile","Delete profile","Profile saved.","Added to your prompt. Review before generating.","Enter at least one field.","The prompt would exceed 4,000 characters. Shorten it first.","Delete the saved profile from this browser?","Profile deleted. Your prompt is unchanged.","Browser storage is unavailable.","Wait for sign-in verification to save. You can add details to the prompt now.","Brand context"],
    pl:["Moja marka","Dodaj publiczne informacje o firmie lub blogu. Zapis tylko w tej przeglądarce, osobno dla gościa i konta. Nie wpisuj tajnych danych. Dane trafią do polecenia dopiero po kliknięciu.","Nazwa","Oferta","Odbiorcy","Styl komunikacji","Dodaj do polecenia","Zapisz profil","Usuń profil","Profil zapisany.","Dodano do polecenia. Sprawdź przed generowaniem.","Uzupełnij przynajmniej jedno pole.","Polecenie przekroczy 4000 znaków. Skróć je.","Usunąć zapisany profil z przeglądarki?","Profil usunięty. Polecenie bez zmian.","Pamięć przeglądarki jest niedostępna.","Poczekaj na weryfikację logowania, aby zapisać profil. Możesz już dodać dane do polecenia.","Kontekst marki"],
    es:["Mi marca","Añade datos públicos sobre tu negocio o blog. Se guardan solo en este navegador, separados para invitados y cuentas. No introduzcas secretos. Los datos se añaden a la solicitud al pulsar el botón.","Nombre","Qué ofreces","Público","Estilo de comunicación","Añadir a la solicitud","Guardar perfil","Eliminar perfil","Perfil guardado.","Añadido a la solicitud. Revísala antes de generar.","Rellena al menos un campo.","La solicitud superaría los 4000 caracteres. Acórtala.","¿Eliminar el perfil guardado del navegador?","Perfil eliminado. La solicitud no cambia.","El almacenamiento del navegador no está disponible.","Espera la verificación de acceso para guardar. Ya puedes añadir datos a la solicitud.","Contexto de marca"],
    de:["Meine Marke","Ergänze öffentliche Angaben zu deinem Unternehmen oder Blog. Nur in diesem Browser gespeichert, getrennt nach Gast und Konto. Keine Geheimnisse eingeben. Angaben erst per Klick in die Anfrage übernehmen.","Name","Angebot","Zielgruppe","Kommunikationsstil","Zur Anfrage hinzufügen","Profil speichern","Profil löschen","Profil gespeichert.","Zur Anfrage hinzugefügt. Vor dem Generieren prüfen.","Fülle mindestens ein Feld aus.","Die Anfrage würde 4000 Zeichen überschreiten. Kürze sie.","Gespeichertes Profil aus diesem Browser löschen?","Profil gelöscht. Deine Anfrage bleibt unverändert.","Browserspeicher nicht verfügbar.","Zum Speichern auf die Anmeldeprüfung warten. Angaben können schon übernommen werden.","Markenkontext"],
    fr:["Ma marque","Ajoutez des informations publiques sur votre activité ou blog. Stockées uniquement dans ce navigateur, séparément pour les visiteurs et comptes. Ne saisissez aucun secret. Les données sont ajoutées à la demande sur votre clic.","Nom","Votre offre","Public","Ton de communication","Ajouter à la demande","Enregistrer le profil","Supprimer le profil","Profil enregistré.","Ajouté à la demande. Vérifiez avant de générer.","Remplissez au moins un champ.","La demande dépasserait 4000 caractères. Raccourcissez-la.","Supprimer le profil enregistré de ce navigateur ?","Profil supprimé. Votre demande reste inchangée.","Le stockage du navigateur est indisponible.","Attendez la vérification de la connexion pour enregistrer. Vous pouvez déjà ajouter les données à la demande.","Contexte de marque"]
  };
  const fields=["brandName","brandOffer","brandAudience","brandVoice"],limits=[100,240,200,160];
  const labelIds=["brandTitle","brandNotice","brandNameLabel","brandOfferLabel","brandAudienceLabel","brandVoiceLabel","brandInsert","brandSave","brandClear"];
  const w=()=>copy[document.documentElement.lang]||copy.en;
  let scope=null, statusCode=16;
  const key=()=> "creator:brand:v1:"+scope;
  const status=i=>{statusCode=i;$("brandStatus").textContent=i===null?"":w()[i];};
  const values=()=>fields.map((id,i)=>$(id).value.trim().slice(0,limits[i]));
  const fill=items=>fields.forEach((id,i)=>{$(id).value=typeof items?.[i]==="string"?items[i].slice(0,limits[i]):"";});
  function render(){
    labelIds.forEach((id,i)=>$(id).textContent=w()[i]);
    $("brandSave").disabled=$("brandClear").disabled=scope===null;
    status(statusCode);
  }
  function load(){
    fill([]);
    if(scope===null){status(16);return;}
    status(null);
    try{const stored=JSON.parse(localStorage.getItem(key())||"null");if(Array.isArray(stored)&&stored.length===4)fill(stored);}
    catch{status(15);}
  }
  function setScope(next){
    // Only the guest or the verified server user ID can reach persistent storage.
    const resolved=next==="guest"?"guest":typeof next==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(next)?"account:"+next:null;
    if(resolved===scope)return;
    scope=resolved;
    load();render();
  }
  $("brandSave").onclick=()=>{
    if(scope===null){status(16);return;}
    const data=values();
    if(!data.some(Boolean)){status(11);return;}
    try{localStorage.setItem(key(),JSON.stringify(data));status(9);}catch{status(15);}
  };
  $("brandClear").onclick=()=>{
    if(scope===null||!window.confirm(w()[13]))return;
    try{localStorage.removeItem(key());fill([]);status(14);}catch{status(15);}
  };
  $("brandInsert").onclick=()=>{
    const data=values();
    if(!data.some(Boolean)){status(11);return;}
    const context=w()[17]+":\n"+data.map((v,i)=>v?w()[i+2]+": "+v:"").filter(Boolean).join("\n");
    const prompt=$("prompt"), original=prompt.value;
    const next=original.trim()?original.trimEnd()+"\n\n"+context:context;
    if(next.length>4000){status(12);return;}
    if(original===context||original.endsWith("\n\n"+context)){status(10);return;}
    prompt.value=next;prompt.focus();status(10);
  };
  $("lang").addEventListener("change",render);
  window.addEventListener("storage",e=>{if(scope!==null&&(e.key===key()||e.key===null))load();});
  window.creatorBrand={setScope};
  render();
  $("brandProfile").hidden=false;
})();
