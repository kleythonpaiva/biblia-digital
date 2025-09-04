// --- START OF FILE study.js ---

// NOVO: Defina a URL base do seu servidor de backend.
// Use o IP do seu computador que está rodando o Node.js.
// Se você for acessar apenas do próprio computador, pode usar 'http://localhost:3000'.
// Se for acessar de outros dispositivos na mesma rede, use o IP do seu computador (ex: 'http://1992.168.0.113:3000').
const BACKEND_BASE_URL = 'http://192.168.18.3:3000'; // ALTO: Altere este IP para o IP real do seu computador

// Variável global para armazenar os dados da Bíblia (apenas no escopo de study.js)
let studyBibleData = null;
let studyBibleBooksArray = [];

// Função para carregar o arquivo biblialivre.json especificamente para study.js
async function loadStudyBibleData() {
    if (studyBibleData) {
        if (Array.isArray(studyBibleData) && studyBibleData.length > 1) {
            studyBibleBooksArray = studyBibleData.slice(1);
            console.log(`Dados da Bíblia já carregados para estudo.`);
            return studyBibleBooksArray;
        }
        studyBibleData = null;
        studyBibleBooksArray = [];
    }
    try {
        // Caminho ABSOLUTO para biblialivre.json
        const response = await fetch('/biblia/biblialivre.json');
        if (!response.ok) {
            throw new Error(`Erro HTTP ao carregar biblialivre.json em study.js: ${response.status} ${response.statusText}`);
        }
        const fullData = await response.json();

        if (fullData && Array.isArray(fullData) && fullData.length > 1) {
            studyBibleData = fullData;
            studyBibleBooksArray = fullData.slice(1);
            console.log(`Dados da Bíblia carregados para estudo: ${studyBibleBooksArray.length} livros.`);
            return studyBibleBooksArray;
        } else {
            throw new Error("Estrutura inesperada no biblialivre.json para study.js.");
        }

    } catch (error) {
        console.error("Erro fatal ao carregar dados da Bíblia para study.js:", error);
        document.getElementById('displayVersesContainer').textContent = "Erro ao carregar dados da Bíblia.";
        document.getElementById('selected-verses-text').innerHTML = "<p class='error-message'>Não foi possível carregar o texto da Bíblia para estudo. Por favor, tente novamente.</p>";
        return null;
    }
}

// Função para obter o texto de um versículo dado sua referência (ex: "GN-1-1")
function getVerseText(verseRef) {
    if (!studyBibleBooksArray || studyBibleBooksArray.length === 0) {
        console.warn("Dados da Bíblia não carregados em study.js para buscar versículo.");
        return null;
    }

    const parts = verseRef.split('-'); // Ex: ["GN", "1", "1"]
    if (parts.length !== 3) {
        console.warn(`Formato de referência de versículo inválido: ${verseRef}`);
        return null;
    }

    const bookAbbr = parts[0];
    const chapterNum = parseInt(parts[1], 10);
    const verseNum = parseInt(parts[2], 10);

    const book = studyBibleBooksArray.find(b => b.abrev === bookAbbr);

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


document.addEventListener('DOMContentLoaded', async () => {
    // Carrega os dados da Bíblia assim que a página de estudo é carregada
    const bibleDataLoaded = await loadStudyBibleData();
    if (!bibleDataLoaded) {
        return; // Interrompe se os dados da Bíblia não carregarem
    }

    const params = new URLSearchParams(window.location.search);
    const selectedVersesRaw = params.get('verses');
    const displayVersesContainer = document.getElementById('displayVersesContainer');
    const selectedVersesText = document.getElementById('selected-verses-text');
    
    const analyzeAIButton = document.getElementById('analyzeAIButton');
    const historicalContextButton = document.getElementById('historicalContextButton');
    const detailedAnalysisButton = document.getElementById('detailedAnalysisButton');
    const askAIButton = document.getElementById('sendAskAIButton'); // Botão de enviar pergunta
    const askAIPromptInput = document.getElementById('askAIPromptInput'); // Textarea da pergunta

    // Áreas de resposta
    const aiAnalysisContent = document.getElementById('aiAnalysisContent');
    const historicalContextContent = document.getElementById('historicalContextContent');
    const detailedAnalysisContent = document.getElementById('detailedAnalysisContent');
    const askAIResponse = document.getElementById('askAIResponse');

    // Mapeamento dos botões para suas respectivas áreas de resposta
    const responseAreaMap = {
        'analyzeAIButton': aiAnalysisContent,
        'historicalContextButton': historicalContextContent,
        'detailedAnalysisButton': detailedAnalysisContent,
        'sendAskAIButton': askAIResponse
    };

    const loadingGifPath = '/biblia/images/loading.gif'; // Caminho absoluto para a GIF de carregamento

    let selectedVersesArray = [];
    let versesWithText = []; // Armazenará referências e textos completos

    if (selectedVersesRaw) {
        selectedVersesArray = selectedVersesRaw.split(',').map(ref => ref.trim());
        
        selectedVersesArray.forEach(ref => {
            const verseData = getVerseText(ref);
            if (verseData) {
                versesWithText.push(verseData);
            }
        });

        displayVersesContainer.textContent = selectedVersesArray.join('; ');
        
        if (versesWithText.length > 0) {
            let versesDisplayHtml = '';
            versesWithText.forEach(v => {
                versesDisplayHtml += `<p><strong>${v.ref}:</strong> ${v.text}</p>`;
            });
            selectedVersesText.innerHTML = versesDisplayHtml;
        } else {
            selectedVersesText.innerHTML = `<p class="warning-message">Os versículos selecionados não puderam ser carregados ou encontrados no texto da Bíblia.</p>`;
        }

    } else {
        displayVersesContainer.textContent = 'Nenhum versículo selecionado.';
        selectedVersesText.innerHTML = `<p class="warning-message">Selecione versículos na página de leitura para obter análises específicas da IA.</p>`;
    }

    // --- Funções para Gerenciar a Visibilidade das Áreas de Resposta ---

    function hideAllResponseAreas() {
        Object.values(responseAreaMap).forEach(area => {
            if (area) {
                area.classList.remove('visible');
                setTimeout(() => {
                    if (!area.classList.contains('visible')) {
                        area.innerHTML = ''; 
                    }
                }, 500); // Tempo da transição do CSS
            }
        });
    }

    function showResponseArea(areaElement) {
        if (areaElement) {
            hideAllResponseAreas(); 
            areaElement.classList.add('visible');
            areaElement.innerHTML = `<p><img src="${loadingGifPath}" alt="Carregando..." class="loading-gif"> Carregando...</p>`;
            areaElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    // Função para limpar a formatação Markdown básica (como asteriscos duplos)
    function cleanMarkdownFormatting(text) {
        if (!text) return '';
        text = text.replace(/\*\*(.*?)\*\*/g, '$1'); 
        text = text.replace(/\*(.*?)\*/g, '$1'); 
        // Substitui quebras de linha múltiplas por apenas duas, e formata em parágrafos HTML
        text = text.split('\n').filter(p => p.trim() !== '').map(p => `<p>${p.trim()}</p>`).join('');
        return text;
    }


    // --- Lógica para Chamar a API Gemini (BACKEND) ---
    async function callAIBackend(basePrompt, targetResponseArea) {
        if (!targetResponseArea) {
            console.error("Área de resposta da IA não especificada.");
            return;
        }

        if (versesWithText.length === 0) {
            showResponseArea(targetResponseArea);
            targetResponseArea.innerHTML = `<p class="warning-message">Não há texto de versículos disponível para análise. Selecione versículos válidos na página de leitura.</p>`;
            return;
        }
        
        let fullVersesText = versesWithText.map(v => `${v.ref}: ${v.text}`).join('\n\n');
        let promptContent = `${basePrompt}\n\nTEXTO DOS VERSÍCULOS SELECIONADOS:\n${fullVersesText}`;

        showResponseArea(targetResponseArea); 

        try {
            // ALTERADO: Usa a variável BACKEND_BASE_URL
            const response = await fetch(`${BACKEND_BASE_URL}/ask-ai`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ promptContent, selectedVerses: selectedVersesArray }) 
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Erro do servidor: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            if (data.success) {
                targetResponseArea.innerHTML = cleanMarkdownFormatting(data.response);
            } else {
                targetResponseArea.innerHTML = `<p class="error-message">Erro: ${data.message || 'Resposta da IA não bem-sucedida.'}</p>`;
            }
        } catch (error) {
            console.error("Erro na requisição da IA:", error);
            targetResponseArea.innerHTML = `<p class="error-message">Erro ao processar. Tente novamente mais tarde. (${error.message || 'Erro desconhecido'})</p>`;
        }
    }


    // --- Event Listeners para os Botões de Análise ---
    if (analyzeAIButton) {
        analyzeAIButton.addEventListener('click', () => {
            const prompt = `Faça uma análise simples e direta dos versículos a seguir, da Bíblia Almeida Corrigida Fiel (ACF). Concentre-se nos pontos principais e no contexto imediato.`;
            callAIBackend(prompt, aiAnalysisContent);
        });
    }
    if (historicalContextButton) {
        historicalContextButton.addEventListener('click', () => {
            const prompt = `Forneça o contexto histórico dos versículos a seguir, da Bíblia Almeida Corrigida Fiel (ACF). Aborde a época, cultura, e eventos relevantes.`;
            callAIBackend(prompt, historicalContextContent);
        });
    }
    if (detailedAnalysisButton) {
        detailedAnalysisButton.addEventListener('click', () => {
            const prompt = `Faça uma análise completa e detalhada dos versículos a seguir, da Bíblia Almeida Corrigida Fiel (ACF). Explore significados, possíveis interpretações e aplicações.`;
            callAIBackend(prompt, detailedAnalysisContent);
        });
    }

    // --- Event Listener para o Botão "Enviar Pergunta" ---
    if (askAIButton && askAIPromptInput) {
        askAIButton.addEventListener('click', () => {
            const userQuestion = askAIPromptInput.value.trim();
            if (userQuestion) {
                const prompt = `Com base nos versículos a seguir e na sua compreensão da Bíblia Almeida Corrigida Fiel (ACF), responda à seguinte pergunta: "${userQuestion}"`;
                callAIBackend(prompt, askAIResponse);
                askAIPromptInput.value = ''; 
            } else {
                alert('Por favor, digite sua pergunta.');
            }
        });
    }

    // --- Lógica para a Barra de Navegação Inferior (gerenciada por script.js, mas re-confiro aqui) ---
    const navItems = document.querySelectorAll('.bottom-nav .nav-item');
    navItems.forEach(item => {
        item.classList.remove('active'); 
        if (item.id === 'nav-item-estudo') { 
            item.classList.add('active');
        }
    });

    hideAllResponseAreas(); 
});
// --- END OF FILE study.js ---