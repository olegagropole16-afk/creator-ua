(()=>{
  const labels={
    uk:['Мої треки','Оновити список','Завантаження…','Тут з’являться готові треки.','Не вдалося завантажити. Спробуй ще раз.','Відкрити','Завантажити','Трек'],
    en:['My tracks','Refresh list','Loading…','Finished tracks will appear here.','Could not load. Try again.','Open','Download','Track'],
    pl:['Moje utwory','Odśwież listę','Wczytywanie…','Tutaj pojawią się gotowe utwory.','Nie udało się wczytać. Spróbuj ponownie.','Otwórz','Pobierz','Utwór'],
    es:['Mis pistas','Actualizar lista','Cargando…','Tus pistas terminadas aparecerán aquí.','Error al cargar. Vuelve a intentarlo.','Abrir','Descargar','Pista'],
    de:['Meine Tracks','Liste aktualisieren','Wird geladen…','Hier erscheinen fertige Tracks.','Laden fehlgeschlagen. Erneut versuchen.','Öffnen','Herunterladen','Track'],
    fr:['Mes morceaux','Actualiser','Chargement…','Tes morceaux terminés apparaîtront ici.','Échec du chargement. Réessaie.','Ouvrir','Télécharger','Morceau']
  };
  const shareLabels={
    uk:['Поділитися','Завантаж файл і поділися ним із пристрою.'],
    en:['Share','Download the file and share it from your device.'],
    pl:['Udostępnij','Pobierz plik i udostępnij go z urządzenia.'],
    es:['Compartir','Descarga el archivo y compártelo desde tu dispositivo.'],
    de:['Teilen','Lade die Datei herunter und teile sie auf deinem Gerät.'],
    fr:['Partager','Télécharge le fichier et partage-le depuis ton appareil.']
  };
  let shareButton=null;
  function addShare(card,blob,active){
    try{
      if(!navigator.share||!navigator.canShare)return;
      const file=new File([blob],link.download,{type:blob.type});
      const data={files:[file]};
      if(!navigator.canShare(data))return;
      const labels=shareLabels[account.lang]||shareLabels.en;
      const button=document.createElement('button');
      button.type='button';button.textContent=labels[0];
      button.onclick=async()=>{
        if(!active()||button.disabled)return;
        button.disabled=true;status.textContent='';
        try{await navigator.share(data);}
        catch(error){if(active()&&error?.name!=='AbortError')status.textContent=labels[1];}
        finally{button.disabled=false;}
      };
      shareButton=button;card.append(button);
    }catch{/* Download remains available on unsupported browsers. */}
  }
  const el=id=>document.getElementById(id);
  const panel=el('myTracks'),list=el('trackList'),status=el('tracksStatus');
  let account=null,controller=null,player=null,link=null,src=null,w=labels.uk;
  function stop(){
    if(shareButton){shareButton.remove();shareButton=null;}
    if(player){player.pause();player.removeAttribute('src');player.load();player.remove();player=null;}
    if(link){link.remove();link=null;}
    if(src){URL.revokeObjectURL(src);src=null;}
  }
  function cancel(){
    controller?.abort();controller=null;stop();status.textContent='';
  }
  function reset(){
    cancel();account=null;list.replaceChildren();panel.open=false;panel.hidden=true;
  }
  function connect(lang,id,token){
    reset();w=labels[lang]||labels.en;account={id,token,lang};
    el('tracksTitle').textContent=w[0];el('tracksRefresh').textContent=w[1];panel.hidden=false;
  }
  async function load(track,format,card){
    if(!account||!panel.open)return;
    cancel();
    const session=account,request=controller=new AbortController();
    const active=()=>session===account&&controller===request&&panel.open;
    status.textContent=w[2];
    try{
      const token=await session.token();
      if(!active()||!token)throw Error();
      const path=track?'/'+track.id+'.'+format.format:'';
      const response=await fetch('/api/v1/tracks'+path,{cache:'no-store',redirect:'error',signal:request.signal,
        headers:{Authorization:'Bearer '+token,'X-Track-Owner':session.id}});
      if(!active()||!response.ok)throw Error();
      if(!track){
        const data=await response.json();
        if(!active()||data.userId!==session.id||!Array.isArray(data.tracks))throw Error();
        const cards=data.tracks.map(build);
        list.replaceChildren(...cards);status.textContent=cards.length?'':w[3];return;
      }
      const blob=await response.blob();
      if(!active()||blob.size!==format.bytes||blob.type!==(format.format==='mp3'?'audio/mpeg':'audio/wav'))throw Error();
      src=URL.createObjectURL(blob);
      player=document.createElement('audio');player.controls=true;player.preload='metadata';player.src=src;
      player.setAttribute('aria-label',card.firstChild.textContent+' '+format.format.toUpperCase());
      link=document.createElement('a');link.href=src;link.download='kreator-'+track.id+'.'+format.format;
      link.textContent=w[6]+' '+format.format.toUpperCase();card.append(player,link);addShare(card,blob,active);
      status.textContent='';player.scrollIntoView?.({block:'nearest'});
    }catch{if(active())status.textContent=w[4];}
  }
  function build(track){
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(track.id)||!Array.isArray(track.formats)||!track.formats.length)throw Error();
    const card=document.createElement('article'),title=document.createElement('strong'),buttons=document.createElement('div');
    title.textContent=w[7]+' · '+track.created+' UTC · '+track.id.slice(0,6);
    buttons.className='formats';
    for(const f of track.formats){
      if(!['mp3','wav'].includes(f.format)||!Number.isSafeInteger(f.bytes)||f.bytes<=0)throw Error();
      const b=document.createElement('button');b.type='button';
      b.textContent=w[5]+' '+f.format.toUpperCase()+' · '+(f.bytes/1048576).toFixed(1)+' MB';
      b.onclick=()=>load(track,f,card);buttons.append(b);
    }
    card.append(title,buttons);return card;
  }
  panel.ontoggle=()=>{if(panel.open)load();else{cancel();list.replaceChildren();}};
  el('tracksRefresh').onclick=()=>load();
  window.creatorTracks={reset,connect};
})();
