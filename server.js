const express = require("express");
const cors = require("cors");
const multer = require("multer");
const rateLimit = require("express-rate-limit");

const app = express();
app.set("trust proxy", 1);

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || "whisper-1";

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api/", rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas. Aguarde um minuto e tente novamente." }
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 }
});

app.get("/", (_req, res) => {
  res.status(200).send("Nosso Cantinho — serviço de transcrição online. Endpoint: POST /api/transcribe");
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "nosso-cantinho-voz", apiKeyConfigured: Boolean(OPENAI_API_KEY) });
});

app.post("/api/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY ausente nas variáveis de ambiente.");
      return res.status(500).json({ error: "Servidor sem chave API configurada. Configure OPENAI_API_KEY no Render." });
    }
    if (!req.file || !req.file.buffer?.length) {
      return res.status(400).json({ error: "Nenhum áudio recebido. O campo deve se chamar audio." });
    }

    const originalName = (req.file.originalname || "audio.webm").replace(/[^\w.\-]/g, "_");
    const mimeType = req.file.mimetype || "audio/webm";
    const audioFile = new Blob([req.file.buffer], { type: mimeType });

    const form = new FormData();
    form.append("file", audioFile, originalName);
    form.append("model", OPENAI_MODEL);
    form.append("language", "pt");
    form.append("prompt", "Áudio em português brasileiro. Transcreva fielmente a fala, incluindo nomes de produtos, itens de mercado, quantidades e unidades.");

    const apiResponse = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: form
    });

    const responseText = await apiResponse.text();
    let apiData;
    try { apiData = JSON.parse(responseText); }
    catch { apiData = { raw: responseText }; }

    if (!apiResponse.ok) {
      const apiMessage = apiData?.error?.message || apiData?.message || `OpenAI respondeu HTTP ${apiResponse.status}`;
      console.error(`OpenAI API erro ${apiResponse.status}: ${apiMessage}`);
      if (apiResponse.status === 401) {
        return res.status(502).json({ error: "A chave API da OpenAI é inválida. Confira OPENAI_API_KEY no Render." });
      }
      if (apiResponse.status === 429) {
        return res.status(502).json({ error: "A API atingiu o limite ou está sem créditos. Confira o faturamento da OpenAI." });
      }
      return res.status(502).json({ error: `Falha na OpenAI (${apiResponse.status}): ${apiMessage}` });
    }

    const transcript = String(apiData.text || "").trim();
    if (!transcript) {
      return res.status(422).json({ error: "A API não identificou fala nesse áudio. Grave novamente, falando mais perto do microfone." });
    }

    console.log(`Transcrição concluída. Tamanho: ${transcript.length} caracteres.`);
    return res.json({ transcript });
  } catch (err) {
    console.error("Erro no endpoint /api/transcribe:", err?.stack || err);
    return res.status(500).json({ error: "Erro interno ao transcrever. Confira os logs do Render." });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "Áudio maior que 15 MB." : "Falha ao receber o arquivo de áudio.";
    return res.status(400).json({ error: msg });
  }
  console.error("Erro inesperado:", err?.stack || err);
  return res.status(500).json({ error: "Erro inesperado no servidor." });
});

app.listen(PORT, () => {
  console.log(`Servidor de transcrição ativo na porta ${PORT}`);
  console.log(`Modelo configurado: ${OPENAI_MODEL}`);
  console.log(`Chave API configurada: ${Boolean(OPENAI_API_KEY)}`);
});
