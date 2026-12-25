(()=>{
  const labels={
    uk:['Обкладинка пісні','Вибрати фото','Без фото','Назва пісні','Виконавець','Положення фото','Зберегти JPG','Фото залишається на пристрої. Збережи обкладинку до закриття сторінки.','Вибери фото до 15 МБ. Спробуй JPG або PNG.','Не вдалося зберегти. Спробуй ще раз.'],
    en:['Song cover','Choose photo','No photo','Song title','Artist','Photo position','Save JPG','Photo stays on your device. Save before leaving.','Choose a photo up to 15 MB. Try JPG or PNG.','Could not save. Please retry.'],
    de:['Songcover','Foto wählen','Ohne Foto','Songtitel','Interpret','Foto verschieben','JPG speichern','Foto bleibt auf dem Gerät. Vor dem Schließen speichern.','Foto bis 15 MB wählen. JPG oder PNG versuchen.','Speichern fehlgeschlagen. Erneut versuchen.'],
    pl:['Okładka utworu','Wybierz zdjęcie','Bez zdjęcia','Tytuł','Wykonawca','Pozycja zdjęcia','Zapisz JPG','Zdjęcie pozostaje na urządzeniu. Zapisz przed wyjściem.','Wybierz zdjęcie do 15 MB. Spróbuj JPG lub PNG.','Błąd zapisu. Spróbuj ponownie.'],
    es:['Portada','Elegir foto','Sin foto','Título','Artista','Posición','Guardar JPG','La foto queda en tu dispositivo. Guarda antes de salir.','Elige una foto de hasta 15 MB. Prueba JPG o PNG.','No se pudo guardar. Inténtalo de nuevo.'],
    fr:['Pochette','Choisir une photo','Sans photo','Titre','Artiste','Position','Enregistrer JPG','La photo reste sur ton appareil. Sauvegarde avant de quitter.','Choisis une photo de 15 Mo maximum. Essaie JPG ou PNG.','Échec de l’enregistrement. Réessaie.']
  };
  const words=()=>labels[currentLang()]||labels.en;
  const panel=$('coverEditor'),canvas=$('coverCanvas'),file=$('coverFile'),pan=$('coverPan');
  const title=$('coverSong'),artist=$('coverArtist'),status=$('coverStatus'),save=$('coverExport');
  let photo=null,version=0,pending=false;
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
    save.textContent+=' · 1500 × 1500';
    save.disabled=pending;
    $('coverReset').hidden=!photo;
    $('coverPanRow').hidden=!photo||photo.naturalWidth===photo.naturalHeight;
    draw();
  }
  function reset(){
    version++;pending=false;photo=null;file.value='';pan.value='50';status.textContent='';render();
  }
  $('coverPick').onclick=()=>file.click();
  $('coverReset').onclick=reset;
  file.onchange=async()=>{
    const source=file.files[0];file.value='';
    if(!source)return;
    const own=++version;
    pending=true;status.textContent='';save.disabled=true;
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
  save.onclick=()=>{
    if(pending||panel.hidden||!panel.open)return;
    try{
      draw();
      const a=document.createElement('a');
      a.download='kreator-cover.jpg';a.href=canvas.toDataURL('image/jpeg',.94);
      if(!a.href.startsWith('data:image/jpeg'))throw Error();
      document.body.append(a);a.click();a.remove();
    }catch{status.textContent=words()[9];}
  };
  for(const el of [title,artist,pan])el.oninput=draw;
  panel.ontoggle=draw;
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',render));
  $('lang').addEventListener('change',render);
  window.creatorCover={clear(){panel.open=false;title.value=artist.value='';reset();canvas.width=canvas.width;}};
  render();
})();
