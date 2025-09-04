// --- START OF FILE devocional.js ---

// Variáveis para armazenar os elementos HTML do devocional
const devotionalDateElement = document.getElementById('devocionalDate');
const devotionalVerseRefElement = document.getElementById('devocionalVerseRef');
const devotionalVerseTextElement = document.getElementById('devocionalVerseText');
const devotionalReflectionElement = document.getElementById('devocionalReflection');
const devotionalPrayerElement = document.getElementById('devocionalPrayer');

// Caminho para a GIF de carregamento
const loadingGifPath = '/biblia/images/loading.gif';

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
        // Se o livro não tiver capítulos válidos, tenta novamente
        // Isso pode levar a um loop infinito se todos os livros forem vazios, mas é improvável
        return getDailyVerse(booksArray); 
    }

    // Seleciona um capítulo aleatório dentro do livro
    const randomChapterIndex = Math.floor(random() * book.capitulos.length);
    const chapter = book.capitulos[randomChapterIndex];

    if (!chapter || chapter.length === 0) {
        // Se o capítulo não tiver versículos válidos, tenta novamente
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
    // Tenta usar a variável global já carregada pelo script.js
    if (typeof bibleBooksArray !== 'undefined' && bibleBooksArray && bibleBooksArray.length > 0) {
        bibleDataForDevotional = bibleData; 
        bibleBooksArrayForDevotional = bibleBooksArray; 
        console.log("Dados da Bíblia reutilizados de script.js para devocional.");
        return true;
    }

    // Caso script.js não tenha carregado ou esta página seja acessada diretamente (menos comum)
    try {
        const response = await fetch('/biblia/biblialivre.json'); // Caminho absoluto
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
        const response = await fetch('http://192.168.74.113:3000/ask-ai', {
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
            return data.response; // Retorna o texto completo gerado pela IA
        } else {
            throw new Error(data.message || 'Resposta da IA não bem-sucedida.');
        }
    } catch (error) {
        console.error("Erro na requisição de devocional à IA:", error);
        throw error; // Re-lança o erro para ser tratado pela função chamadora
    }
}

// Função para processar o texto da IA, extraindo reflexão e oração
function parseAiDevotionalResponse(aiResponseText) {
    let reflectionContent = "";
    let prayerContent = "";

    // Expressões regulares para encontrar os marcadores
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

    // Função auxiliar para limpar e formatar parágrafos
    const formatParagraphs = (text) => {
        // Remove aspas ou asteriscos indesejados no início/fim de linhas ou da string
        text = text.replace(/^[\s*"*]+|[\s*"*]+$/g, '');
        // Troca múltiplos newlines por um único para quebrar em parágrafos HTML
        return text.split(/\n\s*\n/).filter(p => p.trim() !== '').map(p => `<p>${p.trim()}</p>`).join('');
    };

    return {
        reflection: formatParagraphs(reflectionContent) || '<p class="warning-message">Reflexão não encontrada ou vazia.</p>',
        prayer: formatParagraphs(prayerContent) || '<p class="warning-message">Oração não encontrada ou vazia.</p>'
    };
}


// Função principal para carregar e exibir o devocional do dia
async function loadAndDisplayDevotional() {
    const todayKey = `dailyDevotional_${new Date().toISOString().slice(0, 10)}`; // Ex: "dailyDevotional_2023-10-27"
    const cachedDevotional = localStorage.getItem(todayKey);

    devotionalDateElement.textContent = getFormattedDate();

    // Tenta carregar os dados da Bíblia
    const bibleLoaded = await loadBibleDataForDevotional();
    if (!bibleLoaded) {
        return; // Sai se a Bíblia não foi carregada
    }

    if (cachedDevotional) {
        // Se houver devocional em cache para hoje, usa-o
        console.log("Devocional carregado do cache.");
        const parsedDevotional = JSON.parse(cachedDevotional);
        
        devotionalVerseRefElement.textContent = parsedDevotional.verse.reference;
        devotionalVerseTextElement.textContent = parsedDevotional.verse.verseText;
        devotionalReflectionElement.innerHTML = parsedDevotional.reflectionHtml;
        devotionalPrayerElement.innerHTML = parsedDevotional.prayerHtml;
        return;
    }

    // Se não houver cache, gera um novo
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

        const aiResponseText = await fetchDevotionalFromAI(dailyVerse);
        
        // NOVO: Processa a resposta da IA para extrair e formatar reflexão e oração
        const { reflection, prayer } = parseAiDevotionalResponse(aiResponseText);

        devotionalReflectionElement.innerHTML = reflection;
        devotionalPrayerElement.innerHTML = prayer;

        // Armazena no cache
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


// Inicia o processo quando o DOM estiver completamente carregado
document.addEventListener('DOMContentLoaded', loadAndDisplayDevotional);

// --- END OF FILE devocional.js ---