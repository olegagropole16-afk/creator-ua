// Device-only photo crop and JPG export. Never use the AI attachment or network.
(()=>{
  "use strict";
  const sizes={square:[1080,1080],portrait:[1080,1350],story:[1080,1920],wide:[1920,1080]};
  const copy={
    uk:['Фото для соцмереж','Вибрати фото','Прибрати фото','Формат','Квадратний допис · 1:1','Вертикальний допис · 4:5','Stories / Reels · 9:16','Широкий кадр · 16:9','Положення фото','Зберегти JPG','Фото обробляється на пристрої, без AI та кредитів. Збережи до закриття сторінки.','Обери фото до 15 МБ. Якщо формат не відкривається, спробуй JPG або PNG.','Готуємо фото…','Готуємо JPG…','Поділитися / зберегти у Фото','Завантажити JPG','Готово! Утримуй зображення пальцем або завантаж JPG.','Готово! Вибери «Зберегти зображення» у меню поширення або утримуй фото пальцем.','Не вдалося зберегти фото. Спробуй ще раз.','Не вдалося відкрити меню. Утримуй фото пальцем або завантаж JPG.'],
    en:['Photo for social media','Choose photo','Remove photo','Format','Square post · 1:1','Portrait post · 4:5','Stories / Reels · 9:16','Wide frame · 16:9','Photo position','Save JPG','Processed on your device, without AI or credits. Save before leaving.','Choose a photo up to 15 MB. Try JPG or PNG if it fails.','Preparing photo…','Preparing JPG…','Share / save to photos','Download JPG','Ready! Press and hold the image or download the JPG.','Ready! Choose Save Image in the sharing menu or press and hold the photo.','Could not save the photo. Try again.','Could not open sharing. Press and hold the photo or download the JPG.'],
    pl:['Zdjęcie do mediów społecznościowych','Wybierz zdjęcie','Usuń zdjęcie','Format','Kwadratowy post · 1:1','Pionowy post · 4:5','Stories / Reels · 9:16','Szeroki kadr · 16:9','Pozycja zdjęcia','Zapisz JPG','Obróbka na urządzeniu, bez AI i kredytów. Zapisz przed wyjściem.','Wybierz zdjęcie do 15 MB. Spróbuj JPG lub PNG.','Przygotowywanie zdjęcia…','Przygotowywanie JPG…','Udostępnij / zapisz w zdjęciach','Pobierz JPG','Gotowe! Przytrzymaj zdjęcie lub pobierz JPG.','Gotowe! Wybierz Zapisz obraz w menu udostępniania lub przytrzymaj zdjęcie.','Nie udało się zapisać. Spróbuj ponownie.','Nie udało się udostępnić. Przytrzymaj zdjęcie lub pobierz JPG.'],
    de:['Foto für soziale Medien','Foto wählen','Foto entfernen','Format','Quadratischer Beitrag · 1:1','Hochformat-Beitrag · 4:5','Stories / Reels · 9:16','Breitbild · 16:9','Fotoposition','JPG speichern','Lokal verarbeitet, ohne KI oder Credits. Vor dem Schließen speichern.','Foto bis 15 MB wählen. JPG oder PNG versuchen.','Foto wird vorbereitet…','JPG wird vorbereitet…','Teilen / in Fotos sichern','JPG herunterladen','Fertig! Bild gedrückt halten oder JPG herunterladen.','Fertig! Bild sichern im Teilen-Menü wählen oder Foto gedrückt halten.','Speichern fehlgeschlagen. Erneut versuchen.','Teilen fehlgeschlagen. Foto gedrückt halten oder JPG herunterladen.'],
    es:['Foto para redes sociales','Elegir foto','Quitar foto','Formato','Publicación cuadrada · 1:1','Publicación vertical · 4:5','Stories / Reels · 9:16','Formato panorámico · 16:9','Posición de foto','Guardar JPG','Se procesa en tu dispositivo, sin IA ni créditos. Guarda antes de salir.','Elige una foto de hasta 15 MB. Prueba JPG o PNG.','Preparando foto…','Preparando JPG…','Compartir / guardar en Fotos','Descargar JPG','¡Listo! Mantén pulsada la imagen o descarga el JPG.','¡Listo! Elige Guardar imagen en el menú de compartir o mantén pulsada la foto.','No se pudo guardar. Inténtalo de nuevo.','No se pudo compartir. Mantén pulsada la foto o descarga el JPG.'],
    fr:['Photo pour les réseaux sociaux','Choisir une photo','Retirer la photo','Format','Publication carrée · 1:1','Publication verticale · 4:5','Stories / Reels · 9:16','Format large · 16:9','Position de la photo','Enregistrer JPG','Traitement sur ton appareil, sans IA ni crédits. Sauvegarde avant de quitter.','Choisis une photo de 15 Mo maximum. Essaie JPG ou PNG.','Préparation de la photo…','Préparation du JPG…','Partager / enregistrer dans Photos','Télécharger le JPG','Prêt ! Appuie longuement sur l’image ou télécharge le JPG.','Prêt ! Choisis Enregistrer l’image dans le menu de partage ou appuie longuement sur la photo.','Échec de l’enregistrement. Réessaie.','Partage impossible. Appuie longuement sur la photo ou télécharge le JPG.']
  };
  const w=()=>copy[currentLang()]||copy.en;
  const panel=$('photoFormat'),input=$('photoFormatFile'),format=$('photoFormatSize'),pan=$('photoFormatPan'),canvas=$('photoFormatCanvas');
  const preview=$('photoFormatImage'),save=$('photoFormatSave'),download=$('photoFormatDownload'),share=$('photoFormatShare'),status=$('photoFormatStatus');
  let photo=null,sourceVersion=0,exportVersion=0,loading=false,encoding=false,url=null,outFile=null,note=null;
  const selected=()=>sizes[format.value]||sizes.square;
  const filename=()=> 'kreator-photo-'+(sizes[format.value]?format.value:'square')+'.jpg';
  function canShare(){
    try{return !!(outFile&&navigator.share&&navigator.canShare?.({files:[outFile]}));}
    catch{return false;}
  }
  function render(){
    const t=w(),[width,height]=selected(),ready=!!url;
    panel.hidden=mode!=='image';
    ['Title','Pick','Remove','Label','Square','Portrait','Story','Wide','PanLabel'].forEach((key,i)=>$('photoFormat'+key).textContent=t[i]);
    $('photoFormatHint').textContent=t[10];
    $('photoFormatRemove').hidden=!photo&&!loading;
    $('photoFormatControls').hidden=!photo;
    $('photoFormatPanRow').hidden=!photo||Math.abs(photo.naturalWidth/photo.naturalHeight-width/height)<.001;
    save.hidden=ready;save.disabled=loading||encoding||!photo;
    save.textContent=encoding?t[13]:t[9]+' · '+width+' × '+height;
    canvas.hidden=ready;preview.hidden=!ready;$('photoFormatActions').hidden=!ready;
    share.hidden=!canShare();share.textContent=t[14];download.textContent=t[15];
    status.textContent=note===null?'':t[note];
  }
  function releaseExport(){
    exportVersion++;encoding=false;outFile=null;
    preview.removeAttribute('src');download.removeAttribute('href');
    if(url)URL.revokeObjectURL(url);
    url=null;note=null;
  }
  function draw(){
    if(!photo||panel.hidden||!panel.open)return;
    const [width,height]=selected(),sw=photo.naturalWidth,sh=photo.naturalHeight;
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    const scale=Math.max(width/sw,height/sh),cw=Math.min(sw,width/scale),ch=Math.min(sh,height/scale);
    const p=Math.max(0,Math.min(1,Number(pan.value)/100||0)),c=canvas.getContext('2d');
    c.fillStyle='#fff';c.fillRect(0,0,width,height);
    c.drawImage(photo,(sw-cw)*p,(sh-ch)*p,cw,ch,0,0,width,height);
    canvas.setAttribute('aria-label',w()[0]+' · '+width+' × '+height);
  }
  function update(){
    releaseExport();draw();render();
  }
  function remove(){
    sourceVersion++;loading=false;photo=null;input.value='';pan.value='50';
    releaseExport();canvas.width=canvas.height=1;render();
  }
  $('photoFormatPick').onclick=()=>input.click();
  $('photoFormatRemove').onclick=remove;
  input.onchange=async()=>{
    const file=input.files[0];input.value='';
    if(!file||mode!=='image')return;
    remove();
    const own=sourceVersion;loading=true;note=12;render();
    let sourceUrl;
    try{
      if(!file.size||file.size>15*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error();
      sourceUrl=URL.createObjectURL(file);
      const img=new Image();img.src=sourceUrl;
      await img.decode();
      if(own!==sourceVersion)return;
      const iw=img.naturalWidth,ih=img.naturalHeight;
      if(!iw||!ih||iw*ih>60000000)throw Error();
      photo=img;note=null;
    }catch{if(own===sourceVersion)note=11;}
    finally{if(sourceUrl)URL.revokeObjectURL(sourceUrl);if(own===sourceVersion){loading=false;draw();render();}}
  };
  format.onchange=()=>{pan.value='50';update();};
  pan.oninput=update;
  const encode=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('encode timeout')),15000);
    try{canvas.toBlob(blob=>{clearTimeout(timer);resolve(blob);},'image/jpeg',.92);}
    catch(error){clearTimeout(timer);reject(error);}
  });
  save.onclick=async()=>{
    if(panel.hidden||!panel.open||!photo||loading||encoding||url)return;
    const own=++exportVersion;encoding=true;note=null;render();
    try{
      draw();const blob=await encode();
      if(own!==exportVersion)return;
      if(!blob||!blob.size||blob.type!=='image/jpeg')throw Error();
      if(typeof File==='function')outFile=new File([blob],filename(),{type:'image/jpeg'});
      url=URL.createObjectURL(blob);preview.src=url;preview.alt=canvas.getAttribute('aria-label');download.href=url;download.download=filename();
      note=canShare()?17:16;
    }catch{if(own===exportVersion)note=18;}
    finally{if(own===exportVersion){encoding=false;render();}}
  };
  share.onclick=async()=>{
    if(!canShare())return;
    const own=exportVersion;
    try{await navigator.share({files:[outFile]});}
    catch(error){if(own===exportVersion&&error?.name!=='AbortError'){note=19;render();}}
  };
  panel.ontoggle=()=>{if(panel.open)draw();else releaseExport();render();};
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{if(mode!=='image')releaseExport();render();draw();}));
  $('lang').addEventListener('change',()=>{render();draw();});
  $('clearoutput').addEventListener('click',remove);
  window.addEventListener('pagehide',remove);
  window.creatorPhotoFormat={clear(){panel.open=false;remove();}};
  render();
})();
