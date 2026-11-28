# Backend de transcrição — Nosso Cantinho

Backend Node.js para transcrever áudio em português brasileiro do app Nosso Cantinho.

## Deploy no Render
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Root Directory: vazio
- Variável obrigatória: `OPENAI_API_KEY` (criada na plataforma OpenAI, manter secreta)
- Variável opcional: `OPENAI_MODEL` (padrão `whisper-1`)

## Endpoints
- `GET /` — mensagem de serviço
- `GET /health` — status e se a variável de chave foi configurada (não revela a chave)
- `POST /api/transcribe` — multipart/form-data com arquivo no campo `audio`, retorna `{ "transcript": "..." }`

O HTML atualizado usa:
`https://nossocantinhovoz.onrender.com/api/transcribe`

Limite de áudio: 15 MB. Áudio é enviado à API para transcrição e não é armazenado pelo backend.
