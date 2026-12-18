import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleStreamingChat } from './server/modules/chatService.ts';
import { isGeminiConfigured } from './server/modules/geminiClient.ts';
import { suggestMemoryCandidates } from './server/modules/memoryService.ts';
import { generateConversationTitle } from './server/modules/titleService.ts';
import { transcribeAudioClip } from './server/modules/transcriptionService.ts';
import { synthesizeSpeech } from './server/modules/ttsService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'unknown-ai' });
  });

  app.get('/api/capabilities', (_req, res) => {
    res.json({
      aiReady: isGeminiConfigured(),
      modules: {
        onlineChat: isGeminiConfigured(),
        voiceTranscription: isGeminiConfigured(),
        voiceTts: isGeminiConfigured(),
        memorySystem: true,
        offlineAi: false,
        internetResearch: false,
        autonomousTasks: false,
      },
    });
  });

  app.post('/api/ai/chat', async (req, res) => {
    await handleStreamingChat(req.body ?? {}, res);
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    const result = await transcribeAudioClip(req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 500).json({ error: result.error });
      return;
    }
    res.json({ text: result.text ?? '' });
  });

  app.post('/api/ai/memory/suggest', async (req, res) => {
    const result = await suggestMemoryCandidates(req.body ?? {});
    res.json({ suggestions: result.suggestions });
  });

  app.post('/api/ai/title', async (req, res) => {
    const title = await generateConversationTitle(req.body ?? {});
    res.json({ title });
  });

  app.post('/api/ai/tts', async (req, res) => {
    const result = await synthesizeSpeech(req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 500).json({ error: result.error });
      return;
    }
    res.json({
      audioBase64: result.audioBase64,
      mimeType: result.mimeType ?? 'audio/wav',
    });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`UNKNOWN AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
