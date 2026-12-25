// Play a single user-selected file. Never upload, persist or auto-play it.
(()=>{
  const labels={
    uk:['Прослухати свій трек','MP3 або WAV з пристрою. Файл залишається на пристрої.','Обрати інший трек','↻ Повтор','Закрити','Не вдалося відтворити. Обери інший файл MP3 або WAV.'],
    en:['Play your track','MP3 or WAV. The file stays on your device.','Choose another track','↻ Repeat','Close','Cannot play this file. Choose another MP3 or WAV.'],
    pl:['Posłuchaj swojego utworu','MP3 lub WAV. Plik pozostaje na urządzeniu.','Wybierz inny utwór','↻ Powtarzaj','Zamknij','Nie można odtworzyć pliku. Wybierz inny plik MP3 lub WAV.'],
    es:['Escuchar mi pista','MP3 o WAV. El archivo se queda en tu dispositivo.','Elegir otra pista','↻ Repetir','Cerrar','No se puede reproducir. Elige otro archivo MP3 o WAV.'],
    de:['Eigenen Track abspielen','MP3 oder WAV. Die Datei bleibt auf deinem Gerät.','Anderen Track wählen','↻ Wiederholen','Schließen','Wiedergabe fehlgeschlagen. Wähle eine andere MP3- oder WAV-Datei.'],
    fr:['Écouter mon morceau','MP3 ou WAV. Le fichier reste sur ton appareil.','Choisir un autre morceau','↻ Répéter','Fermer','Lecture impossible. Choisis un autre fichier MP3 ou WAV.']
  };
  const panel=$('localTrack'),pick=$('pickTrack'),file=$('trackFile'),loop=$('loopTrack'),close=$('closeTrack');
  let audio=null,url=null,name='',failed=false;
  function render(){
    const w=labels[currentLang()]||labels.en;
    panel.hidden=mode!=='music';
    pick.textContent=w[audio?2:0];
    $('localTrackHint').textContent=w[1];
    $('localTrackStatus').textContent=failed?w[5]:name;
    $('localTrackActions').hidden=!audio;
    loop.textContent=w[3];loop.setAttribute('aria-pressed',String(!!audio?.loop));
    close.textContent=w[4];
  }
  function clear(error=false){
    if(audio){
      audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();audio.remove();audio=null;
    }
    if(url)URL.revokeObjectURL(url);
    url=null;name='';failed=error;file.value='';render();
  }
  pick.onclick=()=>file.click();
  file.onchange=()=>{
    const selected=file.files[0];
    if(!selected)return;
    clear();
    if(mode!=='music')return;
    if(!selected.size||!/[.](mp3|wav)$/i.test(selected.name))return clear(true);
    try{
      url=URL.createObjectURL(selected);
      name=selected.name;
      const player=audio=document.createElement('audio');
      player.controls=true;player.preload='metadata';player.setAttribute('aria-label',name);
      player.onerror=()=>{if(player===audio)clear(true);};
      player.src=url;
      $('localTrackPlayer').append(player);render();
    }catch{clear(true);}
  };
  loop.onclick=()=>{if(audio){audio.loop=!audio.loop;render();}};
  close.onclick=()=>{clear();pick.focus();};
  document.addEventListener('play',event=>{
    if(!audio)return;
    if(event.target===audio)document.querySelector('#myTracks audio')?.pause();
    else if(event.target.closest?.('#myTracks'))audio.pause();
  },true);
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    if(mode!=='music')clear();else render();
  }));
  $('lang').addEventListener('change',render);
  window.addEventListener('pagehide',()=>clear());
  window.creatorLocalTrack={clear};
  render();
})();
