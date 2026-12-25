(()=>{
  const labels={
    uk:['Обкладинка пісні','Вибрати фото','Без фото','Назва пісні','Виконавець','Положення фото','Зберегти JPG','Фото залишається на пристрої. Збережи обкладинку до закриття сторінки.','Вибери фото до 15 МБ. Спробуй JPG або PNG.','Не вдалося зберегти. Спробуй ще раз.'],
    en:['Song cover','Choose photo','No photo','Song title','Artist','Photo position','Save JPG','Photo stays on your device. Save before leaving.','Choose a photo up to 15 MB. Try JPG or PNG.','Could not save. Please retry.'],
    de:['Songcover','Foto wählen','Ohne Foto','Songtitel','Interpret','Foto verschieben','JPG speichern','Foto bleibt auf dem Gerät. Vor dem Schließen speichern.','Foto bis 15 MB wählen. JPG oder PNG versuchen.','Speichern fehlgeschlagen. Erneut versuchen.'],
    pl:['Okładka utworu','Wybierz zdjęcie','Bez zdjęcia','Tytuł','Wykonawca','Pozycja zdjęcia','Zapisz JPG','Zdjęcie pozostaje na urządzeniu. Zapisz przed wyjściem.','Wybierz zdjęcie do 15 MB. Spróbuj JPG lub PNG.','Błąd zapisu. Spróbuj ponownie.'],
    es:['Portada','Elegir foto','Sin foto','Título','Artista','Posición','Guardar JPG','La foto queda en tu dispositivo. Guarda antes de salir.','Elige una foto de hasta 15 MB. Prueba JPG o PNG.','No se pudo guardar. Inténtalo de nuevo.'],
    fr:['Pochette','Choisir une photo','Sans photo','Titre','Artiste','Position','Enregistrer JPG','La photo reste sur ton appareil. Sauvegarde avant de quitter.','Choisis une photo de 15 Mo maximum. Essaie JPG ou PNG.','Échec de l’enregistrement. Réessaie.']
  };
  const exportLabels={
    uk:['Готуємо JPG…','Поділитися / зберегти у Фото','Завантажити JPG','Готово! На iPhone натисни «Поділитися / зберегти у Фото» та вибери «Зберегти зображення» або утримуй зображення пальцем.','Готово! Утримуй зображення пальцем, щоб зберегти його, або завантаж JPG.','Не вдалося відкрити меню. Утримуй зображення пальцем або завантаж JPG.'],
    en:['Preparing JPG…','Share / save to photos','Download JPG','Ready! On iPhone, tap Share / save to photos, then Save Image, or press and hold the image.','Ready! Press and hold the image to save it, or download the JPG.','Could not open sharing. Press and hold the image or download the JPG.'],
    de:['JPG wird vorbereitet…','Teilen / in Fotos sichern','JPG herunterladen','Fertig! Auf dem iPhone Teilen und Bild sichern wählen oder das Bild gedrückt halten.','Fertig! Bild gedrückt halten oder JPG herunterladen.','Teilen fehlgeschlagen. Bild gedrückt halten oder JPG herunterladen.'],
    pl:['Przygotowywanie JPG…','Udostępnij / zapisz w zdjęciach','Pobierz JPG','Gotowe! Na iPhonie wybierz udostępnianie i zapisz obraz lub przytrzymaj obraz.','Gotowe! Przytrzymaj obraz lub pobierz JPG.','Nie udało się udostępnić. Przytrzymaj obraz lub pobierz JPG.'],
    es:['Preparando JPG…','Compartir / guardar en Fotos','Descargar JPG','¡Listo! En iPhone, comparte y elige Guardar imagen, o mantén pulsada la imagen.','¡Listo! Mantén pulsada la imagen o descarga el JPG.','No se pudo compartir. Mantén pulsada la imagen o descarga el JPG.'],
    fr:['Préparation du JPG…','Partager / enregistrer dans Photos','Télécharger le JPG','Prêt ! Sur iPhone, partage puis enregistre l’image, ou appuie longuement sur l’image.','Prêt ! Appuie longuement sur l’image ou télécharge le JPG.','Partage impossible. Appuie longuement sur l’image ou télécharge le JPG.']
  };
  const words=()=>labels[currentLang()]||labels.en;
  const exportWords=()=>exportLabels[currentLang()]||exportLabels.en;
  const panel=$('coverEditor'),canvas=$('coverCanvas'),file=$('coverFile'),pan=$('coverPan');
  const title=$('coverSong'),artist=$('coverArtist'),status=$('coverStatus'),save=$('coverExport');
  const preview=$('coverImage'),actions=$('coverActions'),download=$('coverDownload'),share=$('coverShare');
  let photo=null,version=0,pending=false,exportVersion=0,encoding=false,exportUrl=null,exportFile=null;
  function canShareFile(){
    try{return !!(exportFile&&navigator.share&&navigator.canShare?.({files:[exportFile]}));}
    catch{return false;}
  }
  function renderExport(){
    const w=exportWords(),ready=!!exportUrl,canShare=canShareFile();
    save.disabled=pending||encoding;
    save.hidden=ready;
    save.textContent=encoding?w[0]:words()[6]+' · 1500 × 1500';
    canvas.hidden=ready;preview.hidden=!ready;actions.hidden=!ready;
    share.hidden=!canShare;share.textContent=w[1];download.textContent=w[2];
  }
  function clearExport(){
    exportVersion++;encoding=false;exportFile=null;
    preview.removeAttribute('src');download.removeAttribute('href');
    if(exportUrl)URL.revokeObjectURL(exportUrl);
    exportUrl=null;status.textContent='';renderExport();
  }
  function refresh(){
    clearExport();draw();
  }
  function draw(){
    if(panel.hidden||!panel.open)return;
    const c=canvas.getContext('2d'),size=canvas.width;
    c.fillStyle='#0b1025';c.fillRect(0,0,size,size);
    if(photo){
      const w=photo.naturalWidth,h=photo.naturalHeight,edge=Math.min(w,h),pos=Number(pan.value)/100;
      c.drawImage(photo,(w-edge)*pos,(h-edge)*pos,edge,edge,0,0,size,size);
    }else{
      const glow=c.createRadialGradient(1040,350,0,1040,350,1320);
      ['#ffc29e','#c054ad','#5430a5','#16266d','#08142e'].forEach((color,i)=>glow.addColorStop(i/4,color));
      c.fillStyle=glow;c.fillRect(0,0,size,size);
      for(let i=0;i<24;i++){
        c.beginPath();c.ellipse(900,600,230+i*39,110+i*13,-0.55,0,Math.PI*2);
        c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;c.stroke();
      }
    }
    const song=title.value.trim(),name=artist.value.trim();
    canvas.setAttribute('aria-label',[words()[0],song,name].filter(Boolean).join(' · '));
    if(!song&&!name)return;
    const shade=c.createLinearGradient(0,500,0,1500);
    shade.addColorStop(0,'rgba(3,5,18,0)');shade.addColorStop(.55,'rgba(3,5,18,.67)');shade.addColorStop(1,'rgba(3,5,18,.95)');
    c.fillStyle=shade;c.fillRect(0,500,size,1000);
    c.fillStyle='white';c.textAlign='left';
    let lines=[],font=154;
    for(;font>=54;font-=4){
      c.font='bold '+font+'px sans-serif';lines=[];
      let line='';
      for(const word of song.split(/\s+/)){
        const next=line?line+' '+word:word;
        if(line&&c.measureText(next).width>1300){lines.push(line);line=word;}else line=next;
      }
      if(line)lines.push(line);
      if(lines.length<=3&&lines.every(l=>c.measureText(l).width<=1300))break;
    }
    const last=name?1260:1380;
    lines.forEach((line,i)=>c.fillText(line,100,last-(lines.length-1-i)*font*1.1,1300));
    if(name){c.font='500 62px sans-serif';c.fillStyle='#e0e7ff';c.fillText(name,102,1390,1296);}
  }
  function render(){
    panel.hidden=mode!=='music';
    const w=words();
    ['Title','Pick','Reset','SongLabel','ArtistLabel','PanLabel','Export','Hint'].forEach((key,i)=>$('cover'+key).textContent=w[i]);
    renderExport();
    $('coverReset').hidden=!photo;
    $('coverPanRow').hidden=!photo||photo.naturalWidth===photo.naturalHeight;
    draw();
  }
  function reset(){
    version++;pending=false;photo=null;file.value='';pan.value='50';clearExport();render();
  }
  $('coverPick').onclick=()=>file.click();
  $('coverReset').onclick=reset;
  file.onchange=async()=>{
    const source=file.files[0];file.value='';
    if(!source)return;
    const own=++version;
    pending=true;clearExport();
    let url;
    try{
      if(!source.size||source.size>15*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(source.type))throw Error();
      const img=new Image();url=URL.createObjectURL(source);img.src=url;
      await img.decode();
      if(own!==version||!img.naturalWidth||!img.naturalHeight)throw Error();
      photo=img;pan.value='50';
    }catch{if(own===version)status.textContent=words()[8];}
    finally{if(url)URL.revokeObjectURL(url);if(own===version){pending=false;render();}}
  };
  // Prepare a real JPEG once, then use a separate user gesture for native sharing.
  // No data-URL download or server request: some embedded iOS browsers hang on those downloads.
  const encode=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('encode timeout')),15000);
    try{canvas.toBlob(blob=>{clearTimeout(timer);resolve(blob);},'image/jpeg',.92);}
    catch(error){clearTimeout(timer);reject(error);}
  });
  save.onclick=async()=>{
    if(pending||encoding||panel.hidden||!panel.open||exportUrl)return;
    const own=++exportVersion;
    encoding=true;status.textContent='';renderExport();
    try{
      draw();
      const blob=await encode();
      if(own!==exportVersion)return;
      if(!blob||!blob.size||blob.type!=='image/jpeg')throw Error();
      if(typeof File==='function')exportFile=new File([blob],'kreator-cover.jpg',{type:'image/jpeg'});
      exportUrl=URL.createObjectURL(blob);
      preview.src=exportUrl;preview.alt=canvas.getAttribute('aria-label')||words()[0];
      download.href=exportUrl;
      status.textContent=exportWords()[canShareFile()?3:4];
    }catch{if(own===exportVersion)status.textContent=words()[9];}
    finally{if(own===exportVersion){encoding=false;renderExport();}}
  };
  share.onclick=async()=>{
    if(!canShareFile())return;
    const own=exportVersion;
    try{await navigator.share({files:[exportFile]});}
    catch(error){if(own===exportVersion&&error.name!=='AbortError')status.textContent=exportWords()[5];}
  };
  for(const el of [title,artist,pan])el.oninput=refresh;
  panel.ontoggle=()=>{if(panel.open)draw();else clearExport();};
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{if(mode!=='music')clearExport();render();}));
  $('lang').addEventListener('change',()=>{render();if(exportUrl)status.textContent=exportWords()[canShareFile()?3:4];});
  window.addEventListener('pagehide',clearExport);
  window.creatorCover={clear(){panel.open=false;title.value=artist.value='';reset();canvas.width=canvas.width;}};
  render();
})();
