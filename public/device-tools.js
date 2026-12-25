// Device-only media. No uploads, automatic playback or persistent storage.
(()=>{
  const labels={
    uk:['Записати голос','Зупинити','Додати TXT','Вибрати відео','Зняти відео','Зберегти файл','Прибрати','Збережи запис до закриття сторінки. До 5 хв. TXT — до 5000 символів.','Перегляд на пристрої. Збережи зняте відео до закриття сторінки.','Дозволь доступ до мікрофона або відкрий сайт у Safari чи Chrome.','Не вдалося відтворити файл. Спробуй інший формат.','Вибери непорожній TXT у UTF-8 до 5000 символів.','Замінити поточні слова пісні?','Слова додано до пісні.','Прибрати запис? Незбережений запис буде втрачено.','Зачекай…','Не вдалося записати звук. Спробуй ще раз.','Прибрати відео? Збережи його перед видаленням із програвача.'],
    en:['Record voice','Stop','Add TXT','Choose video','Record video','Save file','Remove','Save before leaving. Up to 5 min. TXT up to 5,000 characters.','Local preview. Save your recording before leaving.','Allow microphone access or open in Safari or Chrome.','Cannot play this file. Try another format.','Choose a nonempty UTF-8 TXT up to 5,000 characters.','Replace your current lyrics?','Lyrics imported.','Remove recording? Unsaved audio will be lost.','Please wait…','Recording failed. Try again.','Remove video? Save it first.'],
    pl:['Nagraj głos','Zatrzymaj','Dodaj TXT','Wybierz film','Nagraj film','Zapisz plik','Usuń','Zapisz przed wyjściem. Do 5 min. TXT do 5000 znaków.','Podgląd lokalny. Zapisz film przed wyjściem.','Zezwól na mikrofon lub użyj Safari lub Chrome.','Błąd odtwarzania. Zmień format.','Wybierz niepusty TXT UTF-8 do 5000 znaków.','Zastąpić tekst piosenki?','Tekst dodany.','Usunąć nagranie? Niezapisane audio zniknie.','Zaczekaj…','Błąd nagrania. Spróbuj ponownie.','Usunąć film? Najpierw go zapisz.'],
    es:['Grabar voz','Detener','Añadir TXT','Elegir vídeo','Grabar vídeo','Guardar archivo','Quitar','Guarda antes de salir. Máx. 5 min. TXT hasta 5000 caracteres.','Vista local. Guarda el vídeo antes de salir.','Permite el micrófono o usa Safari o Chrome.','No se puede reproducir. Prueba otro formato.','Elige un TXT UTF-8 no vacío de hasta 5000 caracteres.','¿Reemplazar la letra?','Letra importada.','¿Quitar grabación? Se perderá si no la guardas.','Espera…','Error de grabación. Inténtalo otra vez.','¿Quitar vídeo? Guárdalo primero.'],
    de:['Stimme aufnehmen','Stopp','TXT hinzufügen','Video wählen','Video aufnehmen','Datei speichern','Entfernen','Vor dem Verlassen speichern. Bis 5 Min. TXT bis 5000 Zeichen.','Lokale Vorschau. Video vor dem Verlassen speichern.','Mikrofon erlauben oder Safari bzw. Chrome verwenden.','Wiedergabefehler. Anderes Format wählen.','Nicht leere UTF-8-TXT bis 5000 Zeichen wählen.','Songtext ersetzen?','Songtext importiert.','Aufnahme entfernen? Ungesicherte Aufnahme geht verloren.','Bitte warten…','Aufnahme fehlgeschlagen. Erneut versuchen.','Video entfernen? Zuerst speichern.'],
    fr:['Enregistrer la voix','Arrêter','Ajouter TXT','Choisir une vidéo','Filmer','Enregistrer le fichier','Retirer','Sauvegarde avant de quitter. 5 min max. TXT de 5000 caractères max.','Aperçu local. Sauvegarde la vidéo avant de quitter.','Autorise le micro ou utilise Safari ou Chrome.','Lecture impossible. Essaie un autre format.','Choisis un TXT UTF-8 non vide de 5000 caractères max.','Remplacer les paroles ?','Paroles importées.','Retirer la prise ? Tout enregistrement non sauvegardé sera perdu.','Patiente…','Échec de l’enregistrement. Réessaie.','Retirer la vidéo ? Sauvegarde-la avant.']
  };
  const words=()=>labels[currentLang()]||labels.en;
  const record=$('voiceRecord'),lyrics=$('musicLyrics'),save=$('deviceSave'),remove=$('deviceRemove');
  const clips={};
  let session=null,revision=0,notice=null,previous=mode;
  const stopStream=stream=>stream?.getTracks().forEach(track=>track.stop());
  function drop(key){
    const clip=clips[key];
    if(!clip)return;
    delete clips[key];
    clip.player.onerror=null;clip.player.pause();clip.player.removeAttribute('src');
    clip.player.load();clip.player.remove();URL.revokeObjectURL(clip.url);
  }
  function render(){
    const w=words(),music=mode==='music',video=mode==='video',clip=clips[mode];
    $('deviceTools').hidden=!music&&!video;
    record.hidden=!music||!!clip;
    record.textContent=session?(session.running?w[1]+' · '+session.seconds+' s':w[15]):w[0];
    record.disabled=!!session&&!session.running;
    record.setAttribute('aria-pressed',String(!!session?.running));
    $('lyricsImport').hidden=!music;$('lyricsImport').textContent=w[2];
    $('videoPick').hidden=$('videoShoot').hidden=!video||!!clip;
    $('videoPick').textContent=w[3];$('videoShoot').textContent=w[4];
    $('deviceHint').textContent=w[music?7:8];
    $('deviceStatus').textContent=notice===null?'':w[notice];
    $('deviceResult').hidden=!clip;
    for(const [key,item] of Object.entries(clips))item.player.hidden=key!==mode;
    save.textContent=w[5];remove.textContent=w[6];
    if(clip){save.href=clip.url;save.download=clip.name;}else save.removeAttribute('href');
  }
  function show(key,blob,name){
    drop(key);
    const player=document.createElement(key==='music'?'audio':'video');
    const url=URL.createObjectURL(blob);
    clips[key]={url,name,player};
    player.controls=true;player.playsInline=true;player.preload='metadata';
    player.onerror=()=>{
      if(clips[key]?.player===player&&key===mode){notice=10;render();}
    };
    player.src=url;$('devicePlayer').append(player);render();
  }
  function finish(s,error=false){
    if(session!==s)return;
    session=null;clearInterval(s.timer);stopStream(s.stream);
    if(!error){
      try{
        const type=s.rec.mimeType||s.parts[0]?.type||'audio/webm';
        const data=new Blob(s.parts,{type});
        if(!data.size)throw Error();
        const ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
        show('music',data,'kreator-'+Date.now()+'.'+ext);
      }catch{error=true;}
    }
    if(mode==='music')notice=error?16:null;
    render();
  }
  function stop(){
    const s=session;
    if(!s)return;
    if(!s.rec){session=null;render();return;}
    if(!s.running)return;
    s.running=false;clearInterval(s.timer);
    try{s.rec.stop();}catch{finish(s,true);}
    stopStream(s.stream);render();
  }
  record.onclick=async()=>{
    if(session)return stop();
    if(mode!=='music'||clips.music)return;
    window.creatorCapture?.stopDictation();
    document.querySelectorAll('audio,video').forEach(p=>p.pause());
    const s=session={seconds:0,parts:[]};
    notice=null;render();
    try{
      if(!window.MediaRecorder)throw Error();
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(session!==s||document.hidden||mode!=='music'){
        stopStream(stream);if(session===s)stop();return;
      }
      s.stream=stream;
      const rec=s.rec=new MediaRecorder(stream);
      rec.ondataavailable=e=>{if(session===s&&e.data.size)s.parts.push(e.data);};
      rec.onerror=()=>finish(s,true);rec.onstop=()=>finish(s);
      rec.start();s.running=true;
      const start=Date.now();
      s.timer=setInterval(()=>{
        if(session!==s)return;
        s.seconds=Math.floor((Date.now()-start)/1000);
        if(s.seconds>=300)stop();else render();
      },500);
      render();
    }catch{
      if(session===s){finish(s,true);notice=9;render();}
    }
  };
  for(const [trigger,input] of [['videoPick','videoInput'],['videoShoot','videoCamera']]){
    const field=$(input);
    $(trigger).onclick=()=>field.click();
    field.onchange=()=>{
      const file=field.files[0];field.value='';
      if(!file||mode!=='video'||clips.video)return;
      notice=null;
      try{
        if(!file.size||!(file.type.startsWith('video/')||(!file.type&&/\.(mov|mp4|webm|m4v)$/i.test(file.name))))throw Error();
        show('video',file,file.name);
      }catch{notice=10;render();}
    };
  }
  $('lyricsImport').onclick=()=>$('lyricsInput').click();
  $('lyricsInput').onchange=async()=>{
    const input=$('lyricsInput'),file=input.files[0];input.value='';
    if(!file||mode!=='music')return;
    const own=++revision;
    try{
      if(!/\.txt$/i.test(file.name)||!file.size||file.size>20003)throw Error();
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()).replace(/\r\n?/g,'\n');
      if(own!==revision)return;
      if(!value.trim()||value.length>5000||value.includes('\0'))throw Error();
      if(lyrics.value&&lyrics.value!==value&&!window.confirm(words()[12]))return;
      $('musicType').value='song';$('musicType').dispatchEvent(new Event('change'));
      lyrics.value=value;lyrics.dispatchEvent(new Event('input',{bubbles:true}));
      notice=13;lyrics.scrollIntoView({block:'center'});
    }catch{if(own!==revision)return;notice=11;}
    render();
  };
  remove.onclick=()=>{
    if(!window.confirm(words()[mode==='music'?14:17]))return;
    drop(mode);notice=null;render();
  };
  function clear(){
    revision++;notice=null;
    const s=session;session=null;
    if(s){clearInterval(s.timer);if(s.running)try{s.rec.stop();}catch{}stopStream(s.stream);}
    drop('music');drop('video');render();
  }
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{
    if(previous!==mode){
      revision++;stop();clips[previous]?.player.pause();notice=null;previous=mode;
    }
    render();
  }));
  document.addEventListener('play',e=>{
    if(!e.target.matches?.('audio,video'))return;
    if(session)stop();
    document.querySelectorAll('audio,video').forEach(p=>{if(p!==e.target)p.pause();});
  },true);
  $('lang').addEventListener('change',render);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',clear);
  window.creatorDevice={clear,recording:()=>!!session};
  render();
})();
