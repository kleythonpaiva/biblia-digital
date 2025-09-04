document.addEventListener('DOMContentLoaded', () => {
    const selectedVersesRefSpan = document.getElementById('selected-verses-ref');
    const selectedVersesTextDiv = document.getElementById('selected-verses-text');

    // --- Ler Versículos da URL ---
    const params = new URLSearchParams(window.location.search);
    const versesQuery = params.get('verses'); // Pega o valor do parâmetro 'verses'

    if (versesQuery) {
        const verseRefs = versesQuery.split(','); // Divide a string em um array de referências
        selectedVersesRefSpan.textContent = verseRefs.join(', ').toUpperCase().replace(/-/g, ' '); // Exibe as referências (ex: GENESIS 1 2, GENESIS 1 4)

        // --- Simulação de Carregamento do Texto ---
        // NESTE PONTO, VOCÊ PRECISARIA CARREGAR O TEXTO REAL DOS VERSÍCULOS.
        // COMO É UM SITE ESTATICO, ISSO É UM DESAFIO. OPÇÕES:
        // 1. Ter um grande objeto JS/JSON com toda a Bíblia no client-side (pode ser lento para carregar).
        // 2. Fazer requisições AJAX para os arquivos HTML dos versículos originais e extrair o texto (complexo e frágil).
        // 3. (Mais ideal para um site maior) Ter um BACKEND que retorne o texto para as referências pedidas.

        // Para este exemplo ESTATICO, vamos apenas mostrar as referências no lugar do texto:
        selectedVersesTextDiv.innerHTML = `<em>Não é possível exibir o texto completo dos versículos (${verseRefs.join(', ')}) em um site estático sem carregamento adicional de dados.</em>`; // Mensagem placeholder

        // Se você TIVESSE o texto da Bíblia em um objeto JS (ex: BibleData = { 'genesis-1-1': 'No princípio...', ... })
        /*
        let textContent = '';
        verseRefs.forEach(ref => {
             if (BibleData[ref]) {
                 textContent += `<strong>${ref.toUpperCase().replace(/-/g, ' ')}:</strong> ${BibleData[ref]}<br>`;
             }
        });
        selectedVersesTextDiv.innerHTML = textContent || 'Texto dos versículos não encontrado.';
        */

    } else {
        selectedVersesRefSpan.textContent = 'Nenhum versículo selecionado';
        selectedVersesTextDiv.textContent = 'Por favor, selecione versículos na página de leitura.';
    }


    // --- Funcionalidade do Botão "Enviar Pergunta" (SIMULADO) ---
    const askAiButton = document.querySelector('.ask-ai-section button');
    const aiQuestionTextarea = document.querySelector('.ask-ai-section textarea');
    // const aiResponseDiv = document.getElementById('ai-response'); // Se você adicionou esta div

    if (askAiButton && aiQuestionTextarea) {
        askAiButton.addEventListener('click', () => {
            const question = aiQuestionTextarea.value.trim();
            const versesToStudy = selectedVersesRefSpan.textContent; // Pega as referências exibidas

            if (question && versesToStudy && versesToStudy !== 'Nenhum versículo selecionado') {
                alert(`Simulando envio para IA:\nVersículos: ${versesToStudy}\nPergunta: "${question}"`);
                // AQUI ENTRARIA A CHAMADA REAL PARA O SEU BACKEND.
                // O BACKEND RECEBERIA os versículos e a pergunta, chamaria a API da IA,
                // e enviaria a resposta de volta para o navegador.
                // O JavaScript no navegador precisaria mostrar a resposta (ex: em aiResponseDiv).

                // Exemplo conceitual (requer backend):
                /*
                fetch('/api/ask-ai', { // Endpoint no seu servidor IIS rodando ASP.NET/outro
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ verses: verseRefs, question: question }) // verseRefs do passo de leitura
                })
                .then(response => response.json())
                .then(data => {
                    if (aiResponseDiv) {
                        aiResponseDiv.textContent = data.answer; // Mostra a resposta da IA
                    }
                })
                .catch(error => {
                    console.error('Erro ao chamar IA:', error);
                    if (aiResponseDiv) {
                         aiResponseDiv.textContent = 'Erro ao obter resposta da IA.';
                    }
                });
                */

                // Limpa a caixa de texto após simulação
                aiQuestionTextarea.value = '';

            } else {
                alert('Por favor, selecione versículos e digite uma pergunta.');
            }
        });
    }

     // --- Funcionalidade básica para barra de navegação inferior ---
     const navItems = document.querySelectorAll('.bottom-nav .nav-item');
     // Implemente a lógica 'active' se necessário, como na página de capítulo
     // Na página de estudo, o item 'Estudo' deve estar ativo.
});