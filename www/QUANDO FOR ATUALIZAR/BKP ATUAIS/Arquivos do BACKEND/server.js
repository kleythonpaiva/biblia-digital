// --- START OF FILE server.js ---
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // Carrega variáveis de ambiente do .env
console.log("DEBUG: DATABASE_URL lida do .env:", process.env.DATABASE_URL); // Mantido para depuração
const { Pool } = require('pg'); // Importa o Pool do pg

// Importa a biblioteca do Google Gemini
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Configuração do Pool de Conexões PostgreSQL ---
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// --- Função para criar/verificar a tabela de cache (ai_cache) no DB ---
async function createCacheTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS ai_cache (
                key VARCHAR(255) PRIMARY KEY,
                response_content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP NULL
            );
        `);
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_expires_at ON ai_cache (expires_at)`);
        console.log("Tabela 'ai_cache' verificada/criada no PostgreSQL.");
    } catch (err) {
        console.error("Erro ao criar tabela 'ai_cache' no PostgreSQL:", err);
        // Pode decidir sair ou tentar continuar com funcionalidade degradada
    }
}

// --- Função para criar/verificar a tabela de perguntas do quiz (quiz_questions) no DB ---
async function createQuizQuestionsTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS quiz_questions (
                id SERIAL PRIMARY KEY,
                question_text TEXT NOT NULL,
                option_a TEXT NOT NULL,
                option_b TEXT NOT NULL,
                option_c TEXT NOT NULL,
                option_d TEXT NOT NULL,
                correct_option VARCHAR(1) NOT NULL,
                correct_answer_text TEXT,
                difficulty_level VARCHAR(20) NOT NULL,
                source VARCHAR(50) DEFAULT 'manual',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("Tabela 'quiz_questions' verificada/criada no PostgreSQL.");
    } catch (err) {
        console.error("Erro ao criar tabela 'quiz_questions' no PostgreSQL:", err);
    }
}

// --- NOVO: Função para criar/verificar a tabela de rank (player_ranks) no DB ---
async function createPlayerRanksTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS player_ranks (
                id SERIAL PRIMARY KEY,
                player_name VARCHAR(50) NOT NULL,
                score INTEGER NOT NULL,
                played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                week_year VARCHAR(10) NOT NULL
            );
        `);
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_week_year_score ON player_ranks (week_year, score DESC);`);
        console.log("Tabela 'player_ranks' verificada/criada no PostgreSQL.");
    } catch (err) {
        console.error("Erro ao criar tabela 'player_ranks' no PostgreSQL:", err);
    }
}


// --- Chamar as funções de criação de tabelas ao iniciar o backend ---
createCacheTable();
createQuizQuestionsTable();
createPlayerRanksTable(); // NOVO: Chamar para criar a tabela de rank


// Configuração CORS: Permite requisições do seu frontend.
app.use(cors({
    origin: [
        'http://192.168.30.180', // Seu notebook via VPN
        'http://192.168.31.97', // IP da sua VM local (se acessar frontend por ele)
        'http://localhost', // Para testes no próprio servidor (terminal)
        'https://biblia-digital-kle.web.app', // Seu frontend no Firebase Hosting (se ainda usar)
        'https://bibliadigital.kleyton.app.br' // Seu domínio online principal
    ],
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    credentials: false
}));

// Middleware para parsear JSON no corpo das requisições
app.use(express.json());

// Inicializa a API Gemini
const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error("ERRO: A chave da API GEMINI (GEMINI_API_KEY) não foi encontrada no arquivo .env. As funcionalidades de IA não funcionarão.");
    process.exit(1);
}
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// Endpoint de teste simples
app.get('/', (req, res) => {
    res.send('Backend da Bíblia Digital rodando! Pronto para receber requisições de IA.');
});

// Função para gerar hash para chaves de cache (Estudos gerais)
function generateCacheKey(prompt, verses) {
    const dataToHash = prompt + JSON.stringify(verses);
    let hash = 0;
    for (let i = 0; i < dataToHash.length; i++) {
        const char = dataToHash.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0; // Convert to 32bit integer
    }
    return 'study_' + Math.abs(hash).toString(); // Prefixo para diferenciar
}

// Endpoint para requisições gerais de IA (análise, contexto, perguntas) com cache no PostgreSQL
app.post('/ask-ai', async (req, res) => {
    const { promptContent, selectedVerses } = req.body;
    const cacheKey = generateCacheKey(promptContent, selectedVerses);

    try {
        const result = await pool.query('SELECT response_content FROM ai_cache WHERE key = $1', [cacheKey]);
        if (result.rows.length > 0) {
            console.log(`[Backend] Servindo resposta de IA do cache do DB para key: ${cacheKey}`);
            return res.json({ success: true, response: result.rows[0].response_content, cached: true });
        }

        const aiResult = await model.generateContent(promptContent);
        const text = (await aiResult.response).text();

        await pool.query(
            'INSERT INTO ai_cache (key, response_content) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET response_content = EXCLUDED.response_content, created_at = CURRENT_TIMESTAMP',
            [cacheKey, text]
        );
        console.log(`[Backend] Nova resposta de IA salva no DB para key: ${cacheKey}`);

        res.json({ success: true, response: text, cached: false });
    } catch (error) {
        console.error("Erro ao chamar/cachear API Gemini (/ask-ai):", error);
        res.status(500).json({ success: false, message: "Erro ao processar a requisição da IA. Verifique o log do servidor." });
    }
});

// Endpoint para gerar e servir o devocional diário com cache no PostgreSQL
app.post('/daily-devocional-api', async (req, res) => {
    const { verse } = req.body;
    if (!verse) {
        return res.status(400).json({ success: false, message: "Versículo não fornecido para gerar devocional." });
    }

    const todayDateString = new Date().toISOString().slice(0, 10);
    const cacheKey = `devocional_daily_${todayDateString}`;

    try {
        const result = await pool.query('SELECT response_content FROM ai_cache WHERE key = $1 AND (expires_at IS NULL OR expires_at > NOW())', [cacheKey]);
        if (result.rows.length > 0) {
            console.log(`[Backend] Servindo devocional do dia ${todayDateString} do cache do DB.`);
            return res.json({ success: true, response: result.rows[0].response_content, cached: true });
        }

        const prompt = `Gere um devocional cristão diário com base no seguinte versículo da Bíblia Almeida Corrigida Fiel (ACF):
        
        ${verse.reference}: ${verse.verseText}
        
        Estruture o devocional com os seguintes pontos:
        - Início da Reflexão: Uma introdução breve sobre o versículo, seguida da reflexão sobre o significado e a aplicação prática para a vida diária.
        - Início da Oração: Uma oração curta inspirada no versículo.
        
        Por favor, utilize os marcadores "Início da Reflexão:" e "Início da Oração:" exatamente como indicados para que eu possa separar as seções. O conteúdo da reflexão e oração pode ser em múltiplos parágrafos, se necessário. Não inclua saudação, encerramento geral, ou qualquer outra formatação além dos marcadores e quebras de linha.`;

        console.log(`[Backend] Gerando novo devocional para o dia ${todayDateString} com a IA.`);
        const aiResult = await model.generateContent(prompt);
        const text = (await aiResult.response).text();

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        await pool.query(
            'INSERT INTO ai_cache (key, response_content, expires_at) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET response_content = EXCLUDED.response_content, created_at = CURRENT_TIMESTAMP, expires_at = EXCLUDED.expires_at',
            [cacheKey, text, endOfDay]
        );
        console.log(`[Backend] Novo devocional salvo no cache do DB.`);

        res.json({ success: true, response: text, cached: false });
    } catch (error) {
        console.error("Erro ao gerar/obter devocional diário:", error);
        res.status(500).json({ success: false, message: "Erro ao gerar devocional diário. Verifique o log do servidor." });
    }
});

// NOVO: Endpoint para buscar perguntas do quiz
app.get('/quiz/questions', async (req, res) => {
    const { difficulty, limit } = req.query; // Obtém dificuldade e limite da URL (ex: ?difficulty=easy&limit=15)
    const queryLimit = parseInt(limit, 10) || 15; // Limite padrão de 15 perguntas
    let queryDifficulty = difficulty || 'easy'; // Dificuldade padrão

    // Validação de dificuldade (opcional, mas recomendado)
    const validDifficulties = ['easy', 'hard', 'expert']; // Níveis que você está usando
    if (!validDifficulties.includes(queryDifficulty)) {
        queryDifficulty = 'easy'; // Volta para easy se for inválido
    }

    try {
        // Busca perguntas aleatórias da dificuldade especificada
        const result = await pool.query(
            `SELECT question_text, option_a, option_b, option_c, option_d, correct_option, correct_answer_text
             FROM quiz_questions
             WHERE difficulty_level = $1
             ORDER BY RANDOM()
             LIMIT $2`,
            [queryDifficulty, queryLimit]
        );

        if (result.rows.length === 0) {
            // Se não encontrar perguntas para aquela dificuldade, tenta pegar de 'easy'
            console.warn(`Nenhuma pergunta de '${difficulty}' encontrada. Tentando 'easy'.`);
            const fallbackResult = await pool.query(
                `SELECT question_text, option_a, option_b, option_c, option_d, correct_option, correct_answer_text
                 FROM quiz_questions
                 WHERE difficulty_level = 'easy'
                 ORDER BY RANDOM()
                 LIMIT $1`,
                [queryLimit]
            );
            if (fallbackResult.rows.length > 0) {
                return res.json({ success: true, questions: fallbackResult.rows, message: `Servindo perguntas 'easy' (fallback para ${queryDifficulty}).` });
            } else {
                return res.json({ success: false, questions: [], message: "Nenhuma pergunta encontrada em qualquer nível." });
            }
        }

        res.json({ success: true, questions: result.rows });
    } catch (error) {
        console.error("Erro ao buscar perguntas do quiz:", error);
        res.status(500).json({ success: false, questions: [], message: "Erro interno ao carregar perguntas do quiz." });
    }
	
});

// NOVO: Endpoint para submeter a pontuação do jogador
app.post('/quiz/submit-score', async (req, res) => {
    const { name, score } = req.body;
    if (!name || typeof score !== 'number') {
        return res.status(400).json({ success: false, message: "Nome do jogador e pontuação são obrigatórios." });
    }

    const today = new Date();
    // Calcula a semana do ano (ISO week date)
    const year = today.getFullYear();
    const firstDayOfYear = new Date(year, 0, 1);
    const days = Math.floor((today - firstDayOfYear) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil(days / 7); // Aproximado, pode ser ajustado para ISO Week date real se for crítico
    const weekYear = `${year}-W${String(weekNumber).padStart(2, '0')}`;

    try {
        await pool.query(
            `INSERT INTO player_ranks (player_name, score, week_year)
             VALUES ($1, $2, $3)`,
            [name, score, weekYear]
        );
        console.log(`[Backend] Pontuação de ${name} (${score} pts) salva para a semana ${weekYear}.`);
        res.json({ success: true, message: "Pontuação salva com sucesso." });
    } catch (error) {
        console.error("Erro ao salvar pontuação:", error);
        res.status(500).json({ success: false, message: "Erro ao salvar pontuação." });
    }
});

// NOVO: Endpoint para buscar o rank semanal
app.get('/quiz/rank', async (req, res) => {
    const today = new Date();
    const year = today.getFullYear();
    const firstDayOfYear = new Date(year, 0, 1);
    const days = Math.floor((today - firstDayOfYear) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil(days / 7);
    const weekYear = `${year}-W${String(weekNumber).padStart(2, '0')}`;

    try {
        const result = await pool.query(
            `SELECT player_name, score
             FROM player_ranks
             WHERE week_year = $1
             ORDER BY score DESC, played_at ASC
             LIMIT 10`, // Top 10 jogadores
            [weekYear]
        );
        res.json({ success: true, rank: result.rows });
    } catch (error) {
        console.error("Erro ao buscar rank:", error);
        res.status(500).json({ success: false, rank: [], message: "Erro ao buscar rank." });
    }
});

// Inicia o servidor
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server rodando em http://0.0.0.0:${PORT}`);
    console.log('Pronto para receber requisições do seu frontend da Bíblia Digital!');
});
// --- END OF FILE server.js ---