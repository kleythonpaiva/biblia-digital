// --- START OF FILE devocional.js ---

// ALTO: A URL base do seu servidor de backend (Render).
// Use o domínio CORRETO para o seu próprio servidor: bibliadigital.kleyton.app.br
const BACKEND_BASE_URL = 'https://bibliadigital.kleyton.app.br/api'; // <-- DOMÍNIO CORRIGIDO AQUI!
//const BACKEND_BASE_URL = 'http://192.168.31.97/api'; // <-- PARA TESTES LOCAL COM VPN

const devotionalDateElement = document.getElementById('devocionalDate');
const devotionalVerseRefElement = document.getElementById('devocionalVerseRef');
const devotionalVerseTextElement = document.getElementById('devocionalVerseText');
const devotionalReflectionElement = document.getElementById('devocionalReflection');
const devotionalPrayerElement = document.getElementById('devocionalPrayer');

const loadingGifPath = '/images/loading.gif';

let bibleDataForDevotional = null;
let bibleBooksArrayForDevotional = [];

function getFormattedDate() {
    const today = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return today.toLocaleDateString('pt-BR', options);
}

function mulberry32(seed) {
    return function() {
        seed |= 0;
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = (t = t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t >>> 14;
        return ((t >>> 0) / 4294967296);
    }
}

async function getDailyVerse(booksArray) {
    if (!booksArray || booksArray.length === 0) {
        console.error("Dados da Bíblia não disponíveis para gerar versículo diário.");
        return null;
    }

    const today = new Date();
    const seed = parseInt(`${today.getFullYear()}${today.getMonth() + 1}${today.getDate()}`, 10);
    const random = mulberry32(seed);

    const randomBookIndex = Math.floor(random() * booksArray.length);
    const book = booksArray[randomBookIndex];

    if (!book || !book.capitulos || book.capitulos.length === 0) {
        return getDailyVerse(booksArray); 
    }

    const randomChapterIndex = Math.floor(random() * book.capitulos.length);
    const chapter = book.capitulos[randomChapterIndex];

    if (!chapter || chapter.length === 0) {
        return getDailyVerse(booksArray);
    }

    const randomVerseIndex = Math.floor(random() * chapter.length);
    const verseText = chapter[randomVerseIndex];
    const verseNumber = randomVerseIndex + 1;

    return {
        bookName: book.nome,
        bookAbbr: book.abrev,
        chapterNumber: randomChapterIndex + 1,
        verseNumber: verseNumber,
        verseText: verseText,
        reference: `${book.nome} ${randomChapterIndex + 1}:${verseNumber}`
    };
}


async function loadBibleDataForDevotional() {
    if (typeof bibleBooksArray !== 'undefined' && bibleBooksArray && bibleBooksArray.length > 0) {
        bibleDataForDevotional = bibleData; 
        bibleBooksArrayForDevotional = bibleBooksArray; 
        console.log("Dados da Bíblia reutilizados de script.js para devocional.");
        return true;
    }

    try {
        const response = await fetch('/biblialivre.json');
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar biblialivre.json para devocional: ${response.status} ${response.statusText}`);
        }
        const fullData = await response.json();

        if (fullData && Array.isArray(fullData) && fullData.length > 1) {
            bibleDataForDevotional = fullData;
            bibleBooksArrayForDevotional = fullData.slice(1);
            console.log("Dados da Bíblia carregados independentemente para devocional.");
            return true;
        } else {
            throw new Error("Estrutura inesperada no arquivo biblialivre.json para devocional.");
        }
    } catch (error) {
        console.error("Erro ao carregar dados da Bíblia para devocional:", error);
        devotionalVerseRefElement.textContent = "Erro ao carregar versículo.";
        devotionalVerseTextElement.textContent = "Não foi possível carregar o texto da Bíblia. Verifique sua conexão ou o arquivo biblialivre.json.";
        devotionalReflectionElement.innerHTML = `<p class="error-message">Erro ao gerar devocional: ${error.message}</p>`;
        devotionalPrayerElement.innerHTML = '';
        return false;
    }
}


async function fetchDevotionalFromServer(verse) {
    try {
        const response = await fetch(`${BACKEND_BASE_URL}/daily-devocional-api`, { 
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ verse: verse }) 
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `Erro do servidor: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        if (data.success) {
            return data.response; 
        } else {
            throw new Error(data.message || 'Resposta da IA não bem-sucedida.');
        }
    } catch (error) {
        console.error("Erro na requisição de devocional ao backend:", error);
        throw error;
    }
}

function parseAiDevotionalResponse(aiResponseText) {
    let reflectionContent = "";
    let prayerContent = "";

    const reflectionRegex = /Início da Reflexão:\s*([\s\S]*?)(?=Início da Oração:|$)/;
    const prayerRegex = /Início da Oração:\s*([\s\S]*)/;

    const reflectionMatch = aiResponseText.match(reflectionRegex);
    const prayerMatch = aiResponseText.match(prayerRegex);

    if (reflectionMatch && reflectionMatch[1]) {
        reflectionContent = reflectionMatch[1].trim();
    }
    if (prayerMatch && prayerMatch[1]) {
        prayerContent = prayerMatch[1].trim();
    }

    const formatParagraphs = (text) => {
        text = text.replace(/^[\s*"*]+|[\s*"*]+$/g, '');
        text = text.replace(/\*\*/g, '').replace(/\*/g, '');
        return text.split(/\n\s*\n/).filter(p => p.trim() !== '').map(p => `<p>${p.trim()}</p>`).join('');
    };

    return {
        reflection: formatParagraphs(reflectionContent) || '<p class="warning-message">Reflexão não encontrada ou vazia.</p>',
        prayer: formatParagraphs(prayerContent) || '<p class="warning-message">Oração não encontrada ou vazia.</p>'
    };
}


async function loadAndDisplayDevotional() {
    devotionalDateElement.textContent = getFormattedDate();

    const bibleLoaded = await loadBibleDataForDevotional();
    if (!bibleLoaded) {
        return; 
    }

    try {
        devotionalVerseRefElement.textContent = "Selecionando versículo...";
        devotionalVerseTextElement.textContent = ""; 
        devotionalReflectionElement.innerHTML = `<p><img src="${loadingGifPath}" alt="Carregando..." class="loading-gif"> Gerando reflexão...</p>`;
        devotionalPrayerElement.innerHTML = `<p><img src="${loadingGifPath}" alt="Carregando..." class="loading-gif"> Gerando oração...</p>`;

        const dailyVerse = await getDailyVerse(bibleBooksArrayForDevotional);
        if (!dailyVerse) {
            throw new Error("Não foi possível obter um versículo para o devocional.");
        }

        devotionalVerseRefElement.textContent = dailyVerse.reference;
        devotionalVerseTextElement.textContent = dailyVerse.verseText;

        const aiResponseText = await fetchDevotionalFromServer(dailyVerse);
        
        const { reflection, prayer } = parseAiDevotionalResponse(aiResponseText);

        devotionalReflectionElement.innerHTML = reflection;
        devotionalPrayerElement.innerHTML = prayer;

        console.log("Devocional gerado (ou recuperado do cache do servidor) e exibido.");

    } catch (error) {
        console.error("Erro ao gerar devocional:", error);
        devotionalReflectionElement.innerHTML = `<p class="error-message">Erro ao gerar devocional: ${error.message || 'Verifique o console para mais detalhes.'}</p>`;
        devotionalPrayerElement.innerHTML = '';
        devotionalVerseRefElement.textContent = "Erro!";
        devotionalVerseTextElement.textContent = "Falha ao carregar devocional.";
    }
}


document.addEventListener('DOMContentLoaded', loadAndDisplayDevotional);

// --- END OF FILE devocional.js ---