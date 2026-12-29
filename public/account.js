"use strict";
const languages={"uk":{"back":"На головну","heading":"Особистий кабінет","intro":"Вхід до КРЕАТОР UA через електронну пошту.","login":"Увійти","signup":"Реєстрація","email":"Електронна пошта","password":"Пароль","forgot":"Забули пароль?","newPassword":"Новий пароль (мінімум 8 символів)","save":"Зберегти пароль","credits":"Кредити","pending":"Кредитна система ще налаштовується. Покупки недоступні.","studio":"Перейти до студії","logout":"Вийти","loading":"Зачекайте…","invalid":"Не вдалося увійти. Перевірте пошту, пароль та підтвердження адреси.","checkEmail":"Перевірте електронну пошту для підтвердження реєстрації.","resetSent":"Якщо акаунт існує, на пошту надійде посилання для відновлення.","updated":"Пароль оновлено.","signedIn":"Ви увійшли.","signedOut":"Ви вийшли.","error":"Не вдалося виконати дію. Спробуйте пізніше.","reset":"Відновлення пароля","send":"Надіслати посилання","recoveryHeading":"Новий пароль","unavailable":"Сервіс авторизації тимчасово недоступний.","weak":"Оберіть пароль від 8 символів.","confirm":"Підтвердьте електронну пошту.","rate":"Забагато спроб. Спробуйте пізніше.","profileHeading":"Ваш акаунт"},"en":{"back":"Home","heading":"Your account","intro":"Sign in to KREATOR UA with your email.","login":"Sign in","signup":"Create account","email":"Email","password":"Password","forgot":"Forgot password?","newPassword":"New password (at least 8 characters)","save":"Save password","credits":"Credits","pending":"Credits are being set up. Purchases are unavailable.","studio":"Open studio","logout":"Sign out","loading":"Please wait…","invalid":"Unable to sign in. Check your email, password and email confirmation.","checkEmail":"Check your email to confirm your registration.","resetSent":"If an account exists, you will receive a password reset email.","updated":"Password updated.","signedIn":"Signed in.","signedOut":"Signed out.","error":"Unable to complete the action. Try again later.","reset":"Reset password","send":"Send link","recoveryHeading":"New password","unavailable":"The sign-in service is temporarily unavailable.","weak":"Choose a password of at least 8 characters.","confirm":"Confirm your email address.","rate":"Too many attempts. Try again later.","profileHeading":"Your profile"},"pl":{"back":"Strona główna","heading":"Twoje konto","intro":"Zaloguj się do KREATOR UA przez e-mail.","login":"Zaloguj się","signup":"Utwórz konto","email":"E-mail","password":"Hasło","forgot":"Nie pamiętasz hasła?","newPassword":"Nowe hasło (min. 8 znaków)","save":"Zapisz hasło","credits":"Kredyty","pending":"System kredytów jest w konfiguracji. Zakupy niedostępne.","studio":"Otwórz studio","logout":"Wyloguj się","loading":"Proszę czekać…","invalid":"Nie można się zalogować. Sprawdź e-mail, hasło i potwierdzenie adresu.","checkEmail":"Sprawdź pocztę, aby potwierdzić rejestrację.","resetSent":"Jeśli konto istnieje, otrzymasz link do resetowania hasła.","updated":"Hasło zmienione.","signedIn":"Zalogowano.","signedOut":"Wylogowano.","error":"Nie udało się. Spróbuj ponownie później.","reset":"Reset hasła","send":"Wyślij link","recoveryHeading":"Nowe hasło","unavailable":"Usługa logowania jest chwilowo niedostępna.","weak":"Wybierz hasło o długości minimum 8 znaków.","confirm":"Potwierdź adres e-mail.","rate":"Za dużo prób. Spróbuj później.","profileHeading":"Twój profil"},"es":{"back":"Inicio","heading":"Tu cuenta","intro":"Accede a KREATOR UA con tu correo.","login":"Iniciar sesión","signup":"Crear cuenta","email":"Correo electrónico","password":"Contraseña","forgot":"¿Olvidaste la contraseña?","newPassword":"Nueva contraseña (mínimo 8 caracteres)","save":"Guardar contraseña","credits":"Créditos","pending":"Estamos configurando los créditos. Compras no disponibles.","studio":"Abrir estudio","logout":"Cerrar sesión","loading":"Espera…","invalid":"No se pudo iniciar sesión. Comprueba tu correo, contraseña y confirmación.","checkEmail":"Revisa tu correo para confirmar el registro.","resetSent":"Si existe la cuenta, recibirás un enlace para restablecer la contraseña.","updated":"Contraseña actualizada.","signedIn":"Sesión iniciada.","signedOut":"Sesión cerrada.","error":"No se pudo completar. Inténtalo más tarde.","reset":"Restablecer contraseña","send":"Enviar enlace","recoveryHeading":"Nueva contraseña","unavailable":"El servicio de acceso no está disponible temporalmente.","weak":"Elige una contraseña de al menos 8 caracteres.","confirm":"Confirma tu correo.","rate":"Demasiados intentos. Inténtalo más tarde.","profileHeading":"Tu perfil"},"de":{"back":"Startseite","heading":"Dein Konto","intro":"Melde dich bei KREATOR UA per E-Mail an.","login":"Anmelden","signup":"Konto erstellen","email":"E-Mail","password":"Passwort","forgot":"Passwort vergessen?","newPassword":"Neues Passwort (mind. 8 Zeichen)","save":"Passwort speichern","credits":"Credits","pending":"Das Creditsystem wird eingerichtet. Käufe sind noch nicht möglich.","studio":"Studio öffnen","logout":"Abmelden","loading":"Bitte warten…","invalid":"Anmeldung fehlgeschlagen. Prüfe E-Mail, Passwort und Bestätigung.","checkEmail":"Prüfe dein Postfach, um die Registrierung zu bestätigen.","resetSent":"Wenn ein Konto besteht, erhältst du einen Link zum Zurücksetzen.","updated":"Passwort aktualisiert.","signedIn":"Angemeldet.","signedOut":"Abgemeldet.","error":"Aktion fehlgeschlagen. Versuche es später erneut.","reset":"Passwort zurücksetzen","send":"Link senden","recoveryHeading":"Neues Passwort","unavailable":"Der Anmeldedienst ist vorübergehend nicht verfügbar.","weak":"Wähle ein Passwort mit mindestens 8 Zeichen.","confirm":"Bestätige deine E-Mail-Adresse.","rate":"Zu viele Versuche. Versuche es später erneut.","profileHeading":"Dein Profil"},"fr":{"back":"Accueil","heading":"Ton compte","intro":"Connecte-toi à KREATOR UA par e-mail.","login":"Se connecter","signup":"Créer un compte","email":"Adresse e-mail","password":"Mot de passe","forgot":"Mot de passe oublié ?","newPassword":"Nouveau mot de passe (8 caractères minimum)","save":"Enregistrer le mot de passe","credits":"Crédits","pending":"Le système de crédits est en cours de configuration. Achats indisponibles.","studio":"Ouvrir le studio","logout":"Se déconnecter","loading":"Patiente…","invalid":"Connexion impossible. Vérifie ton e-mail, mot de passe et confirmation.","checkEmail":"Vérifie tes e-mails pour confirmer ton inscription.","resetSent":"Si un compte existe, tu recevras un lien de réinitialisation.","updated":"Mot de passe mis à jour.","signedIn":"Connecté.","signedOut":"Déconnecté.","error":"Impossible de terminer. Réessaie plus tard.","reset":"Réinitialiser le mot de passe","send":"Envoyer le lien","recoveryHeading":"Nouveau mot de passe","unavailable":"Le service de connexion est temporairement indisponible.","weak":"Choisis un mot de passe d'au moins 8 caractères.","confirm":"Confirme ton adresse e-mail.","rate":"Trop de tentatives. Réessaie plus tard.","profileHeading":"Ton profil"}};
let lang=(navigator.language||"uk").split("-")[0];
try { lang=localStorage.getItem("creator-ua-language")||lang; } catch {}
if(!Object.hasOwn(languages,lang))lang="uk";
const t=languages[lang], $=id=>document.getElementById(id);
document.documentElement.lang=lang;
$("shopLink").textContent={uk:"Магазин кредитів · Демо",en:"Credit store · Demo",de:"Credit-Shop · Demo",pl:"Sklep z kredytami · Demo",es:"Tienda de créditos · Demo",fr:"Boutique de crédits · Démo"}[lang];
document.querySelectorAll("[data-i]").forEach(el=>el.textContent=t[el.dataset.i]);
if($("ownerToolsTitle"))$("ownerToolsTitle").textContent=({uk:"Технічні інструменти власника",en:"Owner tools",pl:"Narzędzia właściciela",es:"Herramientas del propietario",de:"Inhaberwerkzeuge",fr:"Outils du propriétaire"})[lang];
document.title="КРЕАТОР UA — "+t.heading;
const showStatus=(key="",error=false)=>{$("status").textContent=t[key]||"";$("status").classList.toggle("error",error);};
let mode="login", client, busy=false, recovering=false, revision=0;
const redirectTo=location.origin+"/account";
const soundLink=location.hash==="#audioCheck"||new URLSearchParams(location.search).get("sound")==="1";
$("soundLogin").hidden=!soundLink;
const initialHash=new URLSearchParams(location.hash.slice(1));
const callbackError=initialHash.has("error")||initialHash.has("error_description");
const [historyTitle,emptyHistory,historyError,...entryNames]={
  uk:["Історія кредитів","Операцій поки немає.","Не вдалося завантажити історію. Закрий і відкрий її ще раз.","Нарахування","Покупка","Резерв","Списання","Повернення","Коригування","Термін дії минув"],
  en:["Credit history","No transactions yet.","Close and reopen to retry.","Grant","Purchase","Hold","Charge","Refund","Adjustment","Expired"],
  pl:["Historia kredytów","Brak operacji.","Zamknij i otwórz ponownie, aby spróbować jeszcze raz.","Przyznanie","Zakup","Rezerwacja","Obciążenie","Zwrot","Korekta","Wygasłe"],
  de:["Guthabenverlauf","Noch keine Buchungen.","Zum erneuten Laden schließen und öffnen.","Gutschrift","Kauf","Reservierung","Abbuchung","Erstattung","Korrektur","Abgelaufen"],
  es:["Historial de créditos","Sin movimientos.","Cierra y vuelve a abrir para reintentar.","Bonificación","Compra","Reserva","Cargo","Devolución","Ajuste","Caducidad"],
  fr:["Historique des crédits","Aucune opération.","Fermez et rouvrez pour réessayer.","Attribution","Achat","Réservation","Débit","Remboursement","Correction","Expiration"]
}[lang];
const entryTypes=["grant","purchase","reservation","capture","refund","adjustment","expiry"];
const historyPanel=$("creditHistory"),creditRows=$("creditRows");
$("creditTitle").textContent=historyTitle;
let historyRequest=0;
// Owner-only rehearsal. Never write to the actual account or call a provider.
const trialCopy={
 uk:["Тест кредитів","Демо на цьому пристрої. Без AI та оплати. Після оновлення сторінки тест почнеться заново.","Тестовий баланс","Тема допису","Мій перший бізнес","Створити демотекст (−1)","Перевірити повернення","Почати заново","Тестова помилка. Кредит повернуто.","Кредити закінчились. Почни заново.","З чого почалася твоя історія? Розкажи про перший крок у коментарях."],
 en:["Credit test","Local demo. No AI or payments. Reloading resets it.","Test balance","Post topic","My first business","Create demo text (−1)","Test refund","Restart","Test error. Credit refunded.","Out of credits. Restart.","How did your story begin? Share your first step in the comments."],
 pl:["Test kredytów","Lokalne demo bez AI i płatności. Odświeżenie resetuje test.","Saldo testowe","Temat wpisu","Moja pierwsza firma","Utwórz tekst demo (−1)","Sprawdź zwrot","Zacznij od nowa","Błąd testowy. Kredyt zwrócono.","Brak kredytów. Zacznij od nowa.","Jak zaczęła się Twoja historia? Opisz pierwszy krok w komentarzu."],
 de:["Credits testen","Lokale Demo ohne KI oder Zahlung. Neuladen setzt sie zurück.","Testguthaben","Thema","Mein erstes Unternehmen","Demotext erstellen (−1)","Erstattung testen","Neu starten","Testfehler. Guthaben erstattet.","Keine Credits mehr. Bitte neu starten.","Wie begann deine Geschichte? Beschreibe deinen ersten Schritt in den Kommentaren."],
 es:["Probar créditos","Demo local sin IA ni pagos. Se reinicia al recargar.","Saldo de prueba","Tema","Mi primer negocio","Crear texto de prueba (−1)","Probar devolución","Reiniciar","Error de prueba. Crédito devuelto.","Sin créditos. Reinicia la prueba.","¿Cómo empezó tu historia? Comparte tu primer paso en los comentarios."],
 fr:["Tester les crédits","Démo locale sans IA ni paiement. Recharger réinitialise le test.","Solde test","Sujet","Ma première entreprise","Créer un texte démo (−1)","Tester le remboursement","Recommencer","Erreur simulée. Crédit remboursé.","Crédits épuisés. Recommencez.","Comment votre histoire a-t-elle commencé ? Racontez votre premier pas en commentaire."]
}[lang];
let trialBalance=0, trialSequence=0, trialEntries=[];
function drawTrial(){
  $("trialTotal").textContent=trialCopy[2]+" · "+trialBalance;
  $("trialLog").textContent=trialEntries.join("\n");
}
function resetTrial(){
  trialSequence++;
  $("trialCreate").disabled=$("trialError").disabled=busy;
  trialBalance=10;
  trialEntries=["+10 · "+entryNames[0]];
  $("trialTopic").value="";
  $("trialOutput").textContent="";
  drawTrial();
}
function runTrial(fail){
  if($("trialCredits").hidden||busy||$("trialCreate").disabled)return;
  if(trialBalance<1){$("trialOutput").textContent=trialCopy[9];return;}
  const topic=$("trialTopic").value.trim()||trialCopy[4];
  trialBalance--;
  trialEntries.unshift("−1 · "+entryNames[2]);
  drawTrial();
  const seq=++trialSequence;
  $("trialOutput").textContent=t.loading;
  $("trialCreate").disabled=$("trialError").disabled=true;
  setTimeout(()=>{
    if(seq!==trialSequence)return;
    if(fail){
      trialBalance++;
      trialEntries.unshift("+1 · "+entryNames[4]);
    }else trialEntries[0]="−1 · "+entryNames[3];
    trialEntries.length=Math.min(trialEntries.length,20);
    $("trialOutput").textContent=fail?trialCopy[8]:topic+" — "+trialCopy[10];
    drawTrial();
    $("trialCreate").disabled=$("trialError").disabled=busy;
  },450);
}
["trialTitle","trialHint",null,"trialLabel",null,"trialCreate","trialError","trialReset"].forEach((id,i)=>{
  if(id)$(id).textContent=trialCopy[i];
});
$("trialTopic").placeholder=trialCopy[4];
$("trialCreate").onclick=()=>runTrial(false);
$("trialError").onclick=()=>runTrial(true);
$("trialReset").onclick=resetTrial;
const pilotMessages={
  granted:"Тестовий кредит нараховано.",already_granted:"Кредит уже нараховувався.",
  grant_required:"Спершу отримай тестовий кредит.",insufficient:"Недостатньо кредитів.",
  duplicate:"Цей запит уже прийнято. Перевір історію кредитів.",
  invalid:"Перевір тему й підтвердження витрат.",
  refunded:"Генерація не завершилась. Кредит сайту повернуто.",
  pending:"Результат невідомий. Перевір історію кредитів. Не повторюй запит."
};
let imageStates={},imageSequence=0,imagePhoto="",imagePending=false,imageBusy=false;
let mediaState="",mediaBusy=false;
let videoState="",videoBusy=false,videoUrl="",videoWaitUntil=0;
const videoMessages={translation_failed:"Не вдалося підготувати англійський опис. Запит у Runway не надсилали. Повторну спробу заблоковано.",disabled:"Відеомодуль підготовлено. Платний тест ще не увімкнено.",ready:"Готово до одного платного тесту.",unavailable:"Немає доступу до сховища, OpenAI або Runway.",storage_required:"Спочатку має успішно завершитися тест сховища.",processing:"Runway прийняв завдання. Перевір стан через хвилину.",unknown_start:"Невідомий результат запуску. Не повторюй запит — потрібна ручна перевірка Runway.",wait:"Зачекай хвилину перед наступною перевіркою. Через 2 години потрібна ручна звірка.",storage_pending:"Runway підготував результат, але збереження ще не підтверджено. Перевір стан пізніше.",succeeded:"Відео збережено. Відкрий та завантаж MP4.",failed:"Runway не завершив генерацію. Повторна платна спроба заблокована.",cancelled:"Завдання скасовано.",invalid:"Перевір опис та згоду."};
function renderVideo(){
  const checking=["processing","storage_pending","wait"].includes(videoState);
  const locked=busy||videoBusy||$("videoPilot").hidden;
  $("videoStart").disabled=locked||videoState!=="ready"||!$("videoConsent").checked;
  $("videoConsent").disabled=$("videoPrompt").disabled=locked||videoState!=="ready";
  $("videoCheck").hidden=!checking;$("videoCheck").disabled=locked||!checking||Date.now()<videoWaitUntil;
  $("videoLoad").hidden=videoState!=="succeeded";$("videoLoad").disabled=locked||videoState!=="succeeded"||!!videoUrl;
  $("videoStatus").textContent=videoBusy&&videoState==="unknown_start"?"Готуємо англійський опис і запускаємо відео…":videoMessages[videoState]||"";
}
function clearVideo(){
  if(videoUrl)URL.revokeObjectURL(videoUrl);
  videoUrl="";videoState="";videoBusy=false;videoWaitUntil=0;
  $("videoPilot").hidden=true;$("videoPilot").open=false;$("videoConsent").checked=false;$("videoPrompt").value="";
  $("videoResult").pause?.();$("videoResult").removeAttribute?.("src");$("videoDownload").removeAttribute?.("href");
  $("videoResult").hidden=$("videoDownload").hidden=true;renderVideo();
}
$("videoConsent").onchange=renderVideo;
async function sendVideo(action){
  if(busy||videoBusy||$("videoPilot").hidden)return;
  const prompt=$("videoPrompt").value.trim();
  if(action==="start"&&(videoState!=="ready"||!$("videoConsent").checked||prompt.length<3||prompt.length>1000))return;
  if(action==="check"&&(!["processing","storage_pending","wait"].includes(videoState)||Date.now()<videoWaitUntil))return;
  const own=revision;
  videoBusy=true;if(action==="start"){$("videoConsent").checked=false;videoState="unknown_start";}
  renderVideo();
  try{
    const {data}=await client.auth.getSession();if(own!==revision||!data.session)return;
    const response=await fetch("/api/v1/owner-video-test",{method:"POST",headers:{Authorization:"Bearer "+data.session.access_token,"Content-Type":"application/json"},body:JSON.stringify(action==="start"?{action,prompt,confirmApiCost:true,confirmTranslation:true}:{action}),cache:"no-store"});
    const result=await response.json();if(own!==revision)return;
    if(Object.hasOwn(videoMessages,result.state))videoState=result.state;
    if(["processing","storage_pending","wait"].includes(videoState)){
      videoWaitUntil=Date.now()+60000;
      setTimeout(()=>{if(own===revision)renderVideo();},60100);
    }
  }catch{/* keep unknown/processing state locked from new requests */}
  finally{if(own===revision){videoBusy=false;renderVideo();}}
}
$("videoForm").onsubmit=event=>{event.preventDefault();return sendVideo("start");};
$("videoCheck").onclick=()=>sendVideo("check");
$("videoLoad").onclick=async()=>{
  if(busy||videoBusy||videoUrl||videoState!=="succeeded"||$("videoPilot").hidden)return;
  const own=revision;videoBusy=true;renderVideo();
  try{
    const {data}=await client.auth.getSession();if(own!==revision||!data.session)return;
    const response=await fetch("/api/v1/owner-video-file",{headers:{Authorization:"Bearer "+data.session.access_token},cache:"no-store"});
    if(!response.ok||response.headers.get("content-type")!=="video/mp4"||Number(response.headers.get("content-length"))>20*1024*1024)throw Error();
    const blob=await response.blob();if(own!==revision)return;
    if(blob.size>20*1024*1024||blob.size<12)throw Error();
    videoUrl=URL.createObjectURL(blob);$("videoResult").src=$("videoDownload").href=videoUrl;
    $("videoResult").hidden=$("videoDownload").hidden=false;
  }catch{if(own===revision)$("videoStatus").textContent="Не вдалося відкрити файл. Спробуй знову.";}
  finally{if(own===revision){videoBusy=false;renderVideo();if(!videoUrl)$("videoStatus").textContent="Не вдалося відкрити файл. Спробуй знову.";}}
};
const mediaMessages={inactive:"Сховище підключено. Запису про запуск немає. Тест вимкнено.",ready:"Запису про запуск немає. Сховище підключено.",sending:"Надсилаємо запит…",checking:"Перевіряємо статус…",unknown:"Сервер не підтвердив результат. Онови статус без повторного запуску.",auth:"Сесія завершилась. Увійди знову.",invalid:"Сервер відхилив запит. Тест не запущено.",processing:"Запис про тест є. Результат ще не підтверджено. Онови статус.",succeeded:"Успішно: файл записано, прочитано й видалено.",failed:"Тест не пройшов. Контрольний файл видалено. Потрібна перевірка.",cleanup_required:"Не вдалося підтвердити видалення контрольного файлу. Потрібна перевірка у Cloudflare.",unavailable:"Сховище недоступне.",disabled:"Тест вимкнено."};
function mediaStatusOf(profile){
  if(Object.hasOwn(mediaMessages,profile.mediaProbe))return profile.mediaProbe;
  const state=profile.mediaReadOnly;
  return state!=="ready"&&Object.hasOwn(mediaMessages,state)?state:null;
}
function renderMedia(){
  $("mediaActions").hidden=mediaState!=="ready";
  $("mediaRefresh").disabled=busy||mediaBusy||$("mediaPilot").hidden;
  $("mediaSend").disabled=busy||mediaBusy||mediaState!=="ready"||!$("mediaConsent").checked||$("mediaPilot").hidden;
  $("mediaConsent").disabled=mediaState!=="ready"||mediaBusy;
  $("mediaStatus").textContent=mediaMessages[mediaState]||"";
}
let audioUrl=null,audioBusy=false;
function clearAudio(){
  $("soundHelp").hidden=true;
  if(audioUrl){
    const player=$("audioPlayer");
    player.pause();player.removeAttribute("src");player.load();URL.revokeObjectURL(audioUrl);
  }
  audioBusy=false;audioUrl=null;
  $("audioPlayer").hidden=$("audioActions").hidden=$("audioCheck").hidden=true;
  $("audioStatus").textContent="";
}
function displayAudio(state){
  if(audioUrl||audioBusy)return;
  const messages={ready:"",processing:"Перевірка триває. Онови статус без повторного запуску.",
    succeeded:"Сервер перевірив WAV і видалив тимчасовий файл.",
    failed:"Перевірка не вдалася. Тимчасового файлу в сховищі немає.",
    cleanup_required:"Видалення WAV не підтверджено. Перевір R2.",
    unknown:"Результат невідомий. Онови статус без повторного запуску."};
  $("audioCheck").hidden=!Object.hasOwn(messages,state);
  $("audioActions").hidden=state!=="ready";
  $("audioStatus").textContent=messages[state]||"";
}
$("audioStart").onclick=async()=>{
  if(audioBusy||$("audioCheck").hidden||$("audioActions").hidden||busy)return;
  const own=revision;
  audioBusy=true;$("audioActions").hidden=true;
  $("audioStatus").textContent="Перевіряємо WAV у сховищі…";
  try{
    const {data}=await client.auth.getSession();
    if(own!==revision||!data.session)throw Error();
    const res=await fetch("/api/v1/owner-audio-check",{method:"POST",cache:"no-store",redirect:"error",
      headers:{Authorization:"Bearer "+data.session.access_token,"Idempotency-Key":"private-audio-check-v1"}});
    if(res.status!==200){
      const result=await res.json();
      if(own!==revision)return;
      audioBusy=false;
      displayAudio(["processing","failed","cleanup_required","succeeded"].includes(result.state)?result.state:"unknown");
      return;
    }
    const blob=await res.blob();
    if(own!==revision||blob.type!=="audio/wav"||blob.size!==32044)throw Error();
    const player=$("audioPlayer");
    audioUrl=URL.createObjectURL(blob);
    player.onerror=()=>{if(own===revision&&audioUrl)$("audioStatus").textContent="Файл перевірено, але браузер не зміг його відтворити.";};
    player.src=audioUrl;player.hidden=false;
    $("audioStatus").textContent="WAV перевірено й видалено з R2. Натисни ▶, щоб почути сигнал.";
  }catch{if(own===revision){audioBusy=false;displayAudio("unknown");}}
  finally{if(own===revision)audioBusy=false;}
};
function clearMedia(){
  clearAudio();
  mediaState="";mediaBusy=false;
  $("mediaPilot").hidden=true;$("mediaPilot").open=false;$("mediaConsent").checked=false;
  renderMedia();
}
$("mediaConsent").onchange=renderMedia;
$("mediaRefresh").onclick=()=>checkStorage(false);
$("mediaForm").onsubmit=event=>{
  event.preventDefault();
  if(mediaState!=="ready"||!$("mediaConsent").checked)return;
  return checkStorage(true);
};
async function checkStorage(start){
  if(busy||mediaBusy||$("mediaPilot").hidden)return;
  const own=revision;
  mediaBusy=true;mediaState=start?"sending":"checking";$("mediaConsent").checked=false;renderMedia();
  try{
    const {data}=await client.auth.getSession();
    if(own!==revision)return;
    if(!data.session){mediaState="auth";return;}
    const headers={Authorization:"Bearer "+data.session.access_token};
    if(start)headers["Idempotency-Key"]="owner-media-test-v1";
    const response=await fetch(start?"/api/v1/owner-media-test":"/api/v1/me",
      {method:start?"POST":"GET",headers,cache:"no-store",redirect:"error"});
    if(own!==revision)return;
    if(response.status===401){mediaState="auth";return;}
    const result=await response.json();
    if(own!==revision)return;
    mediaState="unknown";
    if(!start){
      if(response.ok&&result.user?.id===$("accountId").textContent){
        displayAudio(result.audioCheck);
        const state=mediaStatusOf(result)??"disabled";
        mediaState=state;
      }
      return;
    }
    const allowed={200:["succeeded"],202:["processing"],400:["invalid"],403:["disabled"],
      409:["processing","succeeded","failed","cleanup_required"],502:["failed","cleanup_required"],503:["unavailable"]};
    if(allowed[response.status]?.includes(result.state))mediaState=result.state;
  }catch{if(own===revision)mediaState="unknown";}
  finally{if(own===revision){mediaBusy=false;renderMedia();}}
}
function clearImage(){
  imageSequence++;imagePhoto="";imageStates={};imagePending=imageBusy=false;
  $("imagePilot").hidden=true;$("imagePilot").open=false;
  $("imagePrompt").value=$("imageFile").value="";
  $("imageConsent").checked=false;
  $("imageFile").disabled=$("imageAction").disabled=false;
  $("imageResult").hidden=$("imageSource").hidden=$("imageSave").hidden=true;
  $("imageSource").removeAttribute?.("src");$("imageResult").removeAttribute?.("src");
  $("imageSave").removeAttribute?.("href");$("imageStatus").textContent="";
  $("imageSend").disabled=true;
}
function renderImage(){
  const action=$("imageAction").value||"generate",state=imageStates[action];
  $("imageFileLabel").hidden=action!=="edit";
  $("imageSource").hidden=action!=="edit"||!imagePhoto;
  $("imagePilotNote").textContent=state==="ready"?"Один запит. 1024 × 1024, JPEG. Кредити сайту не списуються. Плата за API можлива.":
    state==="disabled"?"Форма готова. Запити до OpenAI вимкнено. Можна обрати фото й написати опис.":
    state==="processing"?"Запит прийнято. Не повторюй його.":state?"Тест для цього режиму вже використано.":"Підготовка тесту.";
  $("imageSend").disabled=busy||imageBusy||imagePending||state!=="ready"||!$("imageConsent").checked||(action==="edit"&&!imagePhoto);
  $("imageSend").textContent=action==="edit"?"Редагувати з AI":"Створити з AI";
}
function clearCredits(){
  if($("ownerTools")){$("ownerTools").hidden=true;$("ownerTools").open=false;}
  window.creatorTracks?.reset();
  clearImage();
  clearMedia();
  clearVideo();
  $("creditPilot").hidden=true;
  $("creditPilot").open=false;
  $("creditResult").textContent=$("creditPrompt").value="";
  $("creditConsent").checked=false;
  $("trialCredits").hidden=true;
  $("trialCredits").open=false;
  resetTrial();
  historyRequest++;
  historyPanel.hidden=true;
  historyPanel.open=false;
  creditRows.textContent="";
  $("balance").textContent="—";
}
historyPanel.ontoggle=async()=>{
  const request=++historyRequest,sessionRevision=revision;
  creditRows.textContent="";
  if(historyPanel.hidden||!historyPanel.open)return;
  const current=()=>request===historyRequest&&sessionRevision===revision&&historyPanel.open&&!historyPanel.hidden;
  creditRows.textContent=t.loading;
  try{
    const {data}=await client.auth.getSession();
    if(!current())return;
    const response=await fetch("/api/v1/credits",{cache:"no-store",headers:{Authorization:"Bearer "+data.session.access_token}});
    if(!response.ok)throw Error();
    const {entries,userId,balance}=await response.json();
    if(!current())return;
    if(!userId||userId!==$("accountId").textContent||!Number.isSafeInteger(balance)||balance<0||!Array.isArray(entries))throw Error();
    const list=document.createDocumentFragment();
    for(const entry of entries){
      const label=entryNames[entryTypes.indexOf(entry.display_type||entry.entry_type)];
      if(!label||!Number.isSafeInteger(entry.amount))throw Error();
      const row=document.createElement("div"),amount=document.createElement("strong"),date=document.createElement("small");
      row.textContent=label;
      amount.textContent=(entry.amount>0?"+":"")+entry.amount;
      if(entry.amount>0)amount.className="positive";
      const value=entry.created_at;
      const time=new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value)?value.replace(" ","T")+"Z":value);
      date.textContent=Number.isFinite(time.getTime())?time.toLocaleString(lang):"—";
      row.append(amount,date);
      list.append(row);
    }
    $("balance").textContent=String(balance);
    creditRows.textContent=entries.length?"":emptyHistory;
    creditRows.append(list);
  }catch{if(current())creditRows.textContent=historyError;}
};
function showMode(next){
  clearCredits();
  mode=next;
  $("auth").hidden=false;$("profile").hidden=true;$("recovery").hidden=true;
  $("heading").textContent=next==="reset"?t.reset:t.heading;
  const reset=next==="reset";
  $("loginTab").setAttribute("aria-pressed",String(next==="login"));
  $("signupTab").setAttribute("aria-pressed",String(next==="signup"));
  $("passwordField").hidden=reset;$("password").required=!reset;
  $("password").autocomplete=next==="signup"?"new-password":"current-password";
  $("password").minLength=next==="signup"?8:1;
  $("password").value="";
  $("submit").textContent=t[reset?"send":next];
  $("forgot").hidden=reset;$("returnLogin").hidden=!reset;
}
function lock(value){busy=value;document.querySelectorAll("button").forEach(b=>b.disabled=value||(b.id==="pilotSend"&&exhausted));renderImage();renderMedia();renderVideo();}
function errorKey(error,fallback="error"){
  if(error?.status===429||["over_email_send_rate_limit","over_request_rate_limit"].includes(error?.code))return "rate";
  if(error?.code==="email_not_confirmed")return "confirm";
  if(error?.code==="weak_password")return "weak";
  return fallback;
}
function showRecovery(){
  clearCredits();
  recovering=true;revision++;
  $("auth").hidden=true;$("profile").hidden=true;$("recovery").hidden=false;$("heading").textContent=t.recoveryHeading;
  showStatus();
}
async function showSession(session){
  clearCredits();
  const own=++revision;
  if(!session){recovering=false;showMode("login");return;}
  if(recovering)return;
  $("auth").hidden=true;$("profile").hidden=true;$("recovery").hidden=true;
  showStatus("loading");
  try{
    // A browser-stored session is not sufficient to claim a verified identity.
    const {data,error}=await client.auth.getUser();
    if(own!==revision||recovering)return;
    if(error||!data.user){showMode("login");showStatus("invalid",true);return;}
    $("heading").textContent=t.profileHeading;
    $("profileEmail").textContent=data.user.email||"—";
    $("accountInfo").hidden=$("pilot").hidden=true;
    $("accountInfo").open=false;
    $("accountId").textContent=$("pilotResult").textContent=$("pilotPrompt").value="";
    $("balance").textContent="—";$("balanceNote").hidden=false;
    $("profile").hidden=false;showStatus("signedIn");
    const response=await fetch("/api/v1/me",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
    if(own!==revision||response.status!==200)return;
    const profile=await response.json();
    if(own===revision&&Number.isSafeInteger(profile.credits)&&profile.credits>=0){
      $("balance").textContent=String(profile.credits);
      $("accountId").textContent=profile.user.id;
      $("accountInfo").hidden=false;
      historyPanel.hidden=false;
      window.creatorTracks?.connect(lang,profile.user.id,async()=>{
        const {data:current}=await client.auth.getSession();
        if(own!==revision||!current.session||current.session.user.id!==session.user.id)throw Error("session");
        return current.session.access_token;
      });
      $("pilot").hidden=profile.textPreview!==true;
      $("trialCredits").hidden=profile.textPreview!==true;
      $("creditPilot").hidden=profile.ownerCreditTest!==true;
      const storageStatus=mediaStatusOf(profile);
      if($("ownerTools")){
        $("ownerTools").hidden=!(profile.textPreview===true||profile.ownerCreditTest===true||!!storageStatus||Object.hasOwn(videoMessages,profile.videoPilot));
        if((soundLink||location.hash==="#mediaPilot")&&!$("ownerTools").hidden)$("ownerTools").open=true;
      }
      if(storageStatus){
        displayAudio(profile.audioCheck);
        mediaState=storageStatus;$("mediaPilot").hidden=false;renderMedia();
        if(location.hash==="#mediaPilot"){
          $("mediaPilot").open=true;
          $("mediaPilot").scrollIntoView?.({block:"center"});
        }
      }
      if(soundLink){
        const unavailable=$("audioCheck").hidden;
        $("soundHelp").hidden=!unavailable;
        if(unavailable)$("soundHelp").textContent=!storageStatus?
          "Перевірка звуку доступна лише в акаунті власника. Перевір, з якою поштою ти увійшов.":
          "Перевірка звуку поки недоступна. Статус R2 — "+mediaMessages[storageStatus];
        $(unavailable?"soundHelp":"audioCheck").scrollIntoView?.({block:"center"});
      }
      if(Object.hasOwn(videoMessages,profile.videoPilot)){
        videoState=profile.videoPilot;$("videoPilot").hidden=false;renderVideo();
      }
      if(profile.textPreview===true){
        imageStates=profile.imagePilot||{};
        $("imagePilot").hidden=false;
        renderImage();
      }
      $("balanceNote").textContent=profile.textPreview&&lang==="uk"
        ? "Це кредити КРЕАТОР UA. Поповнення OpenAI API на них не впливає. Приватний тест доступний і за нульового балансу сайту."
        : t.pending;
      displayAttempts(profile.remaining);
    }
  }catch{
    if(own===revision&&$("profile").hidden){showMode("login");showStatus("unavailable",true);}
  }
}
$("loginTab").onclick=()=>{showMode("login");showStatus();};
$("signupTab").onclick=()=>{showMode("signup");showStatus();};
$("forgot").onclick=()=>{showMode("reset");showStatus();};
$("returnLogin").onclick=()=>{showMode("login");showStatus();};
$("authForm").onsubmit=async event=>{
  event.preventDefault();if(busy||!client)return;
  const email=$("email").value.trim(), password=$("password").value;
  if(mode==="signup"&&password.length<8){showStatus("weak",true);return;}
  const current=mode;
  lock(true);showStatus("loading");
  try{
    if(current==="reset"){
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
      showStatus(error?errorKey(error):"resetSent",Boolean(error));
    }else if(current==="signup"){
      const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}});
      if(error)showStatus(errorKey(error),true);
      else if(!data.session){showMode("login");showStatus("checkEmail");}
      else await showSession(data.session);
    }else{
      const {data,error}=await client.auth.signInWithPassword({email,password});
      if(error)showStatus(errorKey(error,"invalid"),true);
      else await showSession(data.session);
    }
  }catch{showStatus("unavailable",true);}finally{$("password").value="";lock(false);}
};
$("recovery").onsubmit=async event=>{
  event.preventDefault();if(busy||!client||!recovering)return;
  const password=$("newPassword").value;
  if(password.length<8){showStatus("weak",true);return;}
  lock(true);showStatus("loading");
  try{
    const {error}=await client.auth.updateUser({password});
    if(error){showStatus(errorKey(error),true);return;}
    recovering=false;
    const {data}=await client.auth.getSession();
    await showSession(data.session);showStatus("updated");
  }catch{showStatus("unavailable",true);}finally{$("newPassword").value="";lock(false);}
};
$("logout").onclick=async ()=>{
  if(busy||!client)return;lock(true);
  try{
    const {error}=await client.auth.signOut({scope:"local"});
    if(error){showStatus("error",true);return;}
    revision++;showMode("login");showStatus("signedOut");
  }catch{showStatus("unavailable",true);}finally{lock(false);}
};
(async()=>{
  showStatus("loading");
  try{
    if(!window.supabase?.createClient)throw Error("SDK unavailable");
    client=window.supabase.createClient("https://motjgrcobujzfhjbfgkg.supabase.co","sb_publishable_yvS_0a2LKo7MTWI9Qqa6XA_ZpQkqjRv",{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}
    });
    client.auth.onAuthStateChange((event,session)=>{
      // Do not await any other SDK auth method inside this callback.
      if(event==="PASSWORD_RECOVERY"){showRecovery();return;}
      if(event==="SIGNED_OUT"){try{sessionStorage.removeItem("creator:recent");}catch{}revision++;recovering=false;showMode("login");return;}
      if(event==="SIGNED_IN"&&!busy&&!recovering)setTimeout(()=>{if(!busy&&!recovering)showSession(session);},0);
    });
    const {data,error}=await client.auth.getSession();
    if(recovering)return;
    if(error||callbackError){showMode("login");showStatus("invalid",true);}
    else if(initialHash.get("type")==="recovery"&&data.session)showRecovery();
    else if(data.session)await showSession(data.session);
    else {showMode("login");showStatus();}
  }catch{showStatus("unavailable",true);}
})();

const pilotLabels={
 uk:["Приватний тест · Про що написати?", "Запит отримає OpenAI. Кожну з трьох початкових невдалих спроб можна повторити один раз. Без списання кредитів сайту. Можлива плата за API.", "Створити текст", "Ліміт вичерпано або запит ще виконується.", "Не вдалося отримати текст."],
 en:["Private test · What should I write?", "Sent to OpenAI. One retry per failed initial attempt. No site credits charged. API fees may apply.", "Generate text", "Limit reached or request in progress.", "Text unavailable."],
 pl:["Test prywatny · O czym napisać?", "Wysyłka do OpenAI. Jedna powtórka każdej nieudanej próby początkowej. Bez utraty kredytów. Możliwe opłaty API.", "Utwórz tekst","Limit lub żądanie w toku.","Nie udało się uzyskać tekstu."],
 de:["Privater Test · Worüber schreiben?", "An OpenAI gesendet. Ein erneuter Versuch je fehlgeschlagenem Erstversuch. Keine Credits. API-Gebühren möglich.", "Text erstellen","Limit erreicht oder Anfrage läuft.","Text nicht verfügbar."],
 es:["Prueba privada · ¿Sobre qué escribo?", "Se envía a OpenAI. Un reintento por cada intento inicial fallido. Sin gastar créditos. La API puede tener coste.", "Crear texto","Límite alcanzado o solicitud en curso.","Texto no disponible."],
 fr:["Test privé · Sur quoi écrire ?", "Envoi à OpenAI. Un nouvel essai par échec initial. Aucun crédit débité. Frais API possibles.", "Créer le texte","Limite atteinte ou demande en cours.","Texte indisponible."]
}[lang] || [];
["pilotTitle","pilotNote","pilotSend"].forEach((id,i)=>$(id).textContent=pilotLabels[i]);
let sending=false, exhausted=false;
function displayAttempts(n){
  const label=({uk:"Залишилося спроб",en:"Attempts left",pl:"Pozostałe próby",es:"Intentos restantes",de:"Verbleibende Versuche",fr:"Essais restants"})[lang];
  $("attempts").textContent=Number.isInteger(n) ? label+" · "+n+" / 3" : "";
  exhausted=n===0;
  $("pilotSend").disabled=exhausted||sending;
}
function showPreview(result){
  if(!result.partial)return result.text;
  const note=({
    uk:"Чернетка · Досягнуто ліміту довжини. Текст неповний.",
    en:"Draft · Text cut short by the length limit.",
    pl:"Szkic · Tekst skrócony z powodu limitu długości.",
    de:"Entwurf · Längenlimit erreicht. Text unvollständig.",
    fr:"Brouillon · Limite de longueur atteinte. Texte incomplet.",
    es:"Borrador · Límite de longitud alcanzado. Texto incompleto."
  })[lang];
  return note+"\n\n"+result.text;
}
function previewError(status,code){
  if(status===429)return pilotLabels[3];
  const reasons={
    empty_balance:"На балансі OpenAI API немає коштів.",
    quota:"Вичерпано квоту OpenAI API. Перевір баланс і ліміти проєкту.",
    permission:"OpenAI відмовив у доступі. Перевір дозволи ключа та проєкту.",
    authentication:"OpenAI не підтвердив доступ. Перевір ключ і налаштування проєкту.",
    model:"Модель недоступна для цього проєкту.",
    rate:"OpenAI обмежив частоту запитів. Перевір ліміти.",
    request:"OpenAI відхилив запит. Перевір текст і параметри.",
    filtered:"OpenAI зупинив відповідь через фільтр вмісту.",
    length_limit:"Вичерпано ліміт довжини без тексту. Спробуй коротший запит.",
    incomplete:"OpenAI повернув незавершену відповідь.",
    provider_failure:"Збій під час звернення до OpenAI. Причину не уточнено."
  };
  if(lang==="uk"&&status===502&&Object.hasOwn(reasons,code))return reasons[code];
  if(lang==="uk"&&status===401)return "Увійди в кабінет ще раз.";
  return pilotLabels[4]+" ("+status+(Object.hasOwn(reasons,code)?" · "+code:"")+")";
}
$("pilot").onsubmit=async event=>{
  event.preventDefault();
  const prompt=$("pilotPrompt").value.trim();
  if(exhausted||sending||$("pilot").hidden||prompt.length<3)return;
  const own=revision;
  sending=$("pilotSend").disabled=true;
  $("pilotResult").textContent=t.loading;
  try{
    const {data}=await client.auth.getSession();
    if(own!==revision||!data.session)return;
    const response=await fetch("/api/v1/text-preview",{
      method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},
      body:JSON.stringify({prompt,language:lang})
    });
    const result=await response.json();
    if(own===revision){
      if(Number.isInteger(result.remaining))displayAttempts(result.remaining);
      if(response.ok && result.text){
        try{
          const user=$("accountId").textContent;
          const previous=JSON.parse(sessionStorage.getItem("creator:recent")||"null");
          const items=previous?.user===user?previous.items:[];
          items.unshift({text:showPreview(result),date:Date.now()});
          sessionStorage.setItem("creator:recent",JSON.stringify({user,items:items.slice(0,10)}));
        }catch{}
      }
      $("pilotResult").textContent=response.ok&&result.text?showPreview(result):previewError(response.status,result.error);
    }
  }catch{if(own===revision)$("pilotResult").textContent=pilotLabels[4];}
  finally{sending=false;$("pilotSend").disabled=exhausted;}
};

async function requestCreditPilot(action){
  if(busy||$("creditPilot").hidden)return;
  const body={action};
  if(action==="generate"){
    if(!$("creditConsent").checked)return;
    body.confirmApiCost=true;
    body.prompt=$("creditPrompt").value.trim();
    body.language=lang;
    $("creditConsent").checked=false;
  }
  const own=revision;
  lock(true);
  $("creditResult").textContent=t.loading;
  try{
    const {data}=await client.auth.getSession();
    if(own!==revision)return;
    const headers={Authorization:"Bearer "+data.session.access_token};
    const response=await fetch("/api/v1/owner-credit-test",{method:"POST",
      headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)});
    const result=await response.json();
    if(own!==revision)return;
    $("creditResult").textContent=result.state==="succeeded"?result.text:
      (pilotMessages[result.state]||pilotMessages.pending);
    const panel=$("creditHistory");
    if(panel.open)await panel.ontoggle();
    else{
      const recent=await (await fetch("/api/v1/credits",{headers,cache:"no-store"})).json();
      if(own===revision&&recent.userId===$("accountId").textContent&&Number.isSafeInteger(recent.balance))
        $("balance").textContent=String(recent.balance);
    }
  }catch{
    if(own===revision&&$("creditResult").textContent===t.loading)$("creditResult").textContent=pilotMessages.pending;
  }finally{lock(false);}
}
$("creditGrant").onclick=()=>requestCreditPilot("grant");
$("creditForm").onsubmit=event=>{event.preventDefault();return requestCreditPilot("generate");};

$("imageAction").onchange=()=>{$("imageConsent").checked=false;renderImage();};
$("imageConsent").onchange=renderImage;
$("imageFile").onchange=async()=>{
  const file=$("imageFile").files[0],seq=++imageSequence;
  imagePhoto="";imagePending=true;
  $("imageConsent").checked=false;
  $("imageSource").hidden=true;
  $("imageStatus").textContent="";
  renderImage();
  let url;
  try{
    if(!file||file.size>15*1024*1024||!file.type.startsWith("image/"))throw Error();
    url=URL.createObjectURL(file);
    const img=new Image();img.src=url;await img.decode();
    if(seq!==imageSequence)return;
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>60000000)throw Error();
    const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL("image/jpeg",0.7);
    if(data.length>1000000||!data.startsWith("data:image/jpeg;base64,"))throw Error();
    imagePhoto=data;$("imageSource").src=data;
  }catch{if(seq===imageSequence)$("imageStatus").textContent="Фото не вдалося підготувати. Обери JPG або PNG меншого розміру.";}
  finally{if(url)URL.revokeObjectURL(url);if(seq===imageSequence){imagePending=false;renderImage();}}
};
$("imageForm").onsubmit=async event=>{
  event.preventDefault();
  const action=$("imageAction").value,prompt=$("imagePrompt").value.trim();
  if(busy||imageBusy||imagePending||$("imagePilot").hidden||imageStates[action]!=="ready"||
    !$("imageConsent").checked||prompt.length<3||prompt.length>1000||(action==="edit"&&!imagePhoto))return;
  const own=revision,seq=++imageSequence;
  const body={action,prompt,confirmApiCost:true,...(action==="edit"?{photo:imagePhoto,photoConsent:true}:{})};
  imageBusy=true;imageStates[action]="processing";$("imageConsent").checked=false;
  $("imageFile").disabled=$("imageAction").disabled=true;
  $("imageResult").hidden=$("imageSave").hidden=true;
  $("imageStatus").textContent="AI працює. Не закривай сторінку…";
  renderImage();
  try{
    const {data}=await client.auth.getSession();
    if(own!==revision||seq!==imageSequence)return;
    const response=await fetch("/api/v1/owner-image-test",{method:"POST",headers:{
      Authorization:"Bearer "+data.session.access_token,"Content-Type":"application/json"},body:JSON.stringify(body)});
    const result=await response.json();
    if(own!==revision||seq!==imageSequence)return;
    if(response.ok&&result.state==="succeeded"&&typeof result.image==="string"&&result.image.startsWith("/9j/")&&result.image.length<=7000000){
      const src="data:image/jpeg;base64,"+result.image;
      $("imageResult").src=$("imageSave").href=src;
      $("imageResult").hidden=$("imageSave").hidden=false;
      $("imageStatus").textContent="Зображення готове. Збережи його перед закриттям вкладки.";
      imageStates[action]="succeeded";
    }else{
      $("imageStatus").textContent=result.code==="permission"?"OpenAI не дозволив запит. Можливо, потрібна перевірка організації.":
        result.state==="failed"?"OpenAI відхилив запит.":"Результат невідомий або тест уже використано. Не повторюй запит.";
      imageStates[action]=result.state==="failed"?"failed":"processing";
    }
  }catch{if(own===revision&&seq===imageSequence)$("imageStatus").textContent="Зв’язок перервано. Результат невідомий.";}
  finally{if(own===revision&&seq===imageSequence){imageBusy=false;$("imageFile").disabled=$("imageAction").disabled=false;renderImage();}}
};
