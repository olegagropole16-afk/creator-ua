// Local rule-based style suggestions; never generates lyrics or audio, calls AI, or stores user data.
(()=>{
  const copy={
    uk:["🎵 Підібрати музичний стиль","Рекомендований жанр","Підказка за ключовими словами. Можна змінити жанр; результат не гарантовано.","Опис звучання для генератора","Копіювати стиль","Стиль скопійовано.","Виділи опис і скопіюй вручну.",["Реп / Hip-hop","Поп","Балада","Рок","House / Dance","Techno","Folk / Фолк","R&B"]],
    en:["🎵 Suggest a music style","Suggested genre","Keyword-based suggestion. Change the genre if needed; results are not guaranteed.","Style prompt for a generator","Copy style","Style copied.","Select the description and copy manually.",["Rap / Hip-hop","Pop","Ballad","Rock","House / Dance","Techno","Folk","R&B"]],
    pl:["🎵 Dobierz styl muzyczny","Sugerowany gatunek","Sugestia na podstawie słów kluczowych. Możesz zmienić gatunek; wynik nie jest gwarantowany.","Opis stylu dla generatora","Kopiuj styl","Styl skopiowany.","Zaznacz opis i skopiuj ręcznie.",["Rap / Hip-hop","Pop","Ballada","Rock","House / Dance","Techno","Folk","R&B"]],
    es:["🎵 Sugerir estilo musical","Género sugerido","Sugerencia por palabras clave. Puedes cambiar el género; el resultado no está garantizado.","Descripción para el generador","Copiar estilo","Estilo copiado.","Selecciona la descripción y cópiala manualmente.",["Rap / Hip-hop","Pop","Balada","Rock","House / Dance","Techno","Folk","R&B"]],
    de:["🎵 Musikstil vorschlagen","Empfohlenes Genre","Vorschlag anhand von Stichwörtern. Das Genre ist änderbar; Ergebnis nicht garantiert.","Stilbeschreibung für den Generator","Stil kopieren","Stil kopiert.","Beschreibung auswählen und manuell kopieren.",["Rap / Hip-hop","Pop","Ballade","Rock","House / Dance","Techno","Folk","R&B"]],
    fr:["🎵 Suggérer un style musical","Genre conseillé","Suggestion par mots-clés. Le genre peut être modifié ; résultat non garanti.","Description pour le générateur","Copier le style","Style copié.","Sélectionne la description et copie-la manuellement.",["Rap / Hip-hop","Pop","Ballade","Rock","House / Dance","Techno","Folk","R&B"]]
  };
  const styles={
    rap:"Modern hip-hop / rap, punchy drums, deep bass, expressive energy, memorable hook, polished contemporary production.",
    pop:"Contemporary pop, bright melodic atmosphere, catchy chorus, clean modern percussion, warm production, radio-friendly energy.",
    ballad:"Emotional acoustic pop ballad, gentle instrumentation, warm piano and acoustic guitar textures, cinematic atmosphere, natural dynamic build.",
    rock:"Modern rock, crisp live drums, electric guitar textures, strong bass, energetic dynamics, polished organic production.",
    house:"Modern house / dance, energetic club atmosphere, groovy bass, crisp percussion, bright synth textures, clean contemporary dance production.",
    techno:"Modern techno, hypnotic club atmosphere, driving percussion, deep bass textures, spacious synth layers, polished electronic production.",
    folk:"Contemporary folk, warm organic acoustic instrumentation, authentic storytelling atmosphere, natural percussion, modern spacious production.",
    rnb:"Contemporary R&B, smooth warm bass, relaxed groove, soft atmospheric textures, detailed modern production."
  };
  const vocals={rap:"Confident rhythmic rap delivery.",pop:"Expressive pop vocal.",ballad:"Intimate emotional vocal.",rock:"Powerful expressive rock vocal.",house:"Rhythmic dance vocal.",techno:"Restrained electronic vocal.",folk:"Natural storytelling vocal.",rnb:"Intimate soulful vocal."};
  const keys=Object.keys(styles);
  const explicit={
    rap:"rap|реп|рэп|репчик|хіп[ -]?хоп|хип[ -]?хоп|hip[ -]?hop|trap|треп|трап|drill|дріл",
    pop:"pop|поп|попмузика|поп[ -]музика",
    ballad:"ballad|ballade|ballada|balada|балада|баллада|acoustic|акустична",
    rock:"rock|рок|metal|метал|металкор|metalcore",
    house:"house|хаус|dance|денс|клубняк|afro[ -]?house",
    techno:"techno|техно",
    folk:"folk|фолк|народна|народна пісня|folclore",
    rnb:"r[ &]?n[ &]?b|r&b|ритм[ -]енд[ -]блюз|soul|соул"
  };
  const themes={
    rap:["боротьб|боротися|fight|lucha|kampf|walka|lutte","вулиц|street|улиц|calle|straße|rue","амбіці|перемог|успіх|мрія|мечта|victor|ambition|sueño|sukces|erfolg|réussite","не здам|не здаю|встаю|піднімаю|never give up|rise up|no me rindo","свій шлях|своїм шляхом|my own way|свой путь"],
    ballad:["кохан|любов|кохаю|love|amor|liebe|miłość|amour","розлук|сумую|чекаю|скучаю|miss you|longing|te extraño|tęskni|vermisse|tu me manques","сльоз|серце|душа|tears|heart|corazón|herz|serce|cœur","ніч без|без тебе|without you|sin ti|ohne dich|sans toi"],
    house:["танц|танцю|танцюй|dance|baila|tanz|tańcz|danse","клуб|club|fiesta|party|вечірка","неон|ритм|bass|бас"],
    rock:["гнів|anger|rage|wut|colère|gniew","вогонь|fire|feuer|fuego|ogień|feu","грім|thunder|trueno|donner|grzmot|tonnerre","буря|storm|tormenta|sturm|burza|tempête"],
    folk:["рідн|рідна земля|батьківщ|homeland|ojczyzn|heimat|patrie","село|village|wioska|aldea|dorf","поля|калина|верба|народн|традиці|tradition"],
    rnb:["ніжн|ніжність|gentle|douce|suave|sanft","повільн|slow|lento|langsam|wolno","шепіт|whisper|susurro|szept|flüstern|murmure"]
  };
  const boundary=pattern=>new RegExp("(?:^|[^\\p{L}\\p{N}])(?:"+pattern+")(?=$|[^\\p{L}\\p{N}])","iu");
  const lyricMarker=/(?:^|\n)\s*[\[(*# _-]*(?:куплет|приспів|припев|verse|chorus|hook|refrain|refren|zwrotka|estrofa|estribillo|couplet|strophe)\b/iu;
  // Unicode \b does not recognize Cyrillic letters, so match their separator separately.
  const ukrainianMarker=/(?:^|\n)\s*[\[(*# _-]*(?:куплет|приспів|припев)(?=$|[^\p{L}])/iu;
  const songRequest=/(?:пісн|песн|lyrics|song|liedtext|chanson|paroles|piosenk|canci[oó]n|letra|трек|track)/iu;
  const instrumental=boundary("instrumental|instrumentale|інструментал|инструментал|instrumentalny");
  const transferCopy={
    uk:["Перенести слова й стиль","Перенести стиль"],
    en:["Use lyrics & style","Use style"],
    pl:["Przenieś słowa i styl","Przenieś styl"],
    es:["Usar letra y estilo","Usar estilo"],
    de:["Text und Stil übernehmen","Stil übernehmen"],
    fr:["Utiliser paroles et style","Utiliser le style"]
  };
  const readyModes=new Set(["text","music","idea","social"]);
  const words=()=>copy[currentLang()]||copy.en;
  let result=null,suggestion=null,opened=false,instrumentalOnly=false,message=null,version=0;
  const button=$("genreOpen"),panel=$("genrePanel"),choice=$("genreChoice"),prompt=$("genrePrompt");
  const isCurrent=()=>!!(result&&hasResult&&$("output").textContent===result.text);
  function infer(r){
    // Respect an explicit genre in the task before inferring from the actual text.
    const task=r.prompt||"",heading=r.text.split("\n").slice(0,2).join(" ").slice(0,300);
    for(const source of [task,heading]){
      for(const key of keys)if(boundary(explicit[key]).test(source))return key;
    }
    let best="pop",score=1;
    for(const [key,patterns] of Object.entries(themes)){
      const count=patterns.reduce((sum,p)=>sum+Number(new RegExp(p,"iu").test(r.text)),0);
      if(count>score){score=count;best=key;}
    }
    return best;
  }
  // Suggestions only. Apply voice and tempo to the local lyrics draft,
  // never to unrelated results or instrumental prompts.
  const tempo={rap:94,pop:112,ballad:72,rock:128,house:124,techno:136,folk:98,rnb:86};
  function draftStyle(key){
    const voice=$("musicVoice")?.value;
    const lead=voice==="male"?" Male lead vocal.":voice==="female"?" Female lead vocal.":"";
    const brief=$("prompt")?.value||"";
    const bpm=brief.match(/(?:^|[^0-9.,-])([1-9][0-9]{1,2})\s*(?:bpm|уд\.?\s*\/\s*хв)(?![\p{L}\p{N}])/iu);
    const speed=bpm&&+bpm[1]>=40&&+bpm[1]<=240?+bpm[1]:tempo[key];
    const start=boundary("без інтр[оа]|без вступу|no intro").test(brief)?" Start directly with vocals, no intro.":"";
    return styleFor(key,false)+" "+speed+" BPM."+lead+start;
  }
  function styleFor(key,noVoice=instrumentalOnly){
    return styles[key]+(noVoice?" Instrumental only, no vocals.":" "+vocals[key]+" Vocals in the language of the supplied lyrics; clear pronunciation.");
  }
  function transferableLyrics(){
    // Only actual AI text with a lyric signal. Never import a demo template or music-brief metadata as lyrics.
    if(!result||instrumentalOnly||result.kind!=="ai"||result.text.trim().length>5000)return null;
    if(!lyricMarker.test(result.text)&&!ukrainianMarker.test(result.text)&&!songRequest.test(result.prompt)&&!boundary(explicit.rap).test(result.prompt))return null;
    return result.text.trim()||null;
  }
  function render(){
    const c=words(),available=isCurrent();
    $("genreTools").hidden=!available;
    panel.hidden=!available||!opened;button.hidden=available&&opened;
    button.textContent=c[0];$("genreLabel").textContent=c[1];$("genreHint").textContent=c[2];
    $("genrePromptLabel").textContent=c[3];$("genreCopy").textContent=c[4];
    $("genreTransfer").hidden=typeof window.creatorMusic?.fromStyle!=="function";
    $("genreTransfer").textContent=(transferCopy[currentLang()]||transferCopy.en)[transferableLyrics()?0:1];
    Array.from(choice.options).forEach((option,i)=>option.textContent=c[7][i]);
    prompt.value=available&&opened&&Object.hasOwn(styles,choice.value)?styleFor(choice.value):"";
    $("genreStatus").textContent=message===null?"":c[message];
  }
  function setResult(value){
    if(!value&&own?.append){suggestedFor=null;syncDraft();$("ownStyle").hidden=true;}
    version++;message=null;opened=false;
    result= value&&readyModes.has(value.mode)&&typeof value.text==="string"&&value.text.trim()&&value.text.length<=30000&&typeof value.prompt==="string"?{text:value.text,prompt:value.prompt,mode:value.mode,kind:value.kind}:null;
    suggestion=result?infer(result):null;
    choice.value=suggestion||"pop";
    instrumentalOnly=!!(result&&(instrumental.test(result.prompt)||(result.mode==="music"&&instrumental.test(result.text.split("\n").slice(0,5).join(" ")))));
    // Visible immediately for a recognisable song; optional for other text results.
    opened=!!(result&&(result.mode==="music"||songRequest.test(result.prompt)||keys.some(key=>boundary(explicit[key]).test(result.prompt))||lyricMarker.test(result.text)||ukrainianMarker.test(result.text)));
    render();
  }
  button.addEventListener("click",()=>{if(!isCurrent())return;opened=true;message=null;render();});
  choice.addEventListener("change",()=>{if(!isCurrent()||!Object.hasOwn(styles,choice.value))return;message=null;render();});
  $("genreCopy").addEventListener("click",async()=>{
    if(!isCurrent()||!opened||!Object.hasOwn(styles,choice.value))return;
    const own=version;
    try{await navigator.clipboard.writeText(styleFor(choice.value));if(own===version&&isCurrent())message=5;}
    catch{if(own===version&&isCurrent()){message=6;prompt.focus();prompt.select();}}
    if(own===version)render();
  });
  $("genreTransfer").addEventListener("click",()=>{
    if(!isCurrent()||!opened||!Object.hasOwn(styles,choice.value))return;
    window.creatorMusic?.fromStyle({style:styleFor(choice.value),lyrics:transferableLyrics(),instrumental:instrumentalOnly,sourcePrompt:result.prompt});
    if(own?.append)syncDraft();
  });
  $("lang").addEventListener("change",render);
  // Keep the local draft independent of the last generated result.
  const lyrics=$("musicLyrics"),own=$("ownChoice"),description=$("ownPrompt");
  let suggestedFor=null,revision=0;
  function syncDraft(){
    const c=words(),text=lyrics.value.trim();
    const enabled=$("musicType").value==="song"&&text.length>0&&text.length<=5000;
    if(!enabled||text!==suggestedFor)suggestedFor=null;
    revision++;
    $("ownStyle").hidden=!enabled;
    $("ownSuggestion").hidden=!suggestedFor;
    $("ownSuggest").hidden=!!suggestedFor;
    $("ownSuggest").textContent=c[0];
    $("ownLabel").textContent=c[1];$("ownHint").textContent=c[2];
    $("ownDescription").textContent=c[3];$("ownCopy").textContent=c[4];
    $("ownStatus").textContent="";
    description.value=suggestedFor&&Object.hasOwn(styles,own.value)?draftStyle(own.value):"";
    Array.from(own.options||[]).forEach((option,i)=>option.textContent=c[7][i]);
  }
  if(own?.append){
    for(const key of keys){
      const option=document.createElement("option");option.value=key;own.append(option);
    }
    $("ownSuggest").addEventListener("click",()=>{
      suggestedFor=lyrics.value.trim();
      own.value=infer({text:suggestedFor});
      syncDraft();
      own.focus();
    });
    $("ownCopy").addEventListener("click",async()=>{
      syncDraft();
      if(!description.value)return;
      const current=revision;
      try{
        await navigator.clipboard.writeText(description.value);
        if(current===revision)$("ownStatus").textContent=words()[5];
      }catch{
        if(current!==revision)return;
        $("ownStatus").textContent=words()[6];description.focus();description.select();
      }
    });
    lyrics.addEventListener("input",syncDraft);
    own.addEventListener("change",syncDraft);
    $("musicVoice")?.addEventListener("change",syncDraft);
    $("prompt")?.addEventListener("input",syncDraft);
    $("musicType").addEventListener("change",syncDraft);
    $("lang").addEventListener("change",syncDraft);

    $("clearoutput")?.addEventListener("click",syncDraft);
    syncDraft();
  }
  window.creatorGenre={setResult};
  render();
})();
