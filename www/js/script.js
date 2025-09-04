// --- START OF FILE script.js ---

// Variável global para armazenar os dados da Bíblia COMPLETA (do biblialivre.json)
let bibleData = null;
// Variável global para armazenar apenas o ARRAY de objetos de livros (slice(1) do biblialivre.json)
let bibleBooksArray = [];
// Variável global para armazenar os dados do Plano Anual (do annual-plan.json)
let annualPlanData = null;

// Variáveis para o livro e capítulo atualmente exibidos na página read-chapter.html
let currentBookAbbr = '';
let currentChapterNumber = 0;

// Variável global para armazenar os dias do plano anual que foram marcados como lidos
let completedAnnualDays = new Set();

// NOVO: Variáveis para o Player de Áudio na Página annual-day-reading.html (Playlist)
let annualDayAudioPlaylist = []; // Armazenará {src: 'path', ref: 'Book Chapter'}
let currentAnnualDayAudioIndex = 0;
let isAnnualDayLooping = false; // Estado do loop para a playlist anual

// Função para carregar o arquivo biblialivre.json
async function loadBibleData() {
    if (bibleData) {
        if (Array.isArray(bibleData) && bibleData.length > 1) {
            bibleBooksArray = bibleData.slice(1);
            console.log(`Dados da Bíblia COMPLETA já carregados.`);
            return bibleBooksArray;
        }
        bibleData = null;
        bibleBooksArray = [];
    }
    try {
        const response = await fetch('/biblialivre.json');
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar biblialivre.json: ${response.status} ${response.statusText}`);
        }
        const fullData = await response.json();

        if (fullData && Array.isArray(fullData) && fullData.length > 1) {
            bibleData = fullData;
            bibleBooksArray = fullData.slice(1);
            console.log(`Dados da Bíblia COMPLETA carregados: ${bibleBooksArray.length} livros encontrados.`);
            return bibleBooksArray;
        } else {
            throw new Error("Estrutura inesperada no arquivo biblialivre.json.");
        }

    } catch (error) {
        console.error("Erro fatal ao carregar os dados da Bíblia COMPLETA:", error);
        const mainContent = document.querySelector('.book-list-container, .chapter-list-container, .bible-text-section, .study-content-container, .anual-grid-container, .annual-day-content-container');
        if (mainContent) {
            mainContent.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar os dados da Bíblia. Verifique o arquivo biblialivre.json e sua estrutura.</p>";
        }
        return null;
    }
}

// Função para carregar o arquivo annual-plan.json
async function loadAnnualPlanData() {
    if (annualPlanData) {
        return annualPlanData;
    }
    try {
        const response = await fetch('/annual-plan.json');
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar annual-plan.json: ${response.status} ${response.statusText}`);
        }
        const planData = await response.json();

        if (planData && Array.isArray(planData) && planData.length > 0) {
            annualPlanData = planData;
            console.log(`Dados do Plano Anual carregados: ${annualPlanData.length} dias encontrados.`);
            if (annualPlanData.length !== 364 && annualPlanData.length !== 365) {
                console.warn(`Atenção: annual-plan.json contém ${annualPlanData.length} dias, o esperado são 365.`);
            }
            return annualPlanData;
        } else {
            throw new Error("Estrutura inesperada ou dados vazios no arquivo annual-plan.json.");
        }

    } catch (error) {
        console.error("Erro fatal ao carregar os dados do Plano Anual:", error);
        const anualContainer = document.getElementById('anual-days-grid');
        const annualDayContainer = document.getElementById('annual-day-content');
        if (anualContainer) {
            anualContainer.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar o Plano Anual. Verifique o arquivo annual-plan.json.</p>";
        }
        if (annualDayContainer) {
            annualDayContainer.innerHTML = "<p style='color:red; text-align:center;'>Não foi possível carregar o Plano Anual necessário para exibir este dia.</p>";
        }
        return null;
    }
}

// Função para carregar os dias completos do localStorage
function loadCompletedAnnualDays() {
    const storedDays = localStorage.getItem('bibleApp_completedDays');
    if (storedDays) {
        try {
            const parsedDays = JSON.parse(storedDays);
            if (Array.isArray(parsedDays)) {
                completedAnnualDays = new Set(parsedDays); // Popula o Set global
                console.log(`Dias completos carregados do localStorage: ${completedAnnualDays.size}`);
            } else {
                console.warn("Dados em 'bibleApp_completedDays' no localStorage não são um array. Resetando.");
                localStorage.removeItem('bibleApp_completedDays');
            }
        } catch (e) {
            console.error("Erro ao parsear dias completos do localStorage:", e);
            localStorage.removeItem('bibleApp_completedDays'); // Limpa dados corrompidos
        }
    } else {
        console.log("Nenhum dia completo encontrado no localStorage.");
    }
}

// Função para salvar os dias completos no localStorage
function saveCompletedAnnualDays() {
    // Converte o Set para um Array antes de salvar no localStorage
    localStorage.setItem('bibleApp_completedDays', JSON.stringify(Array.from(completedAnnualDays)));
    console.log(`Dias completos salvos no localStorage: ${completedAnnualDays.size}`);
}


function formatTime(seconds) {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

function cleanBookNameForFolder(bookName) {
    if (!bookName) return '';
    let cleanedName = bookName.toLowerCase();
    cleanedName = cleanedName.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    cleanedName = cleanedName.replace(/ /g, '');
    return cleanedName;
}


document.addEventListener('DOMContentLoaded', async () => {
    // Carrega os dias completos ANTES de carregar outros dados para que o status esteja pronto
    loadCompletedAnnualDays();

    const [bibleArrayData, annualPlan] = await Promise.all([
        loadBibleData(),
        loadAnnualPlanData()
    ]);

    if (!bibleArrayData || !annualPlan) {
        console.error("Um ou mais arquivos de dados essenciais não foram carregados. Inicialização interrompida.");
        return;
    }

    // --- Elementos Comuns (Barra de Navegação Inferior) ---
    const navItems = document.querySelectorAll('.bottom-nav .nav-item');
    if (navItems.length > 0) {
        navItems.forEach(item => {
            const spanText = item.querySelector('span').textContent;

            item.classList.remove('active');

            if (spanText === 'Estudo') {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    const versesQuery = (typeof selectedVerses !== 'undefined' && selectedVerses.size > 0) ? Array.from(selectedVerses).join(',') : '';
                    window.location.href = `study.html${versesQuery ? '?verses=' + versesQuery : ''}`;
                });
            }
            if (spanText === 'Leitura') {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    if (window.location.pathname.includes('read-chapter.html')) {
                        if (currentBookAbbr && currentChapterNumber) {
                            window.location.href = `read-chapter.html?book=${currentBookAbbr}&chapter=${currentChapterNumber}`;
                        } else {
                            window.location.href = 'livros.html';
                        }
                    } else if (window.location.pathname.includes('annual-day-reading.html')) {
                        window.location.href = 'anual.html';
                    } else {
                        window.location.href = 'livros.html';
                    }
                });
            }
            if (spanText === 'Áudio') {
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    const audioPlayerSection = document.querySelector('.audio-player-section');
                    if (audioPlayerSection) {
                        audioPlayerSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    } else {
                        console.warn("Seção do player de áudio não encontrada para rolar.");
                    }
                });
            }
        });
    } else {
        console.warn("Barra de navegação inferior não encontrada.");
    }


    // --- Lógica para a Página da Lista de Livros (livros.html) ---
    const bookListContainer = document.querySelector('.book-list-container');
    if (bookListContainer) {
        console.log("Inicializando lógica da página de livros...");
        bookListContainer.innerHTML = '';
        bibleArrayData.forEach(bookInfo => {
            const bookLink = document.createElement('a');
            bookLink.href = `chapters.html?book=${bookInfo.abrev}`;
            bookLink.classList.add('book-item');
            bookLink.innerHTML = `
                <div class="book-info">
                    <i class="fas fa-book-open book-icon"></i>
                    <span class="book-name">${bookInfo.nome}</span>
                </div>
                <i class="fas fa-chevron-right arrow-icon"></i>
            `;
            bookListContainer.appendChild(bookLink);
        });
        const backArrow = document.querySelector('.header-books .back-arrow');
        if (backArrow) { backArrow.href = 'selection.html'; }
    }


    // --- Lógica para a Página de Seleção de Capítulos (chapters.html) ---
    const chapterListContainer = document.getElementById('chapter-list');
    const bookNameDisplay = document.getElementById('book-name-display');
    if (chapterListContainer && bookNameDisplay) {
        console.log("Inicializando lógica da página de capítulos...");
        chapterListContainer.innerHTML = '';
        const params = new URLSearchParams(window.location.search);
        const bookId = params.get('book');
        const bookInfo = bibleArrayData.find(book => book.abrev === bookId);

        if (bookInfo) {
            bookNameDisplay.textContent = bookInfo.nome;
            const chaptersArray = bookInfo.capitulos;

            if (chaptersArray && Array.isArray(chaptersArray)) {
                 chaptersArray.forEach((chapterVerses, index) => {
                     const chapterNumber = index + 1;
                      const chapterLinkElement = document.createElement('a');
                      chapterLinkElement.href = `read-chapter.html?book=${bookId}&chapter=${chapterNumber}`;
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
            } else { console.warn(`Livro "${bookInfo.nome}" encontrado, mas não possui array de capítulos válido.`); }
        } else { chapterListContainer.innerHTML = "<p style='color:red; text-align:center;'>Livro não encontrado ou inválido.</p>"; }
        const backArrow = document.querySelector('.header-chapters .back-arrow');
        if (backArrow) { backArrow.href = 'livros.html'; }
    }


    // --- Lógica para a Página de Leitura de Capítulo (read-chapter.html) ---
    const bibleTextContentDiv = document.getElementById('bible-text-content');
    const headerChapterTitle = document.getElementById('header-chapter-title');
    const audioElement = document.getElementById('bible-audio');
    const backToChaptersLink = document.getElementById('back-to-chapters');

    const bookDropdown = document.getElementById('bookDropdown');
    const chapterDropdown = document.getElementById('chapterDropdown');
    const selectedBookDisplay = document.getElementById('selectedBookDisplay');
    const selectedChapterDisplay = document.getElementById('selectedChapterDisplay');
    const bookOptionsList = document.getElementById('bookOptionsList');
    const chapterOptionsList = document.getElementById('chapterOptionsList');


    if (bibleTextContentDiv && headerChapterTitle && audioElement && backToChaptersLink && bookDropdown && chapterDropdown) {
        console.log("Inicializando lógica da página de leitura de capítulo com dropdowns...");
        // Removido: bibleTextContentDiv.innerHTML = '';
        // O conteúdo é appendido, mas o div já contém o placeholder.

        const params = new URLSearchParams(window.location.search);
        currentBookAbbr = params.get('book');
        currentChapterNumber = parseInt(params.get('chapter'));

        const bookInfo = bibleArrayData.find(book => book.abrev === currentBookAbbr);

        if (bookInfo && !isNaN(currentChapterNumber) && currentChapterNumber > 0 && bookInfo.capitulos && bookInfo.capitulos[currentChapterNumber - 1]) {
            const chapterVersesArray = bookInfo.capitulos[currentChapterNumber - 1];

            headerChapterTitle.textContent = `${bookInfo.nome} ${currentChapterNumber}`;
            document.title = `Bíblia Digital - ${bookInfo.nome} ${currentChapterNumber}`;

            bookOptionsList.innerHTML = '';
            bibleArrayData.forEach(book => {
                const li = document.createElement('li');
                li.textContent = book.nome;
                li.dataset.bookAbbr = book.abrev;
                if (book.abrev === currentBookAbbr) {
                    li.classList.add('active-option');
                    selectedBookDisplay.querySelector('span').textContent = book.nome;
                }
                bookOptionsList.appendChild(li);

                li.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const newBookAbbr = e.target.dataset.bookAbbr;
                    if (newBookAbbr === currentBookAbbr) {
                        bookDropdown.classList.remove('open');
                        return;
                    }
                    window.location.href = `read-chapter.html?book=${newBookAbbr}&chapter=1`;
                });
            });

            function populateChapterDropdown(book) {
                chapterOptionsList.innerHTML = '';
                if (book && book.capitulos) {
                    for (let i = 1; i <= book.capitulos.length; i++) {
                        const li = document.createElement('li');
                        li.textContent = `Capítulo ${i}`;
                        li.dataset.chapterNum = i;
                        if (i === currentChapterNumber) {
                            li.classList.add('active-option');
                            selectedChapterDisplay.querySelector('span').textContent = `${i}`;
                        }
                        chapterOptionsList.appendChild(li);

                        li.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const newChapterNum = parseInt(e.target.dataset.chapterNum, 10);
                            if (newChapterNum === currentChapterNumber) {
                                chapterDropdown.classList.remove('open');
                                return;
                            }
                            window.location.href = `read-chapter.html?book=${currentBookAbbr}&chapter=${newChapterNum}`;
                        });
                    }
                } else {
                    selectedChapterDisplay.querySelector('span').textContent = 'N/A';
                }
            }
            populateChapterDropdown(bookInfo);

            bookDropdown.querySelector('.dropdown-selected').addEventListener('click', () => {
                bookDropdown.classList.toggle('open');
                if (chapterDropdown.classList.contains('open')) { chapterDropdown.classList.remove('open'); }
            });
            chapterDropdown.querySelector('.dropdown-selected').addEventListener('click', () => {
                chapterDropdown.classList.toggle('open');
                if (bookDropdown.classList.contains('open')) { bookDropdown.classList.remove('open'); }
            });

            document.addEventListener('click', (e) => {
                if (bookDropdown && !bookDropdown.contains(e.target)) { bookDropdown.classList.remove('open'); }
                if (chapterDropdown && !chapterDropdown.contains(e.target)) { chapterDropdown.classList.remove('open'); }
            });

            const folderName = cleanBookNameForFolder(bookInfo.nome);
			const audioSrc = `https://bibliadigital.kleyton.app.br/${folderName}/audio/capitulo${currentChapterNumber}.ogg`;
			//const audioSrc = `/${folderName}/audio/capitulo${currentChapterNumber}.mp3`;
            console.log(`Tentando carregar áudio de: ${audioSrc}`);
            audioElement.src = audioSrc;
            audioElement.load();

            // CLARO: Limpa o conteúdo existente ANTES de adicionar novos versículos
            bibleTextContentDiv.innerHTML = ''; 
            let versesHtml = '';
            chapterVersesArray.forEach((verseText, index) => {
                 const verseNumber = index + 1;
                 versesHtml += `
                     <div class="verse verse-selectable" data-verse="${currentBookAbbr}-${currentChapterNumber}-${verseNumber}">
                         <span class="verse-number">${verseNumber}</span>
                         <span class="verse-text">${verseText}</span>
                         <i class="fas fa-bookmark verse-bookmark"></i>
                     </div>
                 `;
            });
            bibleTextContentDiv.innerHTML = versesHtml; // Adiciona os versículos


            backToChaptersLink.href = `chapters.html?book=${currentBookAbbr}`;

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
                      if (audioElement.paused) { audioElement.play(); playPauseIcon.classList.remove('fa-play-circle'); playPauseIcon.classList.add('fa-pause-circle'); }
                      else { audioElement.pause(); playPauseIcon.classList.remove('fa-pause-circle'); playPauseIcon.classList.add('fa-play-circle'); }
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
                     loopIcon.style.color = '#C6A66C';
                      loopIcon.addEventListener('click', () => { audioElement.loop = !audioElement.loop; loopIcon.style.color = audioElement.loop ? '#C6A66C' : '#ccc'; });
                  }

             } else { console.warn("Elementos do player de audio customizado não encontrados. Player oculto."); const audioPlayerSection = document.querySelector('.audio-player-section'); if(audioPlayerSection) audioPlayerSection.style.display = 'none'; }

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

             navItems.forEach(item => {
                 if (item.querySelector('span').textContent === 'Leitura') {
                     item.classList.add('active');
                 } else {
                     item.classList.remove('active');
                 }
             });


        } else {
             headerChapterTitle.textContent = "Erro";
             if(bookDropdown) bookDropdown.style.display = 'none';
             if(chapterDropdown) chapterDropdown.style.display = 'none';
             bibleTextContentDiv.innerHTML = "<p style='color:red; text-align:center;'>Capítulo ou Livro não encontrado nos dados da Bíblia ou elementos da página ausentes.</p>";
             console.error(`Livro "${currentBookAbbr}" Capítulo "${currentChapterNumber}" não encontrado nos dados da Bíblia ou elementos da página read-chapter.html não encontrados.`);
              const audioPlayerSection = document.querySelector('.audio-player-section'); if(audioPlayerSection) audioPlayerSection.style.display = 'none';
              const floatingStudyButton = document.querySelector('.floating-study-button'); if(floatingStudyButton) floatingStudyButton.style.display = 'none';
        }
    }

    // --- Lógica para a Página Anual (anual.html) ---
    const anualDaysGridContainer = document.getElementById('anual-days-grid');

    if (anualDaysGridContainer) {
        console.log("Inicializando lógica da página anual...");
        anualDaysGridContainer.innerHTML = '';

        const totalDays = annualPlan.length;

        if (totalDays > 0) {
             let daysHtml = '';
             annualPlan.forEach(dayInfo => {
                  const dayNumber = dayInfo.day;
                  const firstReading = dayInfo.readings && dayInfo.readings.length > 0 ? dayInfo.readings : null; // Pega a leitura completa
                  const dayLinkHref = firstReading ? `annual-day-reading.html?day=${dayNumber}` : `#dia-${dayNumber}-leitura-nao-definida`;

                  const isCompleted = completedAnnualDays.has(dayNumber);
                  const completedClass = isCompleted ? 'completed-day' : '';

                  daysHtml += `
                      <a href="${dayLinkHref}" class="day-button ${completedClass}" data-day-number="${dayNumber}">
                          <span class="day-label">Dia</span>
                          <span class="day-number">${dayNumber}</span>
                          ${isCompleted ? '<i class="fas fa-check-circle completed-icon"></i>' : ''}
                      </a>
                  `;
             });

             anualDaysGridContainer.innerHTML = daysHtml;
             console.log(`${totalDays} botões de dias gerados para o plano anual.`);

        } else {
             anualDaysGridContainer.innerHTML = "<p style='color:orange; text-align:center;'>O plano anual não contém dias definidos.</p>";
             console.warn("O array do plano anual está vazio.");
        }

         const anualPageBackArrow = document.querySelector('.header-anual .back-arrow');
         if (anualPageBackArrow) { anualPageBackArrow.href = 'selection.html'; }
         const anualPageHomeButton = document.querySelector('.header-anual .home-button');
         if (anualPageHomeButton) { anualPageHomeButton.href = 'selection.html'; }

         navItems.forEach(item => {
              const spanText = item.querySelector('span').textContent;
              if (spanText === 'Plano') {
                  item.classList.add('active');
              } else {
                  item.classList.remove('active');
              }
         });
    }

    // --- Lógica para a Página de Leitura do Dia Anual (annual-day-reading.html) ---
    const annualDayContentDiv = document.getElementById('annual-day-content');
    const annualDayHeaderTitle = document.getElementById('annual-day-header-title');
    const backToAnnualPlanLink = document.getElementById('back-to-annual-plan');
    const annualDayPageHomeButton = document.querySelector('.header-annual-day .home-button');
    const markAsReadButton = document.getElementById('markAsReadButton');
    const readStatusMessage = document.getElementById('readStatusMessage');
    // NOVOS ELEMENTOS DE ÁUDIO PARA LEITURA DO DIA ANUAL
    const audioElementAnnualDay = document.getElementById('bible-audio-annual-day');
    const playPauseIconAnnualDay = document.querySelector('.play-pause-icon-annual-day');
    const progressBarAnnualDay = document.querySelector('.progress-bar-annual-day');
    const progressBarAreaAnnualDay = document.querySelector('.progress-bar-area-annual-day');
    const currentTimeSpanAnnualDay = document.querySelector('.current-time-annual-day');
    const totalTimeSpanAnnualDay = document.querySelector('.total-time-annual-day');
    const volumeIconAnnualDay = document.querySelector('.volume-icon-annual-day');
    const loopIconAnnualDay = document.querySelector('.loop-icon-annual-day');
    const audioTrackTitleAnnualDay = document.getElementById('audio-track-title-annual-day');


    if (annualDayContentDiv && annualDayHeaderTitle && backToAnnualPlanLink && markAsReadButton && readStatusMessage && audioElementAnnualDay && playPauseIconAnnualDay && progressBarAnnualDay && progressBarAreaAnnualDay && currentTimeSpanAnnualDay && totalTimeSpanAnnualDay && volumeIconAnnualDay && loopIconAnnualDay && audioTrackTitleAnnualDay) {
        console.log("Inicializando lógica da página de leitura do dia anual...");
        
        const initialPlaceholder = annualDayContentDiv.querySelector('p');
        if (initialPlaceholder && initialPlaceholder.textContent.includes('Carregando leitura do dia...')) {
            initialPlaceholder.remove();
        }

        const params = new URLSearchParams(window.location.search);
        const dayNumber = parseInt(params.get('day'));

        const dayInfo = annualPlan.find(day => day.day === dayNumber);


        if (dayInfo && dayInfo.readings && Array.isArray(dayInfo.readings)) {
             console.log(`Encontrada leitura para o Dia ${dayNumber}:`, dayInfo.readings);

             let annualDayHtml = '';
             let headerReadingRange = '';
             annualDayAudioPlaylist = []; // Limpa a playlist de áudio para este dia

             dayInfo.readings.forEach((reading, index) => {
                 const bookId = reading.book_abrev;
                 const chapterStart = reading.chapter_start;
                 const chapterEnd = reading.chapter_end;
                 const verseStart = reading.verse_start;
                 const verseEnd = reading.verse_end;

                  const bookInfo = bibleArrayData.find(book => book.abrev === bookId);

                  if (bookInfo && !isNaN(chapterStart) && chapterStart > 0 && !isNaN(chapterEnd) && chapterEnd >= chapterStart) {

                       // Constrói a faixa de leitura para o cabeçalho principal
                       if (index > 0) headerReadingRange += "; ";
                       headerReadingRange += `${bookInfo.nome} ${chapterStart}`;
                       if (chapterStart !== chapterEnd) {
                           headerReadingRange += ` ao ${chapterEnd}`;
                       }
                       // Se for apenas 1 capítulo, adiciona versículos à referência do cabeçalho
                       else if (verseStart !== undefined && verseEnd !== undefined) {
                            headerReadingRange += `:${verseStart}-${verseEnd}`;
                       }
                       
                       // NOVO: Loop para adicionar TÍTULOS E VERSÍCULOS para CADA CAPÍTULO na leitura do dia
                       for (let i = chapterStart; i <= chapterEnd; i++) {
                           const chapterNumber = i;

                           // Verifica se o usuário está online antes de adicionar o áudio à playlist
                           if (!navigator.onLine) {
                               document.getElementById('offlineMessage').style.display = 'block';
                               setTimeout(() => {
                                   document.getElementById('offlineMessage').style.display = 'none';
                               }, 3000); // ← Feche o parêntese aqui!
                               return; // Para o loop inteiro
                           }
                           
                           // Adiciona o MP3 do capítulo à playlist do dia
                           const folderName = cleanBookNameForFolder(bookInfo.nome);
						   const audioSrc = `https://bibliadigital.kleyton.app.br/${folderName}/audio/capitulo${chapterNumber}.ogg`;
                           annualDayAudioPlaylist.push({ src: audioSrc, ref: `${bookInfo.nome} ${chapterNumber}` });
                           
                           if (bookInfo.capitulos && bookInfo.capitulos[chapterNumber - 1] !== undefined) {
                                const chapterVersesArray = bookInfo.capitulos[chapterNumber - 1];

                                // Constrói o título para este capítulo específico
                                let currentChapterTitleForDisplay = `${bookInfo.nome} ${chapterNumber}`;
                                // Se for o primeiro capítulo da leitura E tiver versículos específicos
                                if (i === chapterStart && verseStart !== undefined && verseEnd !== undefined) {
                                      currentChapterTitleForDisplay += `:${verseStart}-${verseEnd}`;
                                }
                                annualDayHtml += `<h2 class="annual-chapter-title">${currentChapterTitleForDisplay}</h2>`;


                                const startIndex = (verseStart !== undefined && verseStart > 0 && chapterNumber === chapterStart) ? verseStart - 1 : 0;
                                const endIndex = (verseEnd !== undefined && verseEnd <= chapterVersesArray.length && chapterNumber === chapterEnd) ? verseEnd - 1 : chapterVersesArray.length - 1;


                                for (let j = startIndex; j <= endIndex; j++) {
                                    const verseNumber = j + 1;
                                    const verseText = chapterVersesArray[j];

                                     annualDayHtml += `
                                         <div class="verse verse-selectable" data-verse="${bookId}-${chapterNumber}-${verseNumber}">
                                             <span class="verse-number">${verseNumber}</span>
                                             <span class="verse-text">${verseText}</span>
                                             <i class="fas fa-bookmark verse-bookmark"></i>
                                         </div>
                                     `;
                                }


                           } else {
                               annualDayHtml += `<p style="color: orange;"><em>Capítulo ${bookInfo.nome} ${chapterNumber} não encontrado nos dados da Bíblia.</em></p>`;
                                console.warn(`Capítulo ${bookInfo.nome} ${chapterNumber} não encontrado no biblialivre.json.`);
                           }
                       }

                  } else {
                       annualDayHtml += `<p style="color: orange;"><em>Leitura inválida definida para ${bookId ? bookId : 'Livro Desconhecido'} cap. ${!isNaN(chapterStart)? chapterStart : '?'} ao ${!isNaN(chapterEnd)? chapterEnd : '?'} no Dia ${dayNumber}.</em></p>`;
                       console.warn(`Leitura inválida no plano anual para o Dia ${dayNumber}: `, reading);
                  }
             });

            // O conteúdo HTML gerado (annualDayHtml) já inclui a playlist, então
            // o player de áudio não precisa de seu próprio HTML aqui.
            // NOVO: Agora que annualDayAudioPlaylist está populada, define o título inicial do player.
            if (annualDayAudioPlaylist.length > 0) {
                audioTrackTitleAnnualDay.textContent = annualDayAudioPlaylist[0].ref;
            }


             const tempDiv = document.createElement('div');
             tempDiv.innerHTML = annualDayHtml;
             const markSection = annualDayContentDiv.querySelector('.mark-as-read-section');
             while (tempDiv.firstChild) {
                annualDayContentDiv.insertBefore(tempDiv.firstChild, markSection);
             }
             
             annualDayHeaderTitle.textContent = `DIA ${dayNumber}: ${headerReadingRange}`;
             document.title = `Bíblia Digital - Dia ${dayNumber}`;

             backToAnnualPlanLink.href = `anual.html`;
             if (annualDayPageHomeButton) { annualDayPageHomeButton.href = 'selection.html'; }

             const verses = document.querySelectorAll('.verse-selectable');
             const floatingStudyButton = document.querySelector('.floating-study-button');
             const floatingButtonText = document.querySelector('.floating-study-button .button-text');
             let selectedVerses = new Set(); 

             if (verses.length > 0 && floatingStudyButton && floatingButtonText) {
                  console.log("Inicializando seleção de versos e botão flutuante na página anual do dia...");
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
                          window.location.href = `study.html${selectedVerses.size > 0 ? '?verses=' + versesQuery : ''}`;
                      }
                  });

             } else {
                  console.warn("Elementos para seleção de versos (.verse-selectable) ou botão flutuante não encontrados na página anual do dia. Funcionalidade desativada.");
                  if(floatingStudyButton) floatingStudyButton.style.display = 'none';
             }

            // Lógica do Player de Áudio para o Plano Anual (Playlist)
            const audioPlayerSectionAnnualDay = document.querySelector('.audio-player-section');
            if (audioElementAnnualDay && playPauseIconAnnualDay && progressBarAnnualDay && progressBarAreaAnnualDay && currentTimeSpanAnnualDay && totalTimeSpanAnnualDay && volumeIconAnnualDay && loopIconAnnualDay && audioTrackTitleAnnualDay && annualDayAudioPlaylist.length > 0) {
                console.log("Inicializando controles de audio para leitura do dia anual (playlist)...");

                function loadAnnualDayTrack(index) {
                    if (index >= 0 && index < annualDayAudioPlaylist.length) {
                        const track = annualDayAudioPlaylist[index];
                        audioElementAnnualDay.src = track.src;
                        audioTrackTitleAnnualDay.textContent = track.ref;
                        audioElementAnnualDay.load();
                        console.log(`Carregado: ${track.ref}`);
                    } else {
                        // Fim da playlist
                        audioElementAnnualDay.pause();
                        playPauseIconAnnualDay.classList.remove('fa-pause-circle');
                        playPauseIconAnnualDay.classList.add('fa-play-circle');
                        audioElementAnnualDay.currentTime = 0;
                        progressBarAnnualDay.style.width = '0%';
                        currentTimeSpanAnnualDay.textContent = '0:00';
                        if (isAnnualDayLooping) {
                            currentAnnualDayAudioIndex = 0; // Volta para o início se o loop estiver ativo
                            loadAnnualDayTrack(currentAnnualDayAudioIndex);
                            audioElementAnnualDay.play();
                        } else {
                            currentAnnualDayAudioIndex = 0; // Reseta para o início, mas não toca
                        }
                    }
                }

                // Carrega a primeira faixa assim que o player é inicializado
                loadAnnualDayTrack(currentAnnualDayAudioIndex);


                playPauseIconAnnualDay.addEventListener('click', () => {
                    if (audioElementAnnualDay.paused) {
                        // Se estiver pausado e for o final da faixa, tenta reiniciar a playlist ou tocar a atual
                        if (audioElementAnnualDay.currentTime >= audioElementAnnualDay.duration && annualDayAudioPlaylist.length > 0) {
                             currentAnnualDayAudioIndex = 0; // Reinicia a playlist
                             loadAnnualDayTrack(currentAnnualDayAudioIndex);
                        } else if (audioElementAnnualDay.src.includes('undefined') || !audioElementAnnualDay.src) { // Se não tiver carregado nada
                            loadAnnualDayTrack(currentAnnualDayAudioIndex); // Tenta carregar a faixa atual
                        }
                        audioElementAnnualDay.play();
                        playPauseIconAnnualDay.classList.remove('fa-play-circle');
                        playPauseIconAnnualDay.classList.add('fa-pause-circle');
                    } else {
                        audioElementAnnualDay.pause();
                        playPauseIconAnnualDay.classList.remove('fa-pause-circle');
                        playPauseIconAnnualDay.classList.add('fa-play-circle');
                    }
                });

                audioElementAnnualDay.addEventListener('timeupdate', () => {
                    const progress = (audioElementAnnualDay.currentTime / audioElementAnnualDay.duration) * 100;
                    progressBarAnnualDay.style.width = progress + '%';
                    currentTimeSpanAnnualDay.textContent = formatTime(audioElementAnnualDay.currentTime);
                });

                audioElementAnnualDay.addEventListener('loadedmetadata', () => {
                    if (!isNaN(audioElementAnnualDay.duration)) {
                        totalTimeSpanAnnualDay.textContent = formatTime(audioElementAnnualDay.duration);
                    } else {
                        totalTimeSpanAnnualDay.textContent = '0:00';
                    }
                });

                audioElementAnnualDay.addEventListener('ended', () => {
                    console.log(`Faixa ${annualDayAudioPlaylist[currentAnnualDayAudioIndex].ref} terminou.`);
                    currentAnnualDayAudioIndex++;
                    // Verifica se há mais faixas ou se o loop está ativo
                    if (currentAnnualDayAudioIndex < annualDayAudioPlaylist.length) {
                        loadAnnualDayTrack(currentAnnualDayAudioIndex);
                        audioElementAnnualDay.play();
                    } else if (isAnnualDayLooping) {
                        currentAnnualDayAudioIndex = 0; // Volta para o início da playlist
                        loadAnnualDayTrack(currentAnnualDayAudioIndex);
                        audioElementAnnualDay.play();
                    } else { // Fim da playlist e sem loop
                        playPauseIconAnnualDay.classList.remove('fa-pause-circle');
                        playPauseIconAnnualDay.classList.add('fa-play-circle');
                        currentAnnualDayAudioIndex = 0; // Reseta o índice para o início
                    }
                });

                progressBarAreaAnnualDay.addEventListener('click', (e) => {
                    if (!isNaN(audioElementAnnualDay.duration) && audioElementAnnualDay.duration > 0) {
                        const containerWidth = progressBarAreaAnnualDay.clientWidth;
                        const clickX = e.clientX - progressBarAreaAnnualDay.getBoundingClientRect().left;
                        const percentage = (clickX / containerWidth);
                        audioElementAnnualDay.currentTime = audioElementAnnualDay.duration * percentage;
                    }
                });

                // Loop Icon
                loopIconAnnualDay.style.color = isAnnualDayLooping ? '#C6A66C' : '#ccc';
                loopIconAnnualDay.addEventListener('click', () => {
                    isAnnualDayLooping = !isAnnualDayLooping;
                    loopIconAnnualDay.style.color = isAnnualDayLooping ? '#C6A66C' : '#ccc';
                    console.log(`Loop anual: ${isAnnualDayLooping}`);
                });

            } else {
                console.warn("Elementos do player de audio customizado para leitura do dia anual não encontrados ou playlist vazia. Player oculto.");
                if (audioPlayerSectionAnnualDay) audioPlayerSectionAnnualDay.style.display = 'none';
            }
            
            // Lógica para o botão "Marcar como Lido" (mantida)
            if (completedAnnualDays.has(dayNumber)) {
                markAsReadButton.classList.add('marked');
                markAsReadButton.disabled = true;
                readStatusMessage.textContent = "Dia já marcado como lido.";
                readStatusMessage.classList.add('success');
            } else {
                markAsReadButton.addEventListener('click', () => {
                    completedAnnualDays.add(dayNumber);
                    saveCompletedAnnualDays();
                    markAsReadButton.classList.add('marked');
                    markAsReadButton.disabled = true;
                    readStatusMessage.textContent = "Dia marcado como lido!";
                    readStatusMessage.classList.add('success');
                });
            }

        } else {
             const errorMessage = `Não foi possível encontrar o plano de leitura para o Dia ${dayNumber}.`;
             annualDayHeaderTitle.textContent = "Erro";
             annualDayContentDiv.insertBefore(document.createRange().createContextualFragment(`<p style='color:red; text-align:center;'>${errorMessage}</p>`), annualDayContentDiv.querySelector('.mark-as-read-section'));
             console.error(errorMessage, dayInfo);

             const floatingStudyButton = document.querySelector('.floating-study-button');
             if(floatingStudyButton) floatingStudyButton.style.display = 'none';

              backToAnnualPlanLink.href = `anual.html`;

             const audioPlayerSectionAnnualDay = document.querySelector('.audio-player-section');
             if(audioPlayerSectionAnnualDay) audioPlayerSectionAnnualDay.style.display = 'none';
        }

         if (backToAnnualPlanLink && !dayInfo) {
              backToAnnualPlanLink.href = `anual.html`;
         }
    }


    // --- Lógica para a Página de Estudo (study.html) ---
    // Esta lógica está em /site/js/study.js e não é gerenciada por este script.js


    // --- Lógica para outras páginas (index.html, selection.html, devocional.html, musicas.html) ---
    const splashContainer = document.querySelector('.splash-container');
    const startButton = document.getElementById('startButton');
    if (splashContainer && startButton) {
        console.log("Inicializando lógica da página inicial...");
        startButton.addEventListener('click', () => {
            window.location.href = 'selection.html';
        });
    }

    const selectionContainer = document.querySelector('.selection-container');
    const dailyReadingCard = document.getElementById('dailyReadingCard');
    const annualStudyCard = document.getElementById('annualStudyCard');
   const devocionalCard = document.getElementById('devocionalCard');
   const quizGameCard = document.getElementById('quizGameCard'); // NOVO: Referência ao card do quiz

   if (selectionContainer && dailyReadingCard && annualStudyCard) {
    console.log("Inicializando lógica da página de seleção...");
    dailyReadingCard.addEventListener('click', () => {
        window.location.href = 'livros.html';
    });
    annualStudyCard.addEventListener('click', () => {
        window.location.href = 'anual.html';
    });
    if (devocionalCard) {
        devocionalCard.addEventListener('click', () => {
            window.location.href = 'devocional.html';
        });
    }
    if (quizGameCard) { // ALTERADO: Agora é o card do quiz
        quizGameCard.addEventListener('click', () => {
            window.location.href = 'quiz.html'; // Leva para a página do quiz
        });
    }
    navItems.forEach(item => { item.classList.remove('active'); });
}

}); // Fim do DOMContentLoaded

// --- END OF FILE script.js ---