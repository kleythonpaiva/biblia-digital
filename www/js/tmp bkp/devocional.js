// --- START OF FILE devocional.js ---

// ALTO: Defina a URL base do seu servidor de backend agora no Render.
// Utilize a URL fornecida pelo Render para sua API.
const BACKEND_BASE_URL = 'https://api-biblia.onrender.com'; // <-- ALTERADO AQUI!

// Variáveis para armazenar os elementos HTML do devocional
const devotionalDateElement = document.getElementById('devocionalDate');
const devotionalVerseRefElement = document.getElementById('devocionalVerseRef');
const devotionalVerseTextElement = document.getElementById('devocionalVerseText');
const devotionalReflectionElement = document.getElementById('devocionalReflection');
const devotionalPrayerElement = document.getElementById('devocionalPrayer');

// Caminho para a GIF de carregamento (já corrigido para Firebase)
const loadingGifPath = '/images/loading.gif';

// Variável para armazenar os dados da Bíblia (carregados uma vez)
let bibleDataForDevotional = null;
let bibleBooksArrayForDevotional = [];

// Função para formatar a data atual
function getFormattedDate() {
    const today = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return today.toLocaleDateString('pt-BR', options);
}

// Pseudo-gerador de números aleatórios para consistência diária
// Usa a data como "seed" para garantir o mesmo número aleatório a cada dia
function mulberry32(seed) {
    return function() {
        seed |= 0;
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = (t = t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t >>> 14;
        return ((t >>> 0) / 4294967296);
    }
}

// Função para obter um versículo aleatório do dia
async function getDailyVerse(booksArray) {
    if (!booksArray || booksArray.length === 0) {
        console.error("Dados da Bíblia não disponíveis para gerar versículo diário.");
        return null;
    }

    const today = new Date();
    const seed = parseInt(`${today.getFullYear()}${today.getMonth() + 1}${today.getDate()}`, 10);
    const random = mulberry32(seed);

    // Seleciona um livro aleatório
    const randomBookIndex = Math.floor(random() * booksArray.length);
    const book = booksArray[randomBookIndex];

    if (!book || !book.capitulos || book.capitulos.length === 0) {
        return getDailyVerse(booksArray); 
    }

    // Seleciona um capítulo aleatório dentro do livro
    const randomChapterIndex = Math.floor(random() * book.capitulos.length);
    const chapter = book.capitulos[randomChapterIndex];

    if (!chapter || chapter.length === 0) {
        return getDailyVerse(booksArray);
    }

    // Seleciona um versículo aleatório dentro do capítulo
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


// Função para carregar o arquivo biblialivre.json
async function loadBibleDataForDevotional() {
    if (typeof bibleBooksArray !== 'undefined' && bibleBooksArray && bibleBooksArray.length > 0) {
        bibleDataForDevotional = bibleData; 
        bibleBooksArrayForDevotional = bibleBooksArray; 
        console.log("Dados da Bíblia reutilizados de script.js para devocional.");
        return true;
    }

    try {
        // Caminho ABSOLUTO para biblialivre.json (já corrigido para Firebase)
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


// Função para chamar a API Gemini (backend) e obter o devocional
async function fetchDevotionalFromAI(verse) {
    const prompt = `Gere um devocional cristão diário com base no seguinte versículo da Bíblia Almeida Corrigida Fiel (ACF):
    
    ${verse.reference}: ${verse.verseText}
    
    Estruture o devocional com os seguintes pontos:
    - Início da Reflexão: Uma introdução breve sobre o versículo, seguida da reflexão sobre o significado e a aplicação prática para a vida diária.
    - Início da Oração: Uma oração curta inspirada no versículo.
    
    Por favor, utilize os marcadores "Início da Reflexão:" e "Início da Oração:" exatamente como indicados para que eu possa separar as seções. O conteúdo da reflexão e oração pode ser em múltiplos parágrafos, se necessário. Não inclua saudação, encerramento geral, ou qualquer outra formatação além dos marcadores e quebras de linha.`;

    try {
        // ALTERADO: Usa a variável BACKEND_BASE_URL
        const response = await fetch(`${BACKEND_BASE_URL}/ask-ai`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ promptContent: prompt, selectedVerses: [verse.reference] })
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
        console.error("Erro na requisição de devocional à IA:", error);
        throw error;
    }
}

// Função para processar o texto da IA, extraindo reflexão e oração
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


// Função principal para carregar e exibir o devocional do dia
async function loadAndDisplayDevotional() {
    const todayKey = `dailyDevotional_${new Date().toISOString().slice(0, 10)}`; 
    const cachedDevotional = localStorage.getItem(todayKey);

    devotionalDateElement.textContent = getFormattedDate();

    const bibleLoaded = await loadBibleDataForDevotional();
    if (!bibleLoaded) {
        return; 
    }

    if (cachedDevotional) {
        console.log("Devocional carregado do cache.");
        const parsedDevotional = JSON.parse(cachedDevotional);
        
        devotionalVerseRefElement.textContent = parsedDevotional.verse.reference;
        devotionalVerseTextElement.textContent = parsedDevotional.verse.verseText;
        devotionalReflectionElement.innerHTML = parsedDevotional.reflectionHtml;
        devotionalPrayerElement.innerHTML = parsedDevotional.prayerHtml;
        return;
    }

    try {
        devotionalVerseRefElement.textContent = "Selecionando versículo...";
        devotionalVerseTextElement.textContent = ""; 
        devotionalReflectionElement.innerHTML = `<p><img src="/images/loading.gif" alt="Carregando..." class="loading-gif"> Gerando reflexão...</p>`; // Caminho corrigido
        devotionalPrayerElement.innerHTML = `<p><img src="/images/loading.gif" alt="Carregando..." class="loading-gif"> Gerando oração...</p>`; // Caminho corrigido

        const dailyVerse = await getDailyVerse(bibleBooksArrayForDevotional);
        if (!dailyVerse) {
            throw new Error("Não foi possível obter um versículo para o devocional.");
        }

        devotionalVerseRefElement.textContent = dailyVerse.reference;
        devotionalVerseTextElement.textContent = dailyVerse.verseText;

        const aiResponseText = await fetchDevotionalFromAI(dailyVerse);
        
        const { reflection, prayer } = parseAiDevotionalResponse(aiResponseText);

        devotionalReflectionElement.innerHTML = reflection;
        devotionalPrayerElement.innerHTML = prayer;

        const devotionalToCache = {
            verse: dailyVerse,
            reflectionHtml: reflection,
            prayerHtml: prayer
        };
        localStorage.setItem(todayKey, JSON.stringify(devotionalToCache));
        console.log("Devocional gerado e salvo no cache.");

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