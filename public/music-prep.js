// Local text-only planning. No calls to Mureka, credentials, audio or credit mutation.
(()=>{
  const copy={
    uk:["Майбутній трек · Mureka V9.6","Підготуй завдання безкоштовно. Генерація аудіо вимкнена; ціна та якість українського вокалу ще не перевірені.","Тип треку","Пісня з вокалом","Інструментал","Тривалість","Автоматично","хв","Вокал","Жіночий","Чоловічий","Власні слова пісні (необов'язково для чернетки)","Встав власний текст або текст, на який маєш права.","У полі завдання вище опиши жанр і настрій (до 1024 символів).","Підготувати завдання","Завдання підготовлено. Аудіо не створено.","Завдання має містити 1–1024 символи, слова — до 5000.","Потрібно додати слова перед майбутньою генерацією.","Опис звучання","Кількість треків","Слова","Музика — підготовка","Обери параметри майбутнього треку; це лише текстова чернетка."],
    en:["Future track · Mureka V9.6","Prepare a brief for free. Audio generation is disabled; pricing and Ukrainian vocal quality are untested.","Track type","Song with vocals","Instrumental","Duration","Automatic","min","Vocals","Female","Male","Your lyrics (optional for a draft)","Paste your own lyrics or lyrics you have rights to.","Describe genre and mood in the task above (up to 1024 characters).","Prepare brief","Brief prepared. No audio created.","Enter 1–1024 task characters and up to 5000 lyric characters.","Add lyrics before future generation.","Sound description","Number of tracks","Lyrics","Music — preparation","Choose settings for a future track; text draft only."],
    pl:["Przyszły utwór · Mureka V9.6","Przygotuj brief za darmo. Generowanie audio jest wyłączone; cena i jakość ukraińskiego wokalu nie są sprawdzone.","Typ utworu","Piosenka z wokalem","Instrumental","Czas trwania","Automatycznie","min","Wokal","Żeński","Męski","Twój tekst (opcjonalny w szkicu)","Wklej własny tekst lub tekst, do którego masz prawa.","Opisz gatunek i nastrój w zadaniu powyżej (do 1024 znaków).","Przygotuj brief","Brief gotowy. Nie utworzono audio.","Zadanie: 1–1024 znaki; tekst piosenki: do 5000.","Dodaj słowa przed przyszłym generowaniem.","Opis brzmienia","Liczba utworów","Słowa","Muzyka — przygotowanie","Wybierz ustawienia przyszłego utworu; tylko szkic tekstowy."],
    es:["Pista futura · Mureka V9.6","Prepara una descripción gratis. Audio desactivado; precio y calidad vocal ucraniana sin verificar.","Tipo de pista","Canción con voz","Instrumental","Duración","Automática","min","Voz","Femenina","Masculina","Tu letra (opcional en el borrador)","Pega tu letra o una letra cuyos derechos tengas.","Describe género y ambiente en la tarea de arriba (hasta 1024 caracteres).","Preparar descripción","Descripción lista. No se creó audio.","Tarea: 1–1024 caracteres; letra: hasta 5000.","Añade la letra antes de generar en el futuro.","Descripción sonora","Número de pistas","Letra","Música — preparación","Elige los ajustes de la futura pista; solo texto."],
    de:["Künftiger Track · Mureka V9.6","Erstelle kostenlos einen Entwurf. Audio ist deaktiviert; Preis und ukrainische Gesangsqualität sind ungeprüft.","Tracktyp","Lied mit Gesang","Instrumental","Dauer","Automatisch","Min.","Gesang","Weiblich","Männlich","Eigener Liedtext (für den Entwurf optional)","Füge eigenen oder rechtmäßig nutzbaren Liedtext ein.","Beschreibe Genre und Stimmung oben (bis 1024 Zeichen).","Briefing vorbereiten","Briefing fertig. Kein Audio erstellt.","Aufgabe: 1–1024 Zeichen; Liedtext: bis 5000.","Vor der künftigen Generierung Liedtext hinzufügen.","Klangbeschreibung","Anzahl der Tracks","Liedtext","Musik — Vorbereitung","Wähle Einstellungen für einen künftigen Track; nur Textentwurf."],
    fr:["Futur morceau · Mureka V9.6","Prépare un brief gratuitement. Audio désactivé ; prix et qualité du chant ukrainien non vérifiés.","Type de morceau","Chanson avec voix","Instrumental","Durée","Automatique","min","Voix","Féminine","Masculine","Tes paroles (facultatives pour un brouillon)","Colle tes propres paroles ou des paroles dont tu détiens les droits.","Décris le genre et l’ambiance ci-dessus (1024 caractères max.).","Préparer le brief","Brief prêt. Aucun audio créé.","Tâche : 1–1024 caractères ; paroles : 5000 max.","Ajoute les paroles avant une future génération.","Description sonore","Nombre de morceaux","Paroles","Musique — préparation","Choisis les réglages du futur morceau ; brouillon textuel uniquement."]
  };
  const c=()=>copy[currentLang()]||copy.en;
  const type=$("musicType"),duration=$("musicDuration"),voice=$("musicVoice"),lyrics=$("musicLyrics");
  const textIds={musicTitle:0,musicNotice:1,musicTypeLabel:2,musicDurationLabel:5,musicVoiceLabel:8,musicLyricsLabel:11,musicHint:13};
  function render(){
    const w=c(),isMusic=mode==="music",instrumental=type.value==="instrumental";
    $("musicPrep").hidden=!isMusic;$("musicVoiceRow").hidden=instrumental;$("musicLyricsRow").hidden=instrumental;
    for(const [id,i] of Object.entries(textIds))$(id).textContent=w[i];
    [3,4].forEach((x,i)=>type.options[i].textContent=w[x]);
    Array.from(duration.options).forEach((x,i)=>x.textContent=i?(i+1)+" "+w[7]:w[6]);
    [6,9,10].forEach((x,i)=>voice.options[i].textContent=w[x]);
    lyrics.placeholder=w[12];
    $("generate").textContent=isMusic?w[14]:( {uk:"Демо без AI",en:"Demo without AI",pl:"Demo bez AI",de:"Demo ohne KI",fr:"Démo sans IA",es:"Demo sin IA"}[currentLang()]||"Demo without AI");
    if(isMusic){$("tooltitle").textContent=w[21];$("tooldesc").textContent=w[22];$("prompt").placeholder=w[13];}
  }
  function prepare(prompt){
    const w=c(),p=typeof prompt==="string"?prompt.trim():"",song=type.value==="song",words=song?lyrics.value.trim():"";
    if(!p||p.length>1024||words.length>5000||!["song","instrumental"].includes(type.value)||!["","120","180","240","300"].includes(duration.value)||!["","female","male"].includes(voice.value))return {ok:false,message:w[16]};
    const parts=[w[0],w[2]+": "+w[song?3:4],w[5]+": "+(duration.value?Number(duration.value)/60+" "+w[7]:w[6]),w[19]+": 1",w[18]+": "+p];
    if(song){parts.push(w[8]+": "+w[voice.value==="female"?9:voice.value==="male"?10:6],w[20]+": "+(words||w[17]));}
    parts.push(w[15]);return {ok:true,text:parts.join("\n\n"),message:song&&!words?w[17]:w[15]};
  }
  type.addEventListener("change",render);
  window.creatorMusic={render,prepare,clear:()=>{lyrics.value="";}};
  render();
})();
