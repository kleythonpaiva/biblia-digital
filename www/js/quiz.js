// --- START OF FILE quiz.js ---

// URL base do seu servidor de backend (VM)
const BACKEND_BASE_URL = 'https://bibliadigital.kleyton.app.br/api';
// Para testes locais com o backend na VM (via IP da VPN), use (e lembre-se de mudar de volta para o domínio online para deploy!):
// const BACKEND_BASE_URL = 'http://192.168.31.97/api'; 


// Elementos HTML do jogo
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const endScreen = document.getElementById('end-screen');
const rankScreen = document.getElementById('rank-screen');

const playerNameInput = document.getElementById('player-name-input');
const startGameButton = document.getElementById('start-game-button');
const showRankButton = document.getElementById('show-rank-button');

const questionTextElement = document.getElementById('question-text');
const optionButtons = document.querySelectorAll('.option-button');
const currentScoreDisplay = document.getElementById('current-score');
const questionCounterDisplay = document.getElementById('question-counter');
const timerDisplay = document.getElementById('timer');

const finalMessageDisplay = document.getElementById('final-message');
const finalScoreDisplay = document.getElementById('final-score');
const restartGameButton = document.getElementById('restart-game-button');
const backToMenuButton = document.getElementById('back-to-menu-button');
const backFromRankButton = document.getElementById('back-from-rank-button');
const rankListDisplay = document.getElementById('rank-list');

// Elementos dos botões de ajuda
const help5050Button = document.getElementById('help-50-50');
const helpSkipButton = document.getElementById('help-skip');
const helpAudienceButton = document.getElementById('help-audience');

// Variáveis do jogo
let currentQuestionIndex = 0; // Quantidade de perguntas respondidas corretamente
let score = 0; // Pontuação atual
let consecutiveCorrectAnswers = 0; // Contador de acertos consecutivos para dificuldade
let gameTimer; // Variável para o setInterval do timer
let timeLeft = 0; // Tempo restante no timer
const INITIAL_TIME_PER_QUESTION = 40; // Tempo em segundos por pergunta
const POINTS_PER_QUESTION_BASE = 100; // Pontos base por resposta correta

// Status das ajudas
let used5050 = false;
let usedSkip = false;
let usedAudience = false;

// --- Funções Auxiliares ---

// Função para alternar a visibilidade das telas
function showScreen(screenId) {
    startScreen.classList.remove('active');
    gameScreen.classList.remove('active');
    endScreen.classList.remove('active');
    rankScreen.classList.remove('active');
    document.getElementById(screenId).classList.add('active');
}

// Função para buscar as perguntas do backend
async function fetchQuestions(difficulty) {
    try {
        console.log(`Buscando perguntas de dificuldade: ${difficulty}`);
        // Pede 1 pergunta por vez
        const response = await fetch(`${BACKEND_BASE_URL}/quiz/questions?difficulty=${difficulty}&limit=1`); 
        if (!response.ok) {
            // Se houver um erro, verifica se a resposta tem JSON com mensagem
            const errorData = await response.json();
            throw new Error(errorData.message || `Erro HTTP ao buscar perguntas: ${response.status} ${response.statusText}`);
        }
        const data = await response.json();
        if (data.success && data.questions.length > 0) {
            console.log(`Perguntas de ${difficulty} carregadas: ${data.questions.length}`);
            return data.questions[0]; // Retorna a primeira (e única) pergunta
        } else {
            console.warn(`Nenhuma pergunta de ${difficulty} encontrada ou erro na resposta:`, data.message);
            return null;
        }
    } catch (error) {
        console.error("Erro ao buscar perguntas do backend:", error);
        alert(`Erro ao carregar perguntas: ${error.message}. Por favor, tente novamente.`);
        return null;
    }
}

// Inicia o cronômetro da pergunta
function startTimer() {
    clearInterval(gameTimer); // Limpa qualquer timer anterior
    timeLeft = INITIAL_TIME_PER_QUESTION;
    timerDisplay.textContent = `${timeLeft}s`;
    timerDisplay.classList.remove('low-time');

    gameTimer = setInterval(() => {
        timeLeft--;
        timerDisplay.textContent = `${timeLeft}s`;
        if (timeLeft <= 10) { 
            timerDisplay.classList.add('low-time');
        }
        if (timeLeft <= 0) {
            clearInterval(gameTimer);
            alert("Tempo esgotado! Fim de Jogo.");
            endGame(false); // Fim de jogo por tempo esgotado
        }
    }, 1000);
}

// Para o cronômetro
function stopTimer() {
    clearInterval(gameTimer);
}


// --- Funções de Lógica do Jogo ---

// Exibe a próxima pergunta
async function displayNextQuestion() {
    stopTimer(); // Para o timer da pergunta anterior

    // Define a dificuldade baseada nos acertos consecutivos
    let difficultyToFetch = 'easy';
    if (consecutiveCorrectAnswers >= 5 && consecutiveCorrectAnswers < 10) {
        difficultyToFetch = 'hard';
    } else if (consecutiveCorrectAnswers >= 10) {
        difficultyToFetch = 'expert';
    }

    const question = await fetchQuestions(difficultyToFetch); // Busca apenas 1 pergunta

    if (!question) {
        alert("Não foi possível carregar a próxima pergunta. Fim de Jogo inesperado.");
        endGame(true); // Termina como vitória se não puder carregar mais
        return;
    }

    // Armazena a pergunta atual para verificação de resposta e ajudas
    window.currentQuizQuestion = question; 

    questionTextElement.textContent = question.question_text;
    questionCounterDisplay.textContent = `Pergunta ${currentQuestionIndex + 1}`; // NOVO: Contador contínuo
    currentScoreDisplay.textContent = `Pontos: ${score}`; // NOVO: Placar de Pontos

    // Reseta botões de opção e suas classes
    optionButtons.forEach(button => {
        button.classList.remove('correct', 'incorrect', 'eliminated');
        button.disabled = false;
    });

    // Define o texto das opções
    optionButtons[0].textContent = `A) ${question.option_a}`;
    optionButtons[1].textContent = `B) ${question.option_b}`;
    optionButtons[2].textContent = `C) ${question.option_c}`;
    optionButtons[3].textContent = `D) ${question.option_d}`;

    startTimer(); // Inicia o timer para a nova pergunta
}

// Verifica a resposta do usuário
function checkAnswer(selectedOption) {
    stopTimer(); // Para o timer quando a resposta é dada
    const question = window.currentQuizQuestion; // Pega a pergunta atual
    const correctOption = question.correct_option;

    // Desabilita todos os botões de opção após a escolha
    optionButtons.forEach(button => button.disabled = true);

    if (selectedOption === correctOption) {
        // Resposta correta
        document.querySelector(`.option-button[data-option="${selectedOption}"]`).classList.add('correct');
        score += POINTS_PER_QUESTION_BASE; // Adiciona pontos base
        consecutiveCorrectAnswers++; // Incrementa acertos consecutivos

        // Opcional: Aumentar pontos por dificuldade (ex: hard +50pts, expert +100pts)
        if (consecutiveCorrectAnswers >= 5 && consecutiveCorrectAnswers < 10) { // hard
            score += 50; 
        } else if (consecutiveCorrectAnswers >= 10) { // expert
            score += 100;
        }


        setTimeout(() => {
            currentQuestionIndex++;
            displayNextQuestion(); // Carrega e exibe a próxima pergunta
        }, 1500); // Aguarda um pouco para o feedback visual
    } else {
        // Resposta incorreta
        document.querySelector(`.option-button[data-option="${selectedOption}"]`).classList.add('incorrect');
        // Mostra a opção correta
        document.querySelector(`.option-button[data-option="${correctOption}"]`).classList.add('correct'); 
        endGame(false); // Termina o jogo
    }
}

// Termina o jogo
async function endGame(win = true) { // 'win' pode ser se ele errou ou se acabou o pool de perguntas
    stopTimer(); // Garante que o timer parou
    showScreen('end-screen');
    
    // NOVO: Mensagem final de pontuação total
    finalMessageDisplay.textContent = win ? "PARABÉNS! Você completou todas as perguntas!" : "Fim de Jogo!";
    finalScoreDisplay.textContent = `Você acertou ${currentQuestionIndex} perguntas e fez um total de ${score} pontos.`;

    // Salva a pontuação no Rank
    const playerName = playerNameInput.value.trim() || "Anônimo";
    await submitScore(playerName, score); // Envia pontuação ao backend
}

// --- Funções de Ajuda ---

function help5050() {
    if (used5050) return;
    used5050 = true;
    help5050Button.disabled = true;
    help5050Button.classList.add('used'); 

    const question = window.currentQuizQuestion;
    const correctOption = question.correct_option;
    let wrongOptions = [];
    optionButtons.forEach(button => {
        if (button.dataset.option !== correctOption) {
            wrongOptions.push(button.dataset.option);
        }
    });

    wrongOptions.sort(() => 0.5 - Math.random());
    const eliminatedOptions = wrongOptions.slice(0, 2);

    eliminatedOptions.forEach(option => {
        document.querySelector(`.option-button[data-option="${option}"]`).classList.add('eliminated');
        document.querySelector(`.option-button[data-option="${option}"]`).disabled = true;
    });
}

function helpSkip() {
    if (usedSkip) return;
    usedSkip = true;
    helpSkipButton.disabled = true;
    helpSkipButton.classList.add('used'); 
    
    currentQuestionIndex++; // Pula esta pergunta
    displayNextQuestion();
}

function helpAudience() {
    if (usedAudience) return;
    usedAudience = true;
    helpAudienceButton.disabled = true;
    helpAudienceButton.classList.add('used'); 

    const question = window.currentQuizQuestion;
    const correctOption = question.correct_option;

    let percentages = { A: 0, B: 0, C: 0, D: 0 };
    let total = 100;

    percentages[correctOption] = Math.floor(Math.random() * (70 - 40 + 1)) + 40; 
    total -= percentages[correctOption];

    let remainingOptions = ['A', 'B', 'C', 'D'].filter(opt => opt !== correctOption);
    remainingOptions.forEach((opt, index) => {
        if (index === remainingOptions.length - 1) {
            percentages[opt] = total > 0 ? total : 0; 
        } else {
            percentages[opt] = Math.floor(Math.random() * (total + 1));
            total -= percentages[opt];
        }
    });

    alert(`Ajuda do Público:\n\nA: ${percentages.A}%\nB: ${percentages.B}%\nC: ${percentages.C}%\nD: ${percentages.D}%`);
}

// --- Funções de Rank ---

async function submitScore(playerName, finalScore) {
    try {
        const response = await fetch(`${BACKEND_BASE_URL}/quiz/submit-score`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: playerName, score: finalScore })
        });
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `Erro HTTP: ${response.status}`);
        }
        console.log("Pontuação enviada com sucesso:", { name: playerName, score: finalScore });
    } catch (error) {
        console.error("Erro ao enviar pontuação:", error);
        alert(`Erro ao salvar sua pontuação: ${error.message}`);
    }
}

async function fetchAndDisplayRank() {
    showScreen('rank-screen');
    rankListDisplay.innerHTML = '<p>Carregando Rank...</p>';
    try {
        const response = await fetch(`${BACKEND_BASE_URL}/quiz/rank`);
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `Erro HTTP: ${response.status}`);
        }
        const data = await response.json();
        if (data.success && data.rank.length > 0) {
            let rankHtml = '';
            data.rank.forEach((item, index) => {
                const rankPosition = index + 1;
                const top3Class = rankPosition <= 3 ? 'top3' : '';
                rankHtml += `
                    <div class="rank-item ${top3Class}">
                        <span class="rank-position">#${rankPosition}</span>
                        <span class="rank-name">${item.player_name}</span>
                        <span class="rank-score">${item.score} pontos</span>
                    </div>
                `;
            });
            rankListDisplay.innerHTML = rankHtml;
        } else {
            rankListDisplay.innerHTML = '<p>Nenhuma pontuação no Rank ainda. Seja o primeiro!</p>';
        }
    } catch (error) {
        console.error("Erro ao buscar rank:", error);
        rankListDisplay.innerHTML = `<p class="error-message">Erro ao carregar Rank: ${error.message}.</p>`;
    }
}


// --- Event Listeners (Agora dentro do DOMContentLoaded) ---
// Função de inicialização de um NOVO JOGO
function startNewGameSession() {
    const playerName = playerNameInput.value.trim();
    if (playerName.length < 2) {
        alert("Por favor, digite um nome com pelo menos 2 caracteres.");
        return;
    }
    score = 0; 
    consecutiveCorrectAnswers = 0; 
    currentQuestionIndex = 0; 
    used5050 = false; 
    usedSkip = false;
    usedAudience = false;

    // Reseta visual dos botões de ajuda
    help5050Button.disabled = false;
    helpSkipButton.disabled = false;
    helpAudienceButton.disabled = false;
    help5050Button.classList.remove('used'); 
    helpSkipButton.classList.remove('used');
    helpAudienceButton.classList.remove('used');

    showScreen('game-screen'); 
    displayNextQuestion(); // Carrega a primeira pergunta
}


startGameButton.addEventListener('click', startNewGameSession);
showRankButton.addEventListener('click', fetchAndDisplayRank);
restartGameButton.addEventListener('click', startNewGameSession); 
backToMenuButton.addEventListener('click', () => window.location.href = 'selection.html');
backFromRankButton.addEventListener('click', () => showScreen('start-screen'));

optionButtons.forEach(button => {
    button.addEventListener('click', () => checkAnswer(button.dataset.option));
});

help5050Button.addEventListener('click', help5050);
helpSkipButton.addEventListener('click', helpSkip);
helpAudienceButton.addEventListener('click', helpAudience);


// --- Lógica de ativação da nav bar inferior (adaptada de script.js) ---
const navItems = document.querySelectorAll('.bottom-nav .nav-item');
if (navItems.length > 0) {
    navItems.forEach(item => {
        item.classList.remove('active');
        if (window.location.pathname.includes('quiz.html')) {
            if (item.querySelector('span').textContent === 'Estudo') {
                item.classList.add('active');
            }
        }
    });
}

// Garante que a tela inicial é exibida ao carregar a página
showScreen('start-screen');
// --- END OF FILE quiz.js ---