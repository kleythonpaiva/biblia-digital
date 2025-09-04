// --- START OF FILE server.js ---
const express = require('express');
const cors = require('cors');
require('dotenv').config(); 

const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: ['http://localhost:8080', 'http://localhost', 'https://biblia-digital-kle.web.app', 'https://bibliadigital.kleyton.app.br'], 
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    credentials: false
}));

app.use(express.json());

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error("ERRO: A chave da API GEMINI (GEMINI_API_KEY) não foi encontrada no arquivo .env. As funcionalidades de IA não funcionarão.");
    process.exit(1); 
}
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" }); 

let dailyDevotionalCache = null;
let dailyDevotionalCacheDate = null; 

app.get('/', (req, res) => {
    res.send('Backend da Bíblia Digital rodando! Pronto para receber requisições de IA.');
});

app.post('/ask-ai', async (req, res) => {
    const { promptContent, selectedVerses } = req.body;

    if (!promptContent) {
        return res.status(400).json({ success: false, message: "Conteúdo do prompt não fornecido." });
    }

    try {
        const result = await model.generateContent(promptContent);
        const response = await result.response;
        const text = response.text();

        res.json({ success: true, response: text });
    } catch (error) {
        console.error("Erro ao chamar a API Gemini:", error);
        res.status(500).json({ success: false, message: "Erro ao processar a requisição da IA. Verifique o log do servidor." });
    }
});

// NOVO: Endpoint para gerar e servir o devocional diário com cache - ROTA RENOMEADA
app.post('/daily-devocional-api', async (req, res) => { // <-- ALTERADO AQUI!
    const { verse } = req.body;

    if (!verse) {
        return res.status(400).json({ success: false, message: "Versículo não fornecido para gerar devocional." });
    }

    const today = new Date();
    const todayDateString = today.toISOString().slice(0, 10); 

    if (dailyDevotionalCache && dailyDevotionalCacheDate === todayDateString) {
        console.log(`[Backend] Servindo devocional do dia ${todayDateString} do cache.`);
        return res.json({ success: true, response: dailyDevotionalCache.content, cached: true });
    }

    const prompt = `Gere um devocional cristão diário com base no seguinte versículo da Bíblia Almeida Corrigida Fiel (ACF):
    
    ${verse.reference}: ${verse.verseText}
    
    Estruture o devocional com os seguintes pontos:
    - Início da Reflexão: Uma introdução breve sobre o versículo, seguida da reflexão sobre o significado e a aplicação prática para a vida diária.
    - Início da Oração: Uma oração curta inspirada no versículo.
    
    Por favor, utilize os marcadores "Início da Reflexão:" e "Início da Oração:" exatamente como indicados para que eu possa separar as seções. O conteúdo da reflexão e oração pode ser em múltiplos parágrafos, se necessário. Não inclua saudação, encerramento geral, ou qualquer outra formatação além dos marcadores e quebras de linha.`;

    try {
        console.log(`[Backend] Gerando novo devocional para o dia ${todayDateString} com a IA.`);
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        dailyDevotionalCache = { content: text, verse: verse };
        dailyDevotionalCacheDate = todayDateString;

        res.json({ success: true, response: text, cached: false });
    } catch (error) {
        console.error("Erro ao gerar devocional diário com a API Gemini:", error);
        res.status(500).json({ success: false, message: "Erro ao gerar devocional diário. Verifique o log do servidor." });
    }
});


app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server rodando em http://0.0.0.0:${PORT}`);
    console.log('Pronto para receber requisições do seu frontend da Bíblia Digital!');
});
// --- END OF FILE server.js ---
