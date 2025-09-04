// --- START OF FILE script.js ---

// Variável global para armazenar os dados da Bíblia COMPLETA (do biblialivre.json)
let bibleData = null;
// Variável global para armazenar apenas o ARRAY de objetos de livros (slice(1) do biblialivre.json)
let bibleBooksArray = [];
// Variável global para armazenar os dados do Plano Anual (do annual-plan.json)
let annualPlanData = null; // <-- NOVA VARIÁVEL

// Função para carregar o arquivo biblialivre.json
async function loadBibleData() {
    if (bibleData) {
        // Se bibleData já contém o array completo, extrai o array de livros e retorna
        if (Array.isArray(bibleData) && bibleData.length > 1) {
            bibleBooksArray = bibleData.slice(1);
            console.log(`Dados da Bíblia COMPLETA já carregados.`);
            return bibleBooksArray;
        }
         // Se bibleData foi carregado mas não tem a estrutura esperada, força recarregar
         bibleData = null;
         bibleBooksArray = [];
    }
    try {
        const response = await fetch('biblialivre.json'); // Caminho relativo à pasta raiz
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar biblialivre.json: ${response.status} ${response.statusText}`);
        }
        const fullData = await response.json();

        // Verifica se o primeiro item é o metadado e armazena o array de livros
        if (fullData && Array.isArray(fullData) && fullData.length > 1) {
            // Armazena o array completo dos dados em bibleData para acesso posterior (ex: na página de estudo, ou annual-day-reading)
            bibleData = fullData;
            // Armazena apenas o array de livros para uso nos blocos de inicialização que listam livros/capítulos
            bibleBooksArray = fullData.slice(1);
            console.log(`Dados da Bíblia COMPLETA carregados: ${bibleBooksArray.length} livros encontrados.`);
             return bibleBooksArray; // Retorna o array de livros (sem metadados)
        } else {
             throw new Error("Estrutura inesperada no arquivo biblialivre.json.");
        }

    } catch (error) {
        console.error("Erro fatal ao carregar os dados da Bíblia COMPLETA:", error);
        // Exibir mensagem de erro na tela se necessário em qualquer container principal
        const mainContent = document.querySelector('.book-list-container, .chapter-list-container, .bible-text-section, .study-content-container, .anual-grid-container, .annual-day-content-container');
         if (mainContent) {
             mainContent.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar os dados da Bíblia. Verifique o arquivo biblialivre.json e sua estrutura.</p>";
         }
        return null; // Retorna null para indicar falha
    }
}

// --- NOVA Função para carregar o arquivo annual-plan.json ---
async function loadAnnualPlanData() {
    if (annualPlanData) {
        return annualPlanData; // Retorna os dados se já foram carregados
    }
     try {
        const response = await fetch('annual-plan.json'); // <-- Caminho para o NOVO arquivo JSON
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar annual-plan.json: ${response.status} ${response.statusText}`);
        }
        const planData = await response.json();

         // Verifica se é um array e tem dados (pode adicionar mais validações se necess�rio)
         if (planData && Array.isArray(planData) && planData.length > 0) {
             annualPlanData = planData; // Armazena os dados do plano
             console.log(`Dados do Plano Anual carregados: ${annualPlanData.length} dias encontrados.`);
              // Opcional: Verificar se h� 365 dias
              if (annualPlanData.length !== 365) {
                  console.warn(`Atenção: annual-plan.json contém ${annualPlanData.length} dias, o esperado são 365.`);
              }
             return annualPlanData; // Retorna os dados do plano
         } else {
              throw new Error("Estrutura inesperada ou dados vazios no arquivo annual-plan.json.");
         }

     } catch (error) {
         console.error("Erro fatal ao carregar os dados do Plano Anual:", error);
         // Exibir mensagem de erro na tela se necess�rio na p�gina anual ou annual-day-reading
          const anualContainer = document.getElementById('anual-days-grid');
          const annualDayContainer = document.getElementById('annual-day-content');
           if (anualContainer) {
               anualContainer.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar o Plano Anual. Verifique o arquivo annual-plan.json.</p>";
           }
            if (annualDayContainer) { // Se o erro ocorrer na p�gina de leitura do dia anual
                annualDayContainer.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar o Plano Anual necessário para exibir este dia.</p>";
            }
         return null; // Retorna null para indicar falha
     }
}


// Função para formatar tempo (mantida)
 function formatTime(seconds) {
     if (isNaN(seconds) || seconds < 0) return '0:00';
     const minutes = Math.floor(seconds / 60);
     const secs = Math.floor(seconds % 60);
     return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
 }

 // Função auxiliar para limpar o nome do livro para usar como nome de pasta (mantida)
 // Remove espaços, converte para minúsculas e remove diacríticos (acentos, cedilhas)
 function cleanBookNameForFolder(bookName) {
     if (!bookName) return '';
     let cleanedName = bookName.toLowerCase();
     cleanedName = cleanedName.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
     cleanedName = cleanedName.replace(/ /g, '');
     // Opcional: cleanedName = cleanedName.replace(/ /g, '-');
     return cleanedName;
 }


document.addEventListener('DOMContentLoaded', async () => {
    // --- ESTE É O LOCAL CORRETO ---
    // Carrega os dois JSONs em paralelo e espera por ambos
    // bibleArrayData recebe o array de livros (slice(1))
    // annualPlan recebe o array de dias do plano
    const [bibleArrayData, annualPlan] = await Promise.all([
        loadBibleData(),      // Tenta carregar biblialivre.json
        loadAnnualPlanData()  // Tenta carregar annual-plan.json
    ]);

    // --- ESTE É O BLOCO DE VERIFICAÇÃO ---
    // Verifica se algum dos carregamentos falhou (retornou null)
    if (!bibleArrayData || !annualPlan) {
        // Se falhou, exibe mensagens de erro (j� est� configurado nas fun��es load)
        console.error("Um ou mais arquivos de dados essenciais não foram carregados. Inicialização interrompida.");
        // As mensagens de erro espec�ficas j� foram exibidas pelas fun��es de load
        return; // <--- Interrompe a execução do resto do script
    }
    // Se chegou aqui, bibleArrayData cont�m o array de livros, e annualPlan cont�m o array do plano anual.
    // O script pode prosseguir com a inicializa��o das p�ginas.


    // --- Lógica para a Página da Lista de Livros (livros.html) ---
    const bookListContainer = document.querySelector('.book-list-container');

    // Verifica se estamos na página livros.html
    if (bookListContainer) {
        console.log("Inicializando lógica da página de livros...");
        bookListContainer.innerHTML = ''; // Limpa placeholder

        // Itera sobre o array de livros (bibleArrayData) para gerar a lista
        bibleArrayData.forEach(bookInfo => { // bookInfo � um objeto de livro do biblialivre.json
            const bookName = bookInfo.nome;
            const bookId = bookInfo.abrev; // Usamos a abreviação como ID nos parâmetros URL

            const bookLink = document.createElement('a');
            bookLink.href = `chapters.html?book=${bookId}`; // Link para a página de capítulos
            bookLink.classList.add('book-item');

             bookLink.innerHTML = `
                 <div class="book-info">
                     <i class="fas fa-book-open book-icon"></i>
                     <span class="book-name">${bookName}</span>
                 </div>
                 <i class="fas fa-chevron-right arrow-icon"></i>
             `;
            bookListContainer.appendChild(bookLink);
        });
        console.log(`Lista de ${bibleArrayData.length} livros gerada.`);
    }


    // --- Lógica para a Página de Seleção de Capítulos (chapters.html) ---
    const chapterListContainer = document.getElementById('chapter-list');
    const bookNameDisplay = document.getElementById('book-name-display');

    // Verifica se estamos na página chapters.html
    if (chapterListContainer && bookNameDisplay) {
        console.log("Inicializando lógica da página de capítulos...");
        chapterListContainer.innerHTML = ''; // Limpa placeholder
        const params = new URLSearchParams(window.location.search);
        const bookId = params.get('book'); // Pega a abreviação do livro da URL

        // Encontra o objeto do livro no array bibleArrayData
        const bookInfo = bibleArrayData.find(book => book.abrev === bookId);

        if (bookInfo) {
            bookNameDisplay.textContent = bookInfo.nome;
            const chaptersArray = bookInfo.capitulos;

            if (chaptersArray && Array.isArray(chaptersArray)) {
                 chaptersArray.forEach((chapterVerses, index) => {
                     const chapterNumber = index + 1;

                      const chapterLinkElement = document.createElement('a');
                      chapterLinkElement.href = `read-chapter.html?book=${bookId}&chapter=${chapterNumber}`; // Link para read-chapter.html
                      chapterLinkElement.classList.add('chapter-item');

                      chapterLinkElement.innerHTML = `
                          <div class="chapter-info">
                              <i class="fas fa-book-open chapter-icon"></i>
                              <span class="chapter-name">Capítulo ${chapterNumber}</span>
                          </div>
                          <i class="fas fa-chevron-right arrow-icon"></i>
                      `;
                      chapterListContainer.appendChild(chapterLinkElement);
                 });
                 console.log(`Lista de ${chaptersArray.length} capítulos para ${bookInfo.nome} gerada.`);

            } else { /* ... Mensagem de erro de estrutura de capítulos ... */ }
        } else { /* ... Mensagem de erro de livro não encontrado ... */ }
    }


    // --- Lógica para a Página de Leitura de Capítulo (read-chapter.html) ---
    const bibleTextContentDiv = document.getElementById('bible-text-content'); // ID do container do texto
    const headerChapterTitle = document.getElementById('header-chapter-title'); // ID do título no cabeçalho
    const infoBarChapterDisplay = document.getElementById('info-bar-chapter-display'); // ID no info bar
    const audioElement = document.getElementById('bible-audio'); // ID do player de áudio
    const backToChaptersLink = document.getElementById('back-to-chapters'); // ID do link de voltar


    // Verifica se estamos na página read-chapter.html
    if (bibleTextContentDiv && headerChapterTitle && infoBarChapterDisplay && audioElement && backToChaptersLink) {
        console.log("Inicializando lógica da página de leitura de capítulo...");
        bibleTextContentDiv.innerHTML = '';

        const params = new URLSearchParams(window.location.search);
        const bookId = params.get('book'); // Abreviação do livro
        const chapterNumber = parseInt(params.get('chapter')); // Número do capítulo

         // Encontra o objeto do livro no array bibleArrayData
        const bookInfo = bibleArrayData.find(book => book.abrev === bookId);

        // Verifica se o livro e o capítulo existem nos dados carregados
        if (bookInfo && !isNaN(chapterNumber) && chapterNumber > 0 && bookInfo.capitulos && bookInfo.capitulos[chapterNumber - 1]) {
            const chapterVersesArray = bookInfo.capitulos[chapterNumber - 1]; // Pega o array de versículos

            // Atualiza os placeholders no HTML
            const fullChapterTitle = `${bookInfo.nome} ${chapterNumber}`;
            headerChapterTitle.textContent = fullChapterTitle;
            infoBarChapterDisplay.textContent = fullChapterTitle;
            document.title = `Bíblia Digital - ${fullChapterTitle}`;

            // Configura o player de áudio
             const folderName = cleanBookNameForFolder(bookInfo.nome);
             const audioSrc = `${folderName}/audio/capitulo${chapterNumber}.mp3`;
             console.log(`Tentando carregar áudio de: ${audioSrc}`);
             audioElement.src = audioSrc;
             audioElement.load();


            // Preenche a seção de texto com os versículos
            let versesHtml = '';
            chapterVersesArray.forEach((verseText, index) => {
                 const verseNumber = index + 1;
                 versesHtml += `
                     <div class="verse verse-selectable" data-verse="${bookId}-${chapterNumber}-${verseNumber}">
                         <span class="verse-number">${verseNumber}</span>
                         <span class="verse-text">${verseText}</span>
                         <i class="fas fa-bookmark verse-bookmark"></i>
                     </div>
                 `;
            });
            bibleTextContentDiv.innerHTML = versesHtml;

            // Configura o link de voltar (volta para a página de capítulos deste livro)
             backToChaptersLink.href = `chapters.html?book=${bookId}`;


            // --- Inicializa a lógica do Player de Áudio Customizado ---
             const playPauseIcon = document.querySelector('.play-pause-icon');
             const progressBar = document.querySelector('.progress-bar');
             const progressBarArea = document.querySelector('.progress-bar-area');
             const currentTimeSpan = document.querySelector('.current-time');
             const totalTimeSpan = document.querySelector('.total-time');
             const volumeIcon = document.querySelector('.volume-icon');
             const loopIcon = document.querySelector('.loop-icon');

             if (playPauseIcon && progressBar && progressBarArea && currentTimeSpan && totalTimeSpan) {
                console.log("Inicializando controles de audio...");
                 playPauseIcon.addEventListener('click', () => {
                      if (audioElement.paused) {
                          audioElement.play();
                          playPauseIcon.classList.remove('fa-play-circle');
                          playPauseIcon.classList.add('fa-pause-circle');
                      } else {
                          audioElement.pause();
                          playPauseIcon.classList.remove('fa-pause-circle');
                          playPauseIcon.classList.add('fa-play-circle');
                      }
                  });
                  audioElement.addEventListener('timeupdate', () => {
                      const progress = (audioElement.currentTime / audioElement.duration) * 100;
                      progressBar.style.width = progress + '%';
                      currentTimeSpan.textContent = formatTime(audioElement.currentTime);
                  });
                  audioElement.addEventListener('loadedmetadata', () => {
                       if (!isNaN(audioElement.duration)) { totalTimeSpan.textContent = formatTime(audioElement.duration); }
                       else { totalTimeSpan.textContent = '0:00'; }
                  });
                  audioElement.addEventListener('ended', () => {
                      playPauseIcon.classList.remove('fa-pause-circle'); playPauseIcon.classList.add('fa-play-circle');
                      audioElement.currentTime = 0; progressBar.style.width = '0%'; currentTimeSpan.textContent = '0:00';
                  });
                 progressBarArea.addEventListener('click', (e) => {
                      if (!isNaN(audioElement.duration) && audioElement.duration > 0) {
                         const containerWidth = progressBarArea.clientWidth;
                         const clickX = e.clientX - progressBarArea.getBoundingClientRect().left;
                         const percentage = (clickX / containerWidth);
                         audioElement.currentTime = audioElement.duration * percentage;
                      }
                 });
                  if (volumeIcon) {
                      let currentVolume = 1;
                       volumeIcon.addEventListener('click', () => {
                           if (audioElement.volume > 0) { currentVolume = audioElement.volume; audioElement.volume = 0; volumeIcon.classList.remove('fa-volume-up','fa-volume-down'); volumeIcon.classList.add('fa-volume-mute'); }
                           else { audioElement.volume = currentVolume > 0 ? currentVolume : 1; volumeIcon.classList.remove('fa-volume-mute'); if (audioElement.volume > 0.5) { volumeIcon.classList.add('fa-volume-up'); } else if (audioElement.volume > 0) { volumeIcon.classList.add('fa-volume-down'); } else { volumeIcon.classList.add('fa-volume-up'); }}
                       });
                  }
                  if (loopIcon) {
                     loopIcon.style.color = audioElement.loop ? '#ffc107' : '#ccc';
                      loopIcon.addEventListener('click', () => { audioElement.loop = !audioElement.loop; loopIcon.style.color = audioElement.loop ? '#ffc107' : '#ccc'; });
                  }

             } else { console.warn("Elementos do player de áudio customizado não encontrados. Player oculto."); const audioPlayerSection = document.querySelector('.audio-player-section'); if(audioPlayerSection) audioPlayerSection.style.display = 'none'; }


            // --- Inicializa a lógica de Seleção de Versos e Botão Flutuante ---
            const verses = document.querySelectorAll('.verse-selectable');
            const floatingStudyButton = document.querySelector('.floating-study-button');
            const floatingButtonText = document.querySelector('.floating-study-button .button-text');
            let selectedVerses = new Set();

            if (verses.length > 0 && floatingStudyButton && floatingButtonText) {
                 console.log("Inicializando seleção de versos e botão flutuante...");
                 verses.forEach(verse => {
                     verse.addEventListener('click', () => {
                         const verseRef = verse.dataset.verse;
                         if (selectedVerses.has(verseRef)) { selectedVerses.delete(verseRef); verse.classList.remove('highlighted'); }
                         else { selectedVerses.add(verseRef); verse.classList.add('highlighted'); }
                         updateFloatingButton();
                     });
                 });
                 function updateFloatingButton() {
                    const count = selectedVerses.size;
                    if (count > 0) { floatingButtonText.textContent = `Estudar Seleção (${count} versículo${count > 1 ? 's' : ''})`; floatingStudyButton.classList.add('visible'); }
                    else { floatingStudyButton.classList.remove('visible'); }
                 }
                 floatingStudyButton.addEventListener('click', () => {
                     if (selectedVerses.size > 0) {
                         const versesQuery = Array.from(selectedVerses).join(',');
                         window.location.href = `study.html?verses=${versesQuery}`;
                     }
                 });

            } else { console.warn("Elementos para seleção de versos ou botão flutuante não encontrados."); if(floatingStudyButton) floatingStudyButton.style.display = 'none'; }

             // Opcional: Lógica para a barra de navegação inferior
             const navItems = document.querySelectorAll('.bottom-nav .nav-item');
              if (navItems.length > 0) {
                 navItems.forEach(item => {
                      const spanText = item.querySelector('span').textContent;
                      if (spanText === 'Leitura') { item.classList.add('active'); } else { item.classList.remove('active'); }
                       if (spanText === 'Estudo') { item.addEventListener('click', (e) => { e.preventDefault(); const versesQuery = Array.from(selectedVerses).join(','); window.location.href = `study.html${selectedVerses.size > 0 ? '?verses=' + versesQuery : ''}`; }); }
                       else if (spanText === 'Áudio') { item.addEventListener('click', (e) => { e.preventDefault(); const audioPlayerSection = document.querySelector('.audio-player-section'); if (audioPlayerSection) { audioPlayerSection.scrollIntoView({ behavior: 'smooth', block: 'center' }); } else { console.warn("Seção do player de audio não encontrada para rolar."); }}); }
                 });
              } else { console.warn("Barra de navegação inferior não encontrada."); }

        } else {
             headerChapterTitle.textContent = "Erro"; infoBarChapterDisplay.textContent = "Erro"; bibleTextContentDiv.innerHTML = "<p style='color:red; text-align:center;'>Capítulo ou Livro não encontrado nos dados da Bíblia ou elementos da página ausentes.</p>"; console.error(`Livro "${bookId}" Capítulo "${chapterNumber}" não encontrado nos dados da Bíblia ou elementos da página read-chapter.html não encontrados.`);
              const audioPlayerSection = document.querySelector('.audio-player-section'); if(audioPlayerSection) audioPlayerSection.style.display = 'none';
              const floatingStudyButton = document.querySelector('.floating-study-button'); if(floatingStudyButton) floatingStudyButton.style.display = 'none';
        }
    }

    // --- Lógica para a Página Anual (anual.html) ---
    const anualDaysGridContainer = document.getElementById('anual-days-grid');

    // Verifica se estamos na página anual.html
    if (anualDaysGridContainer) {
        console.log("Inicializando lógica da página anual...");
        anualDaysGridContainer.innerHTML = ''; // Limpa placeholder

        // Usa os dados carregados do plano anual
        const totalDays = annualPlan.length; // Obt�m o n�mero total de dias do array do plano anual

        if (totalDays > 0) {
             let daysHtml = '';
             // Itera sobre o array de dias do plano
             annualPlan.forEach(dayInfo => { // dayInfo � um objeto como { day: 1, readings: [...] }
                  const dayNumber = dayInfo.day; // Pega o n�mero do dia do objeto

                  // Para o link, usaremos a leitura do PRIMEIRO trecho do dia
                  const firstReading = dayInfo.readings && dayInfo.readings.length > 0 ? dayInfo.readings[0] : null;

                  // --- Constr�i o link (href) para a NOVA p�gina annual-day-reading.html ---
                  // Passa o n�mero do dia como par�metro
                  // Verifica se h� uma leitura definida antes de construir o link
                  const dayLinkHref = firstReading ? `annual-day-reading.html?day=${dayNumber}` : `#dia-${dayNumber}-leitura-nao-definida`;


                  daysHtml += `
                      <a href="${dayLinkHref}" class="day-button">
                          <span class="day-label">Dia</span>
                          <span class="day-number">${dayNumber}</span>
                      </a>
                  `;
             });

             anualDaysGridContainer.innerHTML = daysHtml; // Insere todos os bot�es gerados
             console.log(`${totalDays} botões de dias gerados para o plano anual.`);

        } else {
             // Mensagem se o plano anual estiver vazio ou n�o contiver dias
             anualDaysGridContainer.innerHTML = "<p style='color:orange; text-align:center;'>O plano anual não contém dias definidos.</p>";
             console.warn("O array do plano anual est� vazio.");
        }


         // Opcional: Lógica para a barra de navegação inferior na página anual
         const navItems = document.querySelectorAll('.bottom-nav .nav-item');
          if (navItems.length > 0) {
             navItems.forEach(item => {
                  const spanText = item.querySelector('span').textContent;
                  // Define o item 'Plano' (ou 'Estudo', dependendo do texto que voc� usou) como ativo visualmente
                  if (spanText === 'Plano' || spanText === 'Estudo') {
                      item.classList.add('active');
                  } else {
                      item.classList.remove('active');
                  }
                   // Adicionar event listeners ou ajustar links para outros itens se quiser
                   // Exemplo: Link de 'Leitura' na barra inferior da p�gina anual volta para a lista de livros
                   // if (spanText === 'Leitura') item.href = 'livros.html';
                   // if (spanText === 'Estudo') item.href = 'study.html'; // Link para p�gina de estudo geral
             });
          } else {
             console.warn("Barra de navegação inferior não encontrada na página anual.");
          }


    }

    // --- NOVA Lógica para a Página de Leitura do Dia Anual (annual-day-reading.html) ---
    // Esta lógica só deve rodar se estamos na página annual-day-reading.html
    const annualDayContentDiv = document.getElementById('annual-day-content'); // ID do container de conte�do
    const annualDayHeaderTitle = document.getElementById('annual-day-header-title'); // ID do t�tulo no cabe�alho
    const backToAnnualPlanLink = document.getElementById('back-to-annual-plan'); // ID do link de voltar

    // Verifica se estamos na página annual-day-reading.html
    if (annualDayContentDiv && annualDayHeaderTitle && backToAnnualPlanLink) {
        console.log("Inicializando lógica da página de leitura do dia anual...");
        annualDayContentDiv.innerHTML = ''; // Limpa placeholder

        const params = new URLSearchParams(window.location.search);
        const dayNumber = parseInt(params.get('day')); // Pega o n�mero do dia da URL

        // Encontra as informações de leitura para este dia no plano anual
        const dayInfo = annualPlan.find(day => day.day === dayNumber);


        if (dayInfo && dayInfo.readings && Array.isArray(dayInfo.readings)) {
             console.log(`Encontrada leitura para o Dia ${dayNumber}:`, dayInfo.readings);

             let annualDayHtml = ''; // String para construir o HTML de todo o dia
             let headerReadingRange = ''; // String para o t�tulo do cabe�alho

             // Itera sobre cada trecho de leitura do dia (pode ser um ou mais)
             dayInfo.readings.forEach((reading, index) => {
                 const bookId = reading.book_abrev; // Abrevia��o do livro
                 const chapterStart = reading.chapter_start; // N�mero do cap�tulo inicial
                 const chapterEnd = reading.chapter_end; // N�mero do cap�tulo final
                 // *** NOVOS: Obtém os versículos inicial e final do OBJETO READING ***
                 const verseStart = reading.verse_start; // Pode ser undefined
                 const verseEnd = reading.verse_end;   // Pode ser undefined
                 // *****************************************************************


                  // Encontra o objeto do livro no array bibleArrayData
                  const bookInfo = bibleArrayData.find(book => book.abrev === bookId);

                  if (bookInfo && !isNaN(chapterStart) && chapterStart > 0 && !isNaN(chapterEnd) && chapterEnd >= chapterStart) {

                       // --- Adiciona este trecho ao t�tulo do cabe�alho (ex: G�nesis 1 ao 3) ---
                       // Apenas para o cabe�alho, ainda usamos o formato "CapX ao CapY" ou "CapX"
                       if (index > 0) headerReadingRange += "; "; // Separador se tiver mais de um trecho
                       headerReadingRange += `${bookInfo.nome} ${chapterStart}`;
                       if (chapterStart !== chapterEnd) {
                           headerReadingRange += ` ao ${chapterEnd}`;
                       }
                       // Opcional: Adicionar o intervalo de vers�culos ao t�tulo do cabe�alho se houver (ex: 2 Samuel 5:1-10)
                       if (verseStart !== undefined && verseEnd !== undefined && chapterStart === chapterEnd) { // Apenas se for um �nico cap�tulo com intervalo de versos
                            headerReadingRange += `:${verseStart}-${verseEnd}`;
                       }
                       // --- Fim constru��o t�tulo cabe�alho ---


                       // Itera sobre cada cap�tulo no trecho
                       for (let i = chapterStart; i <= chapterEnd; i++) {
                           const chapterNumber = i;

                           // Verifica se este cap�tulo existe nos dados do livro
                           if (bookInfo.capitulos && bookInfo.capitulos[chapterNumber - 1] !== undefined) {
                                const chapterVersesArray = bookInfo.capitulos[chapterNumber - 1]; // Array de versos deste cap�tulo

                                // --- Adiciona o t�tulo do Cap�tulo dentro da leitura do dia ---
                                let currentChapterTitle = `${bookInfo.nome} ${chapterNumber}`;

                                // *** Adiciona o intervalo de versículos ao título DO CAPÍTULO SE HOUVER ***
                                // Isso aparece ACIMA da lista de vers�culos daquele cap�tulo
                                if (verseStart !== undefined && verseEnd !== undefined && chapterStart === chapterEnd && chapterNumber === chapterStart) {
                                     // Esta condi��o garante que s� adicionamos ":1-10" ao T�TULO do cap�tulo
                                     // se a leitura *inteira* para aquele trecho for APENAS aquele cap�tulo com o intervalo
                                     // Se o plano for 2 Samuel 5-10 (cap�tulos inteiros), n�o adicionamos ":1-10" ao t�tulo de 2 Samuel 5
                                     // A l�gica aqui depende um pouco de como voc� quer que o t�tulo apare�a quando h� m�ltiplos cap�tulos vs um �nico cap�tulo parcial.
                                     // Mantenho a lógica simples: adiciona ":inicio-fim" ao t�tulo do cap�tulo SOMENTE se o "reading" do JSON for apenas aquele cap�tulo.
                                     // Se o reading for 5-10, o t�tulo de cada cap�tulo ser� "2 Samuel 5", "2 Samuel 6", etc.
                                      currentChapterTitle += `:${verseStart}-${verseEnd}`; // Adiciona o intervalo ao t�tulo do cap�tulo (ex: 2 Samuel 5:1-10)
                                }
                                // *****************************************

                                annualDayHtml += `<h2 class="annual-chapter-title">${currentChapterTitle}</h2>`;


                                // --- Adiciona os versículos para este capítulo (AGORA CONSIDERANDO O INTERVALO) ---

                                // Determina o intervalo real de �ndices do array de vers�culos a exibir
                                // verseStart e verseEnd s�o base 1, array index � base 0
                                // Se verseStart n�o definido, come�a no verso 1 (index 0)
                                // Se verseEnd n�o definido, vai at� o �ltimo verso (index .length - 1)
                                const startIndex = (verseStart !== undefined && verseStart > 0) ? verseStart - 1 : 0;
                                const endIndex = (verseEnd !== undefined && verseEnd <= chapterVersesArray.length) ? verseEnd - 1 : chapterVersesArray.length - 1;


                                // Loop que gera o HTML dos vers�culos DENTRO DO INTERVALO ESPECIFICADO
                                for (let j = startIndex; j <= endIndex; j++) {
                                    const verseNumber = j + 1; // N�mero do verso real (base 1)
                                    const verseText = chapterVersesArray[j]; // Texto do verso do array

                                    // Cria o HTML para cada verso
                                     annualDayHtml += `
                                         <div class="verse verse-selectable" data-verse="${bookId}-${chapterNumber}-${verseNumber}">
                                             <span class="verse-number">${verseNumber}</span>
                                             <span class="verse-text">${verseText}</span>
                                             <i class="fas fa-bookmark verse-bookmark"></i> <!-- Ícone de marcador -->
                                         </div>
                                     `;
                                } // Fim do loop de versículos


                           } else {
                               // Mensagem se um cap�tulo no trecho n�o for encontrado
                               annualDayHtml += `<p style="color: orange;"><em>Capítulo ${bookInfo.nome} ${chapterNumber} não encontrado nos dados da Bíblia.</em></p>`;
                                console.warn(`Capítulo ${bookInfo.nome} ${chapterNumber} não encontrado no biblialivre.json.`);
                           }
                       } // Fim do loop de cap�tulos dentro do trecho

                  } else {
                       // Mensagem se o trecho de leitura (livro/cap�tulo) n�o for v�lido no plano anual
                       annualDayHtml += `<p style="color: orange;"><em>Leitura inválida definida para ${bookId ? bookId : 'Livro Desconhecido'} cap. ${!isNaN(chapterStart)? chapterStart : '?'} ao ${!isNaN(chapterEnd)? chapterEnd : '?'} no Dia ${dayNumber}.</em></p>`;
                       console.warn(`Leitura inv�lida no plano anual para o Dia ${dayNumber}: `, reading);
                  }
             }); // Fim do loop de trechos de leitura do dia

             // Insere todo o HTML gerado para o dia no container principal
             annualDayContentDiv.innerHTML = annualDayHtml;

             // Configura o t�tulo do cabe�alho principal
             annualDayHeaderTitle.textContent = `DIA ${dayNumber}: ${headerReadingRange}`;
             document.title = `Bíblia Digital - Dia ${dayNumber}`; // Atualiza o t�tulo da aba

             // Configura o link de voltar (volta para a página anual)
             backToAnnualPlanLink.href = `anual.html`;

            // --- O RESTO DA LÓGICA PARA annual-day-reading.html VEM AQUI ---
            // (Seleção de versos, botão flutuante, barra inferior, etc.)
            // ESSA PARTE JÁ EXISTE NO SEU CÓDIGO script.js E PRECISA FICAR DEPOIS
            // QUE annualDayContentDiv.innerHTML É DEFINIDO.
            // Certifique-se que os seletores como '.verse-selectable' encontrem os novos versos.

             // --- Inicializa a lógica de Seleção de Versos e Botão Flutuante NESTA PÁGINA ---
             // ENCONTRE OS VERSOS *DEPOIS* QUE ELES FORAM ADICIONADOS AO DOM
             const verses = document.querySelectorAll('.verse-selectable'); // <-- ESSA LINHA DEVE ESTAR AQUI!
             const floatingStudyButton = document.querySelector('.floating-study-button');
             const floatingButtonText = document.querySelector('.floating-study-button .button-text');
             let selectedVerses = new Set(); // Reset selection for this page

             // Verifica se existem versos selecion�veis e o bot�o flutuante
             if (verses.length > 0 && floatingStudyButton && floatingButtonText) {
                  console.log("Inicializando seleção de versos e botão flutuante na página anual do dia...");

                  // Adiciona event listener para cada verso clic�vel
                  verses.forEach(verse => {
                      verse.addEventListener('click', () => {
                          const verseRef = verse.dataset.verse; // Pega o valor do atributo data-verse (ex: "gn-1-1")

                          if (selectedVerses.has(verseRef)) {
                              selectedVerses.delete(verseRef); // Desseleciona
                              verse.classList.remove('highlighted');
                          } else {
                              selectedVerses.add(verseRef); // Seleciona
                              verse.classList.add('highlighted');
                          }

                          updateFloatingButton(); // Atualiza o bot�o
                      });
                  });

                  // Fun��o para atualizar o estado visual e texto do bot�o flutuante
                  // Esta fun��o precisa estar definida neste escopo
                  function updateFloatingButton() {
                     const count = selectedVerses.size;
                     if (count > 0) {
                         floatingButtonText.textContent = `Estudar Seleção (${count} versículo${count > 1 ? 's' : ''})`;
                         floatingStudyButton.classList.add('visible'); // Mostra o bot�o (via CSS transition)
                     } else {
                         floatingStudyButton.classList.remove('visible'); // Oculta o bot�o
                     }
                  }

                  // --- Configura Navegação do Botão Flutuante ---
                  // Adiciona event listener para o clique no bot�o flutuante
                  floatingStudyButton.addEventListener('click', () => {
                      if (selectedVerses.size > 0) {
                          const versesQuery = Array.from(selectedVerses).join(','); // Refs separadas por v�rgula
                          // Navega para a p�gina de estudo, passando os vers�culos na URL
                          window.location.href = `study.html${selectedVerses.size > 0 ? '?verses=' + versesQuery : ''}`;
                      }
                  });

             } else {
                  console.warn("Elementos para seleção de versos (.verse-selectable) ou botão flutuante não encontrados na página anual do dia. Funcionalidade desativada.");
                  if(floatingStudyButton) floatingStudyButton.style.display = 'none'; // Garante que o bot�o flutuante fique oculto
             }

              // Opcional: Lógica para a barra de navegação inferior na página annual-day-reading
              const navItems = document.querySelectorAll('.bottom-nav .nav-item');
              if (navItems.length > 0) {
                   navItems.forEach(item => {
                       const spanText = item.querySelector('span').textContent;
                       // Qual item deve estar ativo nesta p�gina? Talvez 'Plano' ou 'Estudo'?
                       // Vamos marcar 'Estudo' como ativo por padr�o, j� que � focado na leitura detalhada/estudo do dia.
                       if (spanText === 'Estudo') { // Ajuste se o texto na barra for diferente (ex: 'Plano')
                           item.classList.add('active');
                       } else {
                           item.classList.remove('active');
                       }
                       // Ajustar links ou adicionar listeners para outros itens (Leitura, Audio, Estudo)
                        if (spanText === 'Estudo') {
                            // Se clicar em 'Estudo' na barra inferior, navega para a página de estudo.
                            // Passa a seleção ATUAL (se houver).
                            item.addEventListener('click', (e) => {
                                 e.preventDefault();
                                 const versesQuery = Array.from(selectedVerses).join(',');
                                 window.location.href = `study.html${selectedVerses.size > 0 ? '?verses=' + versesQuery : ''}`;
                            });
                         }
                       // Links 'Leitura' e 'Áudio' podem voltar para anual.html ou outro lugar, ou ficar desabilitados (#)
                       // Exemplo: link 'Leitura' volta para a lista de dias do plano anual
                       // if (spanText === 'Leitura') item.href = 'anual.html';
                       // Exemplo: link 'Áudio' pode tentar rolar para a seção de áudio se ela existisse (não existe por enquanto nesta página)
                       // if (spanText === 'Áudio') item.addEventListener('click', e => e.preventDefault()); // Desabilita
                       // item.href = '#'; // Ou link para anual.html
                   });
              } else {
                  console.warn("Barra de navegação inferior não encontrada na página annual-day-reading.");
              }

        } else {
             // Lógica de erro se o dia n�mero n�o for v�lido ou n�o for encontrado no plano anual, ou n�o tiver leituras v�lidas
             const errorMessage = `Não foi possível encontrar o plano de leitura para o Dia ${dayNumber}.`;
             annualDayHeaderTitle.textContent = "Erro";
             annualDayContentDiv.innerHTML = `<p style='color:red; text-align:center;'>${errorMessage}</p>`;
             console.error(errorMessage, dayInfo);

             // Oculta bot�o flutuante em caso de erro
             const floatingStudyButton = document.querySelector('.floating-study-button');
             if(floatingStudyButton) floatingStudyButton.style.display = 'none';

             // Configura o link de voltar mesmo em caso de erro
              backToAnnualPlanLink.href = `anual.html`;
        }

         // Configura o link de voltar mesmo se o dia n�mero n�o for v�lido inicialmente na URL
         if (backToAnnualPlanLink && !dayInfo) {
              backToAnnualPlanLink.href = `anual.html`;
         }
    }


    // --- Lógica para a Página de Estudo (study.html) ---
    // Esta lógica já está no seu código e deve usar bibleData (o JSON completo)
    // para exibir o texto dos versículos. Nenhuma mudança grande necessária aqui
    // al�m de garantir que bibleData esteja acess�vel.

    // ... (Bloco IF para study.html que voc� j� tem) ...


    // --- Lógica para outras páginas (index.html, selection.html) ---
    // ... (Blocos IF para splashContainer e selectionContainer que voc� j� tem) ...


}); // Fim do DOMContentLoaded (async)

// Mantenha funções auxiliares fora do DOMContentLoaded (mantidas)
// ... (loadBibleData, loadAnnualPlanData, formatTime, cleanBookNameForFolder) ...

// --- END OF FILE script.js ---