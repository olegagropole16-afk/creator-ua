// A free, local prompt starter. No generation, persistence, or network calls.
(()=>{
  const $=id=>document.getElementById(id);
  const copy={
    uk:{ui:["Готові шаблони","Твоя сфера","Дописи","Reels","Реклама","Додає завдання без запуску AI. Можна доповнити контекстом бренду.","Завдання додано. Уточни деталі та створи текст.","Завдання перевищить 4000 символів. Скороти його.","Цей шаблон уже додано."],
      areas:["Будь-який бізнес","Салон краси та перукар","Кафе та ресторани","Магазин","Місцеві послуги","Блогер","Музикант та артист"],
      focus:["переваги для клієнта і його потреби","послуги, догляд, запис і реальні результати","атмосфера, меню, смаки та привід завітати","переваги товару, застосування та вибір","зручність, довіра і вирішення проблеми клієнта","цікава історія, корисна порада і розмова з аудиторією","творчість, історія релізу або події та зв'язок зі слухачами"],
      tasks:["Напиши допис для соцмереж: гачок, короткий текст, запитання або заклик до дії та 3–5 доречних хештегів.","Напиши сценарій Reels до 30 секунд: гачок, три прості кадри, текст для екрана і фінальний заклик.","Напиши рекламний текст: заголовок, користь, пропозиція і ясний заклик до дії."],
      prefix:"Сфера",emphasis:"Зосередься на",rule:"Використовуй тільки надані факти. Не вигадуй ціни, відгуки, знижки чи гарантії. Якщо даних бракує, познач місця для уточнення."},
    en:{ui:["Ready-made templates","Your industry","Posts","Reels","Ads","Adds a prompt without running AI. You can add brand context.","Prompt added. Edit the details and create text.","Prompt would exceed 4,000 characters. Shorten it first.","This template is already added."],
      areas:["Any business","Beauty and hair salons","Cafés and restaurants","Retail shop","Local services","Blogger","Musician or artist"],
      focus:["customer needs and benefits","services, care, bookings and real results","ambience, menu, flavors and reasons to visit","product benefits, uses and choices","convenience, trust and solving a customer's problem","a good story, useful advice and audience engagement","creative work, a release or event story and connection with listeners"],
      tasks:["Write a social media post: hook, short copy, question or call to action, and 3–5 relevant hashtags.","Write a Reels script up to 30 seconds: hook, three simple shots, on-screen text and closing call to action.","Write an ad: headline, benefit, offer and clear call to action."],prefix:"Industry",emphasis:"Focus on",rule:"Use supplied facts only. Do not invent prices, testimonials, discounts or guarantees. Mark missing details for clarification."},
    pl:{ui:["Gotowe szablony","Twoja branża","Posty","Reels","Reklamy","Dodaje polecenie bez uruchamiania AI. Możesz dodać kontekst marki.","Polecenie dodane. Uzupełnij szczegóły i utwórz tekst.","Polecenie przekroczy 4000 znaków. Skróć je.","Ten szablon został już dodany."],
      areas:["Dowolna firma","Salon urody i fryzjer","Kawiarnie i restauracje","Sklep","Usługi lokalne","Bloger","Muzyk lub artysta"],
      focus:["potrzebach i korzyściach klienta","usługach, pielęgnacji, rezerwacji i prawdziwych efektach","atmosferze, menu, smakach i powodach do odwiedzin","zaletach produktu, zastosowaniach i wyborze","wygodzie, zaufaniu i rozwiązaniu problemu klienta","ciekawej historii, praktycznych poradach i kontakcie z odbiorcami","twórczości, historii wydania lub wydarzenia i kontakcie ze słuchaczami"],
      tasks:["Napisz post: przyciągający początek, krótki tekst, pytanie lub wezwanie do działania oraz 3–5 pasujących hashtagów.","Napisz scenariusz Reels do 30 sekund: haczyk, trzy proste ujęcia, tekst na ekranie i końcowe wezwanie do działania.","Napisz reklamę: nagłówek, korzyść, oferta i jasne wezwanie do działania."],prefix:"Branża",emphasis:"Skup się na",rule:"Korzystaj tylko z podanych faktów. Nie wymyślaj cen, opinii, rabatów ani gwarancji. Zaznacz brakujące dane."},
    es:{ui:["Plantillas listas","Tu sector","Publicaciones","Reels","Anuncios","Añade una solicitud sin ejecutar la IA. Puedes añadir el contexto de marca.","Solicitud añadida. Edita los detalles y crea el texto.","La solicitud superaría los 4000 caracteres. Acórtala.","Esta plantilla ya está añadida."],
      areas:["Cualquier negocio","Belleza y peluquería","Cafeterías y restaurantes","Tienda","Servicios locales","Bloguero","Músico o artista"],
      focus:["las necesidades y ventajas para el cliente","servicios, cuidado, reservas y resultados reales","ambiente, menú, sabores y motivos para visitar","ventajas, usos y opciones del producto","comodidad, confianza y solución del problema del cliente","una historia, consejos útiles y conexión con la audiencia","la obra creativa, la historia de un estreno o evento y la conexión con los oyentes"],
      tasks:["Escribe una publicación para redes: gancho, texto breve, pregunta o llamada a la acción y 3–5 hashtags relevantes.","Escribe un guion de Reels de hasta 30 segundos: gancho, tres planos sencillos, texto en pantalla y llamada a la acción final.","Escribe un anuncio: titular, beneficio, oferta y llamada a la acción clara."],prefix:"Sector",emphasis:"Céntrate en",rule:"Usa solo los datos facilitados. No inventes precios, reseñas, descuentos ni garantías. Señala los datos que faltan."},
    de:{ui:["Fertige Vorlagen","Deine Branche","Beiträge","Reels","Werbung","Fügt eine Anfrage ohne KI-Aufruf ein. Markenkontext kann ergänzt werden.","Anfrage eingefügt. Details ergänzen und Text erstellen.","Die Anfrage würde 4000 Zeichen überschreiten. Kürze sie.","Diese Vorlage wurde bereits hinzugefügt."],
      areas:["Jedes Unternehmen","Beauty und Friseursalon","Cafés und Restaurants","Geschäft","Lokale Dienstleistungen","Blogger","Musiker oder Künstler"],
      focus:["Kundenbedürfnisse und Vorteile","Leistungen, Pflege, Termine und echte Ergebnisse","Atmosphäre, Speisekarte, Geschmack und Besuchsanlässe","Produktvorteile, Verwendung und Auswahl","Komfort, Vertrauen und die Lösung des Kundenproblems","eine gute Geschichte, nützliche Tipps und Austausch mit dem Publikum","kreative Arbeit, die Geschichte einer Veröffentlichung oder Veranstaltung und den Kontakt zu Hörern"],
      tasks:["Schreibe einen Social-Media-Beitrag: Einstieg, kurzer Text, Frage oder Handlungsaufforderung und 3–5 passende Hashtags.","Schreibe ein Reels-Drehbuch bis 30 Sekunden: Einstieg, drei einfache Einstellungen, Bildschirmtext und abschließende Handlungsaufforderung.","Schreibe eine Anzeige: Überschrift, Nutzen, Angebot und klare Handlungsaufforderung."],prefix:"Branche",emphasis:"Konzentriere dich auf",rule:"Verwende nur angegebene Fakten. Erfinde keine Preise, Bewertungen, Rabatte oder Garantien. Kennzeichne fehlende Angaben."},
    fr:{ui:["Modèles prêts à l'emploi","Ton secteur","Publications","Reels","Publicités","Ajoute une demande sans lancer l'IA. Le contexte de marque peut être ajouté.","Demande ajoutée. Précise les détails et crée le texte.","La demande dépasserait 4000 caractères. Raccourcis-la.","Ce modèle est déjà ajouté."],
      areas:["Toute entreprise","Beauté et coiffure","Cafés et restaurants","Boutique","Services locaux","Blogueur","Musicien ou artiste"],
      focus:["les besoins et avantages pour le client","les prestations, les soins, les réservations et les résultats réels","l'ambiance, le menu, les saveurs et les raisons de venir","les avantages, les usages et les choix de produits","la commodité, la confiance et la résolution du problème du client","une histoire, des conseils utiles et le lien avec le public","la création, l'histoire d'une sortie ou d'un événement et le lien avec les auditeurs"],
      tasks:["Rédige une publication sociale : accroche, texte court, question ou appel à l'action et 3 à 5 hashtags pertinents.","Rédige un scénario Reels de 30 secondes maximum : accroche, trois plans simples, texte à l'écran et appel à l'action final.","Rédige une publicité : titre, avantage, offre et appel à l'action clair."],prefix:"Secteur",emphasis:"Mets l'accent sur",rule:"Utilise uniquement les faits fournis. N'invente pas de prix, d'avis, de remises ni de garanties. Indique les informations manquantes."}
  };
  const locale=()=>copy[document.documentElement.lang]||copy.en;
  const ids=["templateTitle","templateLabel","templatePost","templateReels","templateAd","templateHint"];
  const select=$("templateCategory");
  const keys=["general","beauty","food","shop","services","creator","artist"];
  let status=null;
  const setStatus=i=>{$("templateStatus").textContent=i===null?"":locale().ui[i];status=i;};
  function render(){const c=locale();ids.forEach((id,i)=>$(id).textContent=c.ui[i]);Array.from(select.options).forEach((option,i)=>option.textContent=c.areas[i]);setStatus(status);}
  function insert(task){
    const c=locale(),i=keys.indexOf(select.value);if(i<0)return;
    const part=[c.tasks[task],c.prefix+": "+c.areas[i]+".",c.emphasis+": "+c.focus[i]+".",c.rule].join("\n");
    const prompt=$("prompt"),old=prompt.value;
    if(old===part||old.endsWith("\n\n"+part)){setStatus(8);return;}
    const next=old.trim()?old.trimEnd()+"\n\n"+part:part;
    if(next.length>4000){setStatus(7);return;}
    // These templates produce text, not video, music or images.
    document.querySelector('[data-mode="social"]')?.click();
    prompt.value=next;prompt.focus();setStatus(6);
  }
  ["templatePost","templateReels","templateAd"].forEach((id,i)=>$(id).addEventListener("click",()=>insert(i)));
  select.addEventListener("change",()=>setStatus(null));
  $("lang").addEventListener("change",render);
  render();$("contentTemplates").hidden=false;
})();
