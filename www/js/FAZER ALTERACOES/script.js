// --- START OF FILE script.js ---

// Variáveis globais de DADOS (carregadas uma vez para todo o site)
let bibleData = null;
let bibleBooksArray = [];
let annualPlanData = null;
let completedAnnualDays = new Set();

// NOVO: Base de URL para os arquivos de áudio no servidor Nginx
const AUDIO_BASE_URL = 'https://bibliadigital.kleyton.app.br'; 
// Para testes locais no Zorin OS via VPN, use:
// const AUDIO_BASE_URL = 'http://192.168.31.97';


// NOVO: Importa módulos Capacitor (serão resolvidos apenas no contexto do app Capacitor)
// Estas variáveis serão preenchidas no DOMContentLoaded se o Capacitor estiver disponível.
let Filesystem = null;
let FileDownloader = null;


// --- Funções Auxiliares Comuns e Globais ---

function getAudioFolderName(bookAbbr) {
    if (!bibleBooksArray || bibleBooksArray.length === 0) {
        console.warn("Dados da Bíblia não carregados para obter nome da pasta de áudio.");
        return null;
    }
    const book = bibleBooksArray.find(b => b.abrev === bookAbbr);
    if (!book || !book.nome) return null; 

    let cleanedName = book.nome.toLowerCase();
    cleanedName = cleanedName.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); 
    cleanedName = cleanedName.replace(/ /g, ''); 
    return cleanedName;
}

function formatTime(seconds) {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

function getVerseText(verseRef) {
    if (!bibleBooksArray || bibleBooksArray.length === 0) {
        console.warn("Dados da Bíblia não carregados para buscar versículo.");
        return null;
    }

    const parts = verseRef.split('-');
    if (parts.length !== 3) {
        console.warn(`Formato de referência de versículo inválido: ${verseRef}`);
        return null;
    }

    const bookAbbr = parts[0];
    const chapterNum = parseInt(parts[1], 10);
    const verseNum = parseInt(parts[2], 10);

    const book = bibleBooksArray.find(b => b.abrev === bookAbbr);

    if (book && book.capitulos && book.capitulos[chapterNum - 1] && book.capitulos[chapterNum - 1][verseNum - 1]) {
        return {
            ref: `${book.nome} ${chapterNum}:${verseNum}`,
            text: book.capitulos[chapterNum - 1][verseNum - 1]
        };
    } else {
        console.warn(`Versículo não encontrado: ${verseRef}`);
        return null;
    }
}


// --- Funções de Lógica de Download/Reprodução de Áudio (Global) ---

async function getLocalAudioPath(bookAbbr, chapterNumber) {
    const downloadKey = `audio_${bookAbbr}_${chapterNumber}_downloaded`;
    const localPathKey = `audio_local_path_${bookAbbr}_${chapterNumber}`;

    if (localStorage.getItem(downloadKey) === 'true' && localStorage.getItem(localPathKey)) {
        return localStorage.getItem(localPathKey);
    }
    return null;
}

// NOVO: playAudio recebe todos os elementos que ele precisa para ser genérico
async function playAudio(bookAbbr, chapterNumber, chapterTitle, isAnnualDayPlaylist, playerElement, sourceElement, titleElement, downloadButtonElement, statusSpanElement) {
    console.log("DEBUG: Chamada playAudio.", { bookAbbr, chapterNumber, chapterTitle, isAnnualDayPlaylist }); 

    if (!playerElement || !sourceElement) {
        console.error("Erro em playAudio: Player de áudio ou source não encontrado na página para playAudio."); 
        return;
    }

    if (titleElement) {
        titleElement.textContent = chapterTitle;
    }

    const localAudioPath = await getLocalAudioPath(bookAbbr, chapterNumber);
    
    let audioUrl;
    if (localAudioPath) {
        audioUrl = localAudioPath;
        console.log(`DEBUG: Reproduzindo áudio local: ${audioUrl}`); 
    } else {
        const folderName = getAudioFolderName(bookAbbr);
        if (!folderName) {
            console.error(`Erro em playAudio: Pasta de áudio não encontrada para o livro: ${bookAbbr}`); 
            return;
        }
        audioUrl = `${AUDIO_BASE_URL}/audios/${folderName}/capitulo${chapterNumber}.ogg`;
        console.log(`DEBUG: Reproduzindo áudio online: ${audioUrl}`); 
    }

    sourceElement.src = audioUrl; // Usa o elemento source passado
    playerElement.load();
    playerElement.play().catch(e => {
        console.error("Erro ao tentar tocar áudio em playAudio:", e); 
        if (!isAnnualDayPlaylist) {
             alert("Não foi possível reproduzir o áudio. Pode estar offline ou o arquivo não foi encontrado.");
        }
    });

    if (downloadButtonElement && window.location.pathname.includes('read-chapter.html')) {
        updateDownloadButtonStatus(bookAbbr, chapterNumber, downloadButtonElement, statusSpanElement); 
        downloadButtonElement.onclick = null; 
        downloadButtonToUse.onclick = () => handleDownloadClick(bookAbbr, chapterNumber, getAudioFolderName(bookAbbr), downloadButtonElement, statusSpanElement);
    }
}


async function handleDownloadClick(bookAbbr, chapterNumber, folderName, downloadButton, statusSpan) { 
    if (!window.Capacitor || !Filesystem || !FileDownloader) {
        alert("A funcionalidade de download de áudio só está disponível no aplicativo móvel.");
        return;
    }

    const localAudioPath = await getLocalAudioPath(bookAbbr, chapterNumber);
    if (localAudioPath) {
        alert("Este áudio já está baixado!");
        return;
    }

    const remoteUrl = `${AUDIO_BASE_URL}/audios/${folderName}/capitulo${chapterNumber}.ogg`;
    const fileName = `capitulo${chapterNumber}.ogg`;
    const directory = `audio_offline/${folderName}`; 

    try {
        downloadButton.disabled = true;
        statusSpan.textContent = 'Baixando...';
        statusSpan.style.color = '#fff';

        const downloadResult = await FileDownloader.downloadFile({
            url: remoteUrl,
            fileName: fileName,
            dir: directory 
        });

        if (downloadResult && downloadResult.path) { 
            const finalPath = downloadResult.path; 
            localStorage.setItem(`audio_${bookAbbr}_${chapterNumber}_downloaded`, 'true');
            localStorage.setItem(`audio_local_path_${bookAbbr}_${chapterNumber}`, finalPath);
            statusSpan.textContent = 'Baixado! ✅';
            statusSpan.style.color = '#4CAF50';
            alert("Áudio baixado com sucesso! Agora disponível offline.");
            // NOVO: Chama updateDownloadButtonStatus para o player da página de leitura de capítulo
            const audioPlayerTitleElement = document.getElementById('audio-chapter-title');
            if (audioPlayerTitleElement) {
                // Passa os elementos EXATOS que foram usados na inicialização da página
                updateDownloadButtonStatus(bookAbbr, chapterNumber, downloadButton, statusSpan); 
                // A chamada para playAudio pode não ser necessária aqui se o player já está tocando
                // playAudio(bookAbbr, chapterNumber, audioPlayerTitleElement.textContent, false, document.getElementById('audio-player'), document.getElementById('audio-source'), audioPlayerTitleElement, downloadButton, statusSpan);
            }
        } else {
            throw new Error("Download falhou ou retornou caminho inválido.");
        }

    } catch (error) {
        console.error("Erro durante o download do áudio:", error);
        statusSpan.textContent = 'Erro no download ❌';
        statusSpan.style.color = '#f44336';
        alert(`Erro ao baixar áudio: ${error.message}.`);
    } finally {
        downloadButton.disabled = false;
        setTimeout(() => statusSpan.textContent = '', 3000);
    }
}

async function updateDownloadButtonStatus(bookAbbr, chapterNumber, downloadButton, statusSpan) { 
    if (!downloadButton) return;

    const downloaded = localStorage.getItem(`audio_${bookAbbr}_${chapterNumber}_downloaded`) === 'true';
    if (downloaded) {
        downloadButton.innerHTML = '<i class="fas fa-check-circle"></i> Baixado';
        downloadButton.disabled = true;
        downloadButton.classList.add('downloaded');
        if(statusSpan) statusSpan.textContent = '';
    } else {
        downloadButton.innerHTML = '<i class="fas fa-download"></i> Baixar Áudio';
        downloadButton.disabled = false;
        downloadButton.classList.remove('downloaded');
        if(statusSpan) statusSpan.textContent = '';
    }
}


// --- Funções de Carregamento de Dados (Globais) ---

async function loadBibleData() {
    console.log("DEBUG: Iniciando loadBibleData."); 
    if (bibleData) {
        console.log("DEBUG: bibleData já carregado em memória."); 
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

async function loadAnnualPlanData() {
    console.log("DEBUG: Iniciando loadAnnualPlanData."); 
    if (annualPlanData) {
        console.log("DEBUG: annualPlanData já carregado em memória."); 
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

function loadCompletedAnnualDays() {
    console.log("DEBUG: Iniciando loadCompletedAnnualDays."); 
    const storedDays = localStorage.getItem('bibleApp_completedDays');
    if (storedDays) {
        try {
            const parsedDays = JSON.parse(storedDays);
            if (Array.isArray(parsedDays)) {
                completedAnnualDays = new Set(parsedDays); 
                console.log(`Dias completos carregados do localStorage: ${completedAnnualDays.size}`);
            } else {
                console.warn("Dados em 'bibleApp_completedDays' no localStorage não são um array. Resetando.");
                localStorage.removeItem('bibleApp_completedDays');
            }
        } catch (e) {
            console.error("Erro ao parsear dias completos do localStorage:", e);
            localStorage.removeItem('bibleApp_completedDays'); 
        }
    } else {
        console.log("Nenhum dia completo encontrado no localStorage.");
    }
}

function saveCompletedAnnualDays() {
    localStorage.setItem('bibleApp_completedDays', JSON.stringify(Array.from(completedAnnualDays)));
    console.log(`Dias completos salvos no localStorage: ${completedAnnualDays.size}`);
}


// --- Funções de Inicialização de Página Específicas (Chamadas no DOMContentLoaded) ---

async function initLivrosPage() {
    console.log("DEBUG: initLivrosPage chamada."); 
    const bookListContainer = document.querySelector('.book-list-container');
    if (bookListContainer) {
        console.log("Inicializando lógica da página de livros...");
        bookListContainer.innerHTML = '';
        bibleBooksArray.forEach(bookInfo => { 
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
    } else { console.warn("DEBUG: bookListContainer não encontrado para initLivrosPage."); } 
}

async function initChaptersPage() {
    console.log("DEBUG: initChaptersPage chamada."); 
    const chapterListContainer = document.getElementById('chapter-list');
    const bookNameDisplay = document.getElementById('book-name-display');
    if (chapterListContainer && bookNameDisplay) {
        console.log("Inicializando lógica da página de capítulos...");
        chapterListContainer.innerHTML = '';
        const params = new URLSearchParams(window.location.search);
        const bookId = params.get('book');
        const bookInfo = bibleBooksArray.find(book => book.abrev === bookId); 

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
    } else { console.warn("DEBUG: chapterListContainer ou bookNameDisplay não encontrado para initChaptersPage."); } 
}

async function initReadChapterPage() {
    console.log("DEBUG: initReadChapterPage chamada."); 
    // Mover todas as referências a elementos para dentro desta função
    const bibleTextContentDiv = document.getElementById('bible-text-content');
    const headerChapterTitle = document.getElementById('header-chapter-title');
    const backToChaptersLink = document.getElementById('back-to-chapters');
    const bookDropdown = document.getElementById('bookDropdown');
    const chapterDropdown = document.getElementById('chapterDropdown');
    const selectedBookDisplaySpan = document.getElementById('selectedBookDisplay');
    const selectedChapterDisplaySpan = document.getElementById('selectedChapterDisplay');
    const bookOptionsList = document.getElementById('bookOptionsList'); 
    const chapterOptionsList = document.getElementById('chapterOptionsList'); 
    
    // Referências aos elementos de áudio customizados para read-chapter.html
    const audioPlayerElement = document.getElementById('audio-player');
    const audioSourceElement = document.getElementById('audio-source'); 
    const audioChapterTitleElement = document.getElementById('audio-chapter-title');
    const downloadAudioButtonElement = document.getElementById('download-audio-button');
    const downloadStatusSpanElement = document.getElementById('download-status');

    const playPauseIcon = document.querySelector('.audio-player-card .play-pause-icon'); 
    const progressBar = document.querySelector('.progress-bar');
    const progressBarArea = document.querySelector('.progress-bar-area');
    const currentTimeSpan = document.querySelector('.time-display .current-time');
    const totalTimeSpan = document.querySelector('.time-display .total-time');
    const volumeIcon = document.querySelector('.player-controls .volume-icon');
    const loopIcon = document.querySelector('.player-controls .loop-icon');


    if (bibleTextContentDiv && headerChapterTitle && backToChaptersLink && bookDropdown && chapterDropdown && selectedBookDisplaySpan && selectedChapterDisplaySpan && bookOptionsList && chapterOptionsList && audioPlayerElement && audioSourceElement && audioChapterTitleElement && downloadAudioButtonElement && downloadStatusSpanElement) { 
        console.log("DEBUG: Todos os elementos essenciais da página de leitura encontrados."); 

        const params = new URLSearchParams(window.location.search);
        const currentBookAbbr = params.get('book'); 
        const currentChapterNumber = parseInt(params.get('chapter')); 

        const bookInfo = bibleBooksArray.find(book => book.abrev === currentBookAbbr);

        if (bookInfo && !isNaN(currentChapterNumber) && currentChapterNumber > 0 && bookInfo.capitulos && bookInfo.capitulos[currentChapterNumber - 1]) {
            console.log("DEBUG: Livro e capítulo válidos encontrados nos dados da Bíblia."); 
            const chapterVersesArray = bookInfo.capitulos[currentChapterNumber - 1];

            headerChapterTitle.textContent = `${bookInfo.nome} ${currentChapterNumber}`;
            document.title = `Bíblia Digital - ${bookInfo.nome} ${currentChapterNumber}`;

            // Popula o dropdown de livros
            bookOptionsList.innerHTML = ''; 
            bibleBooksArray.forEach(book => {
                const li = document.createElement('li');
                li.textContent = book.nome;
                li.dataset.bookAbbr = book.abrev;
                if (book.abrev === currentBookAbbr) {
                    li.classList.add('active-option');
                    selectedBookDisplaySpan.textContent = book.nome;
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

            // Função para popular o dropdown de capítulos
            const populateChapterDropdown = (selectedBook) => {
                chapterOptionsList.innerHTML = '';
                if (selectedBook && selectedBook.capitulos) {
                    for (let i = 1; i <= selectedBook.capitulos.length; i++) {
                        const li = document.createElement('li');
                        li.textContent = `Capítulo ${i}`;
                        li.dataset.chapterNum = i;
                        if (i === currentChapterNumber) {
                            li.classList.add('active-option');
                            selectedChapterDisplaySpan.textContent = `${i}`;
                        }
                        chapterOptionsList.appendChild(li);

                        li.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const newChapterNum = parseInt(e.target.dataset.chapterNum, 10);
                            if (newChapterNum === currentChapterNumber) {
                                chapterDropdown.classList.remove('open');
                                return;
                            }
                            window.location.href = `read-chapter.html?book=${selectedBook.abrev}&chapter=${newChapterNum}`;
                        });
                    }
                } else {
                    selectedChapterDisplaySpan.textContent = 'N/A';
                }
            };
            populateChapterDropdown(bookInfo); 

            // Event Listeners para abrir/fechar dropdowns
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

            // Chama a função playAudio centralizada para o player de capítulo único
            playAudio(currentBookAbbr, currentChapterNumber, `${bookInfo.nome} ${currentChapterNumber}`, false, audioPlayerElement, audioSourceElement, audioChapterTitleElement, downloadAudioButtonElement, downloadStatusSpanElement);


            // Limpa o conteúdo existente ANTES de adicionar novos versículos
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
            bibleTextContentDiv.innerHTML = versesHtml; 


            backToChaptersLink.href = `chapters.html?book=${currentBookAbbr}`;

            // Inicializa controles de áudio customizados para read-chapter.html
            if (audioPlayerElement && playPauseIcon && progressBar && progressBarArea && currentTimeSpan && totalTimeSpan) {
                console.log("Inicializando controles de audio customizados para read-chapter.html...");
                 playPauseIcon.addEventListener('click', () => {
                      if (audioPlayerElement.paused) { audioPlayerElement.play(); playPauseIcon.classList.remove('fa-play-circle'); playPauseIcon.classList.add('fa-pause-circle'); }
                      else { audioPlayerElement.pause(); playPauseIcon.classList.remove('fa-pause-circle'); playPauseIcon.classList.add('fa-play-circle'); }
                  });
                  audioPlayerElement.addEventListener('timeupdate', () => { 
                      const progress = (audioPlayerElement.currentTime / audioPlayerElement.duration) * 100;
                      progressBar.style.width = progress + '%';
                      currentTimeSpan.textContent = formatTime(audioPlayerElement.currentTime);
                  });
                  audioPlayerElement.addEventListener('loadedmetadata', () => { 
                       if (!isNaN(audioPlayerElement.duration)) { totalTimeSpan.textContent = formatTime(audioPlayerElement.duration); }
                       else { totalTimeSpan.textContent = '0:00'; }
                  });
                  audioPlayerElement.addEventListener('ended', () => { 
                      playPauseIcon.classList.remove('fa-pause-circle'); playPauseIcon.classList.add('fa-play-circle');
                      audioPlayerElement.currentTime = 0; progressBar.style.width = '0%'; currentTimeSpan.textContent = '0:00';
                  });
                 progressBarArea.addEventListener('click', (e) => {
                      if (!isNaN(audioPlayerElement.duration) && audioPlayerElement.duration > 0) { 
                         const containerWidth = progressBarArea.clientWidth;
                         const clickX = e.clientX - progressBarArea.getBoundingClientRect().left;
                         const percentage = (clickX / containerWidth);
                         audioPlayerElement.currentTime = audioPlayerElement.duration * percentage; 
                      }
                 });
                  if (volumeIcon) {
                      let currentVolume = 1;
                       volumeIcon.addEventListener('click', () => {
                           if (audioPlayerElement.volume > 0) { currentVolume = audioPlayerElement.volume; audioPlayerElement.volume = 0; volumeIcon.classList.remove('fa-volume-up','fa-volume-down'); volumeIcon.classList.add('fa-volume-mute'); }
                           else { audioPlayerElement.volume = currentVolume > 0 ? currentVolume : 1; volumeIcon.classList.remove('fa-volume-mute'); if (audioPlayerElement.volume > 0.5) { volumeIcon.classList.add('fa-volume-up'); } else if (audioPlayerElement.volume > 0) { volumeIcon.classList.add('fa-volume-down'); } else { volumeIcon.classList.add('fa-volume-up'); }}
                       });
                  }
                  if (loopIcon) {
                     loopIcon.style.color = '#C6A66C';
                      loopIcon.addEventListener('click', () => { audioPlayerElement.loop = !audioPlayerElement.loop; loopIcon.style.color = audioPlayerElement.loop ? '#C6A66C' : '#ccc'; });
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

             // A ativação da nav bar inferior será feita no final do DOMContentLoaded para cada página
             // navItems.forEach(item => { /* ... */ }); // Comentado aqui pois já está no final

        } else {
             headerChapterTitle.textContent = "Erro";
             bibleTextContentDiv.innerHTML = "<p style='color:red; text-align:center;'>Capítulo ou Livro não encontrado nos dados da Bíblia ou elementos da página ausentes.</p>";
             console.error(`Livro "${currentBookAbbr}" Capítulo "${currentChapterNumber}" não encontrado nos dados da Bíblia ou elementos da página read-chapter.html não encontrados.`);
              const audioPlayerSection = document.querySelector('.audio-player-section'); if(audioPlayerSection) audioPlayerSection.style.display = 'none';
              const floatingStudyButton = document.querySelector('.floating-study-button'); if(floatingStudyButton) floatingStudyButton.style.display = 'none';
        }
    } else { 
        console.warn("DEBUG: Página read-chapter.html: Um ou mais elementos essenciais NÃO encontrados."); 
        // Ocultar elementos se não encontrados para evitar erros visuais
        const audioPlayerSection = document.querySelector('.audio-player-section');
        if(audioPlayerSection) audioPlayerSection.style.display = 'none';
        const floatingStudyButton = document.querySelector('.floating-study-button');
        if(floatingStudyButton) floatingStudyButton.style.display = 'none';
        const infoBar = document.getElementById('chapter-navigation-bar');
        if(infoBar) infoBar.style.display = 'none';
        const headerChapter = document.querySelector('.header-chapter');
        if(headerChapter) { // Acessa apenas se headerChapter existir
            const headerTitle = headerChapter.querySelector('h1');
            if (headerTitle) headerTitle.textContent = "Erro de Carregamento"; // ALTERADO: Acessa o h1
        }
        const bibleTextContentDiv = document.getElementById('bible-text-content');
        if(bibleTextContentDiv) bibleTextContentDiv.innerHTML = "<p style='color:red; text-align:center;'>Erro ao carregar elementos da página. Verifique o console.</p>";
    }


    // NOVO: Função para inicializar a página anual
    async function initAnualPage() { 
        console.log("DEBUG: initAnualPage chamada."); 
        const anualDaysGridContainer = document.getElementById('anual-days-grid');
        if (anualDaysGridContainer) {
            console.log("Inicializando lógica da página anual...");
            anualDaysGridContainer.innerHTML = '';

            const totalDays = annualPlanData.length; // Usar annualPlanData global

            if (totalDays > 0) {
                 let daysHtml = '';
                 annualPlanData.forEach(dayInfo => {
                      const dayNumber = dayInfo.day;
                      const firstReading = dayInfo.readings && dayInfo.readings.length > 0 ? dayInfo.readings : null;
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

             // Lógica de ativação da nav bar para esta página
             const currentNavItems = document.querySelectorAll('.bottom-nav .nav-item'); // Obtém os navItems novamente
             currentNavItems.forEach(item => {
                  const spanText = item.querySelector('span').textContent;
                  if (spanText === 'Plano') { // Ou 'Áudio' se você usa esse texto no HTML para o plano
                      item.classList.add('active');
                  } else {
                      item.classList.remove('active');
                  }
             });
        } else {
            console.warn("DEBUG: Página anual.html: Elemento anualDaysGridContainer não encontrado."); 
        }
    }


    // NOVO: Função para inicializar a página de leitura do dia anual
    async function initAnnualDayReadingPage() {
        console.log("DEBUG: initAnnualDayReadingPage chamada."); 
        // Mover variáveis de elementos para dentro da função da página
        const annualDayContentDiv = document.getElementById('annual-day-content');
        const annualDayHeaderTitle = document.getElementById('annual-day-header-title');
        const backToAnnualPlanLink = document.getElementById('back-to-annual-plan');
        const annualDayPageHomeButton = document.querySelector('.header-annual-day .home-button');
        const markAsReadButton = document.getElementById('markAsReadButton');
        const readStatusMessage = document.getElementById('readStatusMessage');
        
        // Elementos de ÁUDIO PARA LEITURA DO DIA ANUAL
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
            console.log("DEBUG: Todos os elementos essenciais da página de leitura do dia anual encontrados."); 
            
            const initialPlaceholder = annualDayContentDiv.querySelector('p');
            if (initialPlaceholder && initialPlaceholder.textContent.includes('Carregando leitura do dia...')) {
                initialPlaceholder.remove();
            }

            const params = new URLSearchParams(window.location.search);
            const dayNumber = parseInt(params.get('day'));

            const dayInfo = annualPlanData.find(day => day.day === dayNumber);


            if (dayInfo && dayInfo.readings && Array.isArray(dayInfo.readings)) {
                 console.log(`Encontrada leitura para o Dia ${dayNumber}:`, dayInfo.readings);

                 let annualDayHtml = '';
                 let headerReadingRange = '';
                 annualDayAudioPlaylist = []; 

                 dayInfo.readings.forEach((reading, index) => {
                     const bookId = reading.book_abrev;
                     const chapterStart = reading.chapter_start;
                     const chapterEnd = reading.chapter_end;
                     const verseStart = reading.verse_start;
                     const verseEnd = reading.verse_end;

                      const bookInfo = bibleBooksArray.find(book => book.abrev === bookId); 

                      if (bookInfo && !isNaN(chapterStart) && chapterStart > 0 && !isNaN(chapterEnd) && chapterEnd >= chapterStart) {

                           if (index > 0) headerReadingRange += "; ";
                           headerReadingRange += `${bookInfo.nome} ${chapterStart}`;
                           if (chapterStart !== chapterEnd) {
                               headerReadingRange += ` ao ${chapterEnd}`;
                           }
                           else if (verseStart !== undefined && verseEnd !== undefined) {
                                headerReadingRange += `:${verseStart}-${verseEnd}`;
                           }
                           
                           for (let i = chapterStart; i <= chapterEnd; i++) {
                               const chapterNumber = i;

                               const folderName = getAudioFolderName(bookInfo.abrev); 
                               const audioSrc = `${AUDIO_BASE_URL}/audios/${folderName}/capitulo${chapterNumber}.ogg`;
                               annualDayAudioPlaylist.push({ src: audioSrc, ref: `${bookInfo.nome} ${chapterNumber}`, bookAbbr: bookInfo.abrev, chapterNum: chapterNumber });

                               if (bookInfo.capitulos && bookInfo.capitulos[chapterNumber - 1] !== undefined) {
                                    const chapterVersesArray = bookInfo.capitulos[chapterNumber - 1];

                                    let currentChapterTitleForDisplay = `${bookInfo.nome} ${chapterNumber}`;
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

                const audioPlayerSectionAnnualDay = document.querySelector('.audio-player-section');
                if (audioElementAnnualDay && playPauseIconAnnualDay && progressBarAnnualDay && progressBarAreaAnnualDay && currentTimeSpanAnnualDay && totalTimeSpanAnnualDay && volumeIconAnnualDay && loopIconAnnualDay && audioTrackTitleAnnualDay && annualDayAudioPlaylist.length > 0) {
                    console.log("Inicializando controles de audio para leitura do dia anual (playlist)...");

                    function loadAnnualDayTrack(index) {
                        if (index >= 0 && index < annualDayAudioPlaylist.length) {
                            const track = annualDayAudioPlaylist[index];
                            playAudio(track.bookAbbr, track.chapterNum, track.ref, true, audioElementAnnualDay, null, audioTrackTitleAnnualDay, null, null); 
                        } else {
                            audioElementAnnualDay.pause();
                            playPauseIconAnnualDay.classList.remove('fa-pause-circle');
                            playPauseIconAnnualDay.classList.add('fa-play-circle');
                            audioElementAnnualDay.currentTime = 0;
                            progressBarAnnualDay.style.width = '0%';
                            currentTimeSpanAnnualDay.textContent = '0:00';
                            if (isAnnualDayLooping) {
                                currentAnnualDayAudioIndex = 0;
                                loadAnnualDayTrack(currentAnnualDayAudioIndex);
                                audioElementAnnualDay.play();
                            } else {
                                currentAnnualDayAudioIndex = 0;
                            }
                        }
                    }

                    loadAnnualDayTrack(currentAnnualDayAudioIndex);


                    playPauseIconAnnualDay.addEventListener('click', () => {
                        if (audioElementAnnualDay.paused) {
                            if (audioElementAnnualDay.currentTime >= audioElementAnnualDay.duration && annualDayAudioPlaylist.length > 0) {
                                 currentAnnualDayAudioIndex = 0;
                                 loadAnnualDayTrack(currentAnnualDayAudioIndex);
                            } else if (audioElementAnnualDay.src.includes('undefined') || !audioElementAnnualDay.src) { 
                                loadAnnualDayTrack(currentAnnualDayAudioIndex);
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
                        if (currentAnnualDayAudioIndex < annualDayAudioPlaylist.length) {
                            loadAnnualDayTrack(currentAnnualDayAudioIndex);
                            audioElementAnnualDay.play();
                        } else if (isAnnualDayLooping) {
                            currentAnnualDayAudioIndex = 0; 
                            loadAnnualDayTrack(currentAnnualDayAudioIndex);
                            audioElementAnnualDay.play();
                        } else { 
                            playPauseIconAnnualDay.classList.remove('fa-pause-circle');
                            playPauseIconAnnualDay.classList.add('fa-play-circle');
                            currentAnnualDayAudioIndex = 0; 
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

    // NOVO: Função para inicializar a página de Estudo
    async function initStudyPage() {
        console.log("DEBUG: initStudyPage chamada.");
        const studyNavItem = document.getElementById('nav-item-estudo');
        if (studyNavItem) studyNavItem.classList.add('active');
    }

    // NOVO: Função para inicializar a página de Devocional
    async function initDevocionalPage() {
        console.log("DEBUG: initDevocionalPage chamada.");
        const studyNavItem = document.getElementById('nav-item-estudo'); 
        if (studyNavItem) studyNavItem.classList.add('active');
    }

    // NOVO: Função para inicializar a página do Quiz
    async function initQuizPage() {
        console.log("DEBUG: initQuizPage chamada.");
        const studyNavItem = document.getElementById('nav-item-estudo'); 
        if (studyNavItem) studyNavItem.classList.add('active');
    }


    // --- Disparador das Funções de Inicialização de Página ---
    const path = window.location.pathname;
    console.log("DEBUG: Path atual:", path); 

    if (path.includes('read-chapter.html')) {
        initReadChapterPage();
    } else if (path.includes('livros.html')) {
        initLivrosPage();
    } else if (path.includes('chapters.html')) {
        initChaptersPage();
    } else if (path.includes('anual.html')) {
        initAnualPage();
    } else if (path.includes('annual-day-reading.html')) {
        initAnnualDayReadingPage();
    } else if (path.includes('index.html') || path === '/') { 
        initSplashPage();
    } else if (path.includes('selection.html')) {
        initSelectionPage();
    } else if (path.includes('study.html')) { 
        initStudyPage();
    } else if (path.includes('devocional.html')) { 
        initDevocionalPage();
    } else if (path.includes('quiz.html')) { 
        initQuizPage();
    } else {
        console.warn("DEBUG: Nenhuma função de inicialização específica encontrada para este path."); 
    }

    // --- Lógica de ativação da nav bar inferior (genérica, no final) ---
    // Esta lógica agora está integrada dentro das funções de inicialização de cada página
    // para garantir que 'navItems' seja encontrado no momento certo.
    // REMOVIDA AQUI, pois cada initPage() já ativa o item correto da nav bar.

}); // Fim do DOMContentLoaded principal

// --- END OF FILE script.js ---