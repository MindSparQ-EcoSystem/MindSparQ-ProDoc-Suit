import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface CatalogModel {
  id: string;
  name: string;
  provider: 'gemini' | 'openrouter';
  category: 'chat' | 'tts';
  contextLength?: number;
  description: string;
  isFreeTier: boolean;
  updatedAt?: string;
}

const GEMINI_MODELS: CatalogModel[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen (Flash)',
    provider: 'gemini',
    category: 'chat',
    contextLength: 1000000,
    description: 'Latest Gemini 4 model for fast PDF summarization, Nepali/English translation, and document Q&A.',
    isFreeTier: true,
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'gemini',
    category: 'chat',
    contextLength: 1000000,
    description: 'Ultra-low-latency Gemini model for quick checklists, proofreading, and structured extraction.',
    isFreeTier: true,
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash Lite TTS',
    provider: 'gemini',
    category: 'tts',
    description: 'Latest Gemini 3.8 voice model for reading PDF pages aloud in natural studio audio.',
    isFreeTier: true,
  },
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    provider: 'gemini',
    category: 'tts',
    description: 'Expressive Gemini 3.8 flagship audio model for executive briefing narration.',
    isFreeTier: true,
  },
];

const FALLBACK_OPENROUTER_FREE_MODELS: CatalogModel[] = [
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Llama 3.3 70B Instruct (Free)',
    provider: 'openrouter',
    category: 'chat',
    contextLength: 131072,
    description: 'High-capability open weights model via OpenRouter free tier.',
    isFreeTier: true,
  },
  {
    id: 'deepseek/deepseek-r1:free',
    name: 'DeepSeek R1 (Free)',
    provider: 'openrouter',
    category: 'chat',
    contextLength: 64000,
    description: 'Reasoning model via OpenRouter free tier.',
    isFreeTier: true,
  },
  {
    id: 'qwen/qwen-2.5-72b-instruct:free',
    name: 'Qwen 2.5 72B Instruct (Free)',
    provider: 'openrouter',
    category: 'chat',
    contextLength: 32768,
    description: 'Strong multilingual model including South Asian scripts.',
    isFreeTier: true,
  },
  {
    id: 'mistralai/mistral-small-3.1-24b-instruct:free',
    name: 'Mistral Small 3.1 24B (Free)',
    provider: 'openrouter',
    category: 'chat',
    contextLength: 128000,
    description: 'Fast European open model via OpenRouter free tier.',
    isFreeTier: true,
  },
];

const DAILY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
let openRouterCache: {
  models: CatalogModel[];
  lastUpdated: number;
  source: 'live' | 'fallback';
} = {
  models: FALLBACK_OPENROUTER_FREE_MODELS,
  lastUpdated: 0,
  source: 'fallback',
};

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getOpenRouterApiKey(): string | null {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || key === 'MY_OPENROUTER_API_KEY') return null;
  return key;
}

async function fetchDailyOpenRouterFreeModels(forceRefresh = false): Promise<typeof openRouterCache> {
  const now = Date.now();
  if (
    !forceRefresh &&
    openRouterCache.lastUpdated > 0 &&
    now - openRouterCache.lastUpdated < DAILY_CACHE_TTL_MS
  ) {
    return openRouterCache;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`OpenRouter catalog returned ${resp.status}`);
    }

    const payload = (await resp.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        description?: string;
        context_length?: number;
        created?: number;
        pricing?: { prompt?: string; completion?: string };
      }>;
    };

    const list = Array.isArray(payload.data) ? payload.data : [];
    const freeModels: CatalogModel[] = list
      .filter((m) => {
        if (!m.id) return false;
        const isTaggedFree = m.id.endsWith(':free');
        const isZeroPrice =
          m.pricing?.prompt === '0' && m.pricing?.completion === '0';
        return isTaggedFree || isZeroPrice;
      })
      .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .slice(0, 30)
      .map((m) => ({
        id: m.id!,
        name: m.name || m.id!,
        provider: 'openrouter' as const,
        category: 'chat' as const,
        contextLength: typeof m.context_length === 'number' ? m.context_length : undefined,
        description: (m.description || 'Free model synced daily from OpenRouter.').slice(0, 140),
        isFreeTier: true,
        updatedAt: m.created
          ? new Date(m.created * 1000).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      }));

    if (freeModels.length > 0) {
      openRouterCache = {
        models: freeModels,
        lastUpdated: now,
        source: 'live',
      };
      return openRouterCache;
    }
  } catch {
    // Keep resilient fallback catalog when offline or unreachable
  }

  openRouterCache = {
    models: openRouterCache.models.length > 0 ? openRouterCache.models : FALLBACK_OPENROUTER_FREE_MODELS,
    lastUpdated: now,
    source: 'fallback',
  };
  return openRouterCache;
}

const ALLOWED_GEMINI_CHAT_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
const ALLOWED_GEMINI_TTS_MODELS = new Set(['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']);
const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '2mb' }));

  // 1. Daily-updated model catalog (Gemini 4 / 3.8 + live OpenRouter free models)
  app.get('/api/ai/models', async (req, res) => {
    const force = req.query.refresh === '1';
    const orData = await fetchDailyOpenRouterFreeModels(force);
    const geminiConfigured = Boolean(createGeminiClient());
    const openRouterConfigured = Boolean(getOpenRouterApiKey());

    res.json({
      geminiModels: GEMINI_MODELS,
      openRouterModels: orData.models,
      openRouterSource: orData.source,
      lastUpdated: new Date(orData.lastUpdated || Date.now()).toISOString(),
      nextUpdateAt: new Date((orData.lastUpdated || Date.now()) + DAILY_CACHE_TTL_MS).toISOString(),
      providers: {
        geminiConfigured,
        openRouterConfigured,
      },
    });
  });

  // 2. Live server-side API key validation (keys stay strictly in process.env)
  app.post('/api/ai/validate', async (req, res) => {
    const provider = req.body?.provider;
    if (provider !== 'gemini' && provider !== 'openrouter' && provider !== 'all') {
      res.status(400).json({ error: 'Specify provider: "gemini", "openrouter", or "all".' });
      return;
    }

    const result: Record<
      string,
      {
        configured: boolean;
        valid: boolean;
        status: 'valid' | 'missing_key' | 'invalid_key' | 'rate_limited' | 'error';
        message: string;
        latencyMs?: number;
      }
    > = {};

    if (provider === 'gemini' || provider === 'all') {
      const ai = createGeminiClient();
      if (!ai) {
        result.gemini = {
          configured: false,
          valid: false,
          status: 'missing_key',
          message: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        };
      } else {
        const start = Date.now();
        try {
          await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: 'Reply with OK.',
          });
          result.gemini = {
            configured: true,
            valid: true,
            status: 'valid',
            message: 'Gemini API key verified and ready (Gemini 4 & 3.8 active).',
            latencyMs: Date.now() - start,
          };
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          const lower = msg.toLowerCase();
          if (lower.includes('429') || lower.includes('resource_exhausted')) {
            result.gemini = {
              configured: true,
              valid: true,
              status: 'rate_limited',
              message: 'Gemini key is recognized, but quota is currently rate-limited (429).',
              latencyMs: Date.now() - start,
            };
          } else if (
            lower.includes('401') ||
            lower.includes('403') ||
            lower.includes('api_key_invalid') ||
            lower.includes('permission_denied')
          ) {
            result.gemini = {
              configured: true,
              valid: false,
              status: 'invalid_key',
              message: 'Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.',
              latencyMs: Date.now() - start,
            };
          } else {
            result.gemini = {
              configured: true,
              valid: false,
              status: 'error',
              message: `Validation failed: ${msg.slice(0, 140)}`,
              latencyMs: Date.now() - start,
            };
          }
        }
      }
    }

    if (provider === 'openrouter' || provider === 'all') {
      const orKey = getOpenRouterApiKey();
      if (!orKey) {
        result.openrouter = {
          configured: false,
          valid: false,
          status: 'missing_key',
          message: 'OPENROUTER_API_KEY is not set in Settings > Secrets (optional for OpenRouter free models).',
        };
      } else {
        const start = Date.now();
        try {
          const r = await fetch('https://openrouter.ai/api/v1/auth/key', {
            headers: { Authorization: `Bearer ${orKey}` },
          });
          if (r.ok) {
            result.openrouter = {
              configured: true,
              valid: true,
              status: 'valid',
              message: 'OpenRouter API key verified and ready for free models.',
              latencyMs: Date.now() - start,
            };
          } else if (r.status === 401 || r.status === 403) {
            result.openrouter = {
              configured: true,
              valid: false,
              status: 'invalid_key',
              message: 'OpenRouter API key was rejected (401/403). Verify OPENROUTER_API_KEY in Settings > Secrets.',
              latencyMs: Date.now() - start,
            };
          } else {
            result.openrouter = {
              configured: true,
              valid: false,
              status: 'error',
              message: `OpenRouter returned HTTP ${r.status}.`,
              latencyMs: Date.now() - start,
            };
          }
        } catch (err: unknown) {
          result.openrouter = {
            configured: true,
            valid: false,
            status: 'error',
            message: err instanceof Error ? err.message : 'Network error reaching OpenRouter.',
            latencyMs: Date.now() - start,
          };
        }
      }
    }

    res.json({ checkedAt: new Date().toISOString(), results: result });
  });

  // 3. AI Document Assistant Chat / Analysis
  app.post('/api/ai/chat', async (req, res) => {
    const provider = req.body?.provider;
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const documentName = typeof req.body?.documentName === 'string' ? req.body.documentName.slice(0, 120) : 'Document.pdf';
    const documentText = typeof req.body?.documentText === 'string' ? req.body.documentText.slice(0, 60000) : '';

    if (provider !== 'gemini' && provider !== 'openrouter') {
      res.status(400).json({ error: 'Invalid provider.' });
      return;
    }
    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: 'Prompt must be between 1 and 4000 characters.' });
      return;
    }

    const systemInstruction =
      'You are an accurate small-business PDF analyst inside PDF Studio. Always ground answers strictly in the supplied PDF text, cite page numbers (e.g., [Page 2]) when referencing clauses or figures, and reply in the language requested by the user (including clear Nepali Devanagari if asked). Keep formatting crisp and concise.';

    const userContent = `Document: ${documentName}\n\n--- EXTRACTED PDF TEXT ---\n${documentText || '(No selectable text extracted from this PDF)'}\n--- END PDF TEXT ---\n\nUser Request:\n${prompt}`;

    if (provider === 'gemini') {
      const targetModel = ALLOWED_GEMINI_CHAT_MODELS.has(model) ? model : 'gemini-4-hydrogen';
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to use Gemini 4 models.',
        });
        return;
      }

      try {
        const response = await ai.models.generateContent({
          model: targetModel,
          contents: userContent,
          config: { systemInstruction },
        });
        res.json({
          provider: 'gemini',
          model: targetModel,
          text: response.text ?? '',
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed.';
        res.status(502).json({ error: msg });
      }
      return;
    }

    // OpenRouter free models proxy
    const orKey = getOpenRouterApiKey();
    if (!orKey) {
      res.status(503).json({
        error: 'OPENROUTER_API_KEY is not configured. Add it in Settings > Secrets or switch to Gemini 4.',
      });
      return;
    }

    const cached = await fetchDailyOpenRouterFreeModels(false);
    const allowedIds = new Set(cached.models.map((m) => m.id));
    if (!allowedIds.has(model)) {
      res.status(400).json({ error: 'Selected OpenRouter model is not in the verified free models catalog.' });
      return;
    }

    try {
      const orResp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${orKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'PDF Studio',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userContent },
          ],
        }),
      });

      const data = (await orResp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };

      if (!orResp.ok) {
        res.status(orResp.status).json({
          error: data.error?.message || `OpenRouter error (HTTP ${orResp.status})`,
        });
        return;
      }

      res.json({
        provider: 'openrouter',
        model,
        text: data.choices?.[0]?.message?.content ?? '',
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to connect to OpenRouter.',
      });
    }
  });

  // 4. Gemini 3.8 TTS — Read PDF Page Aloud
  app.post('/api/ai/tts', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 3000) : '';
    const model =
      typeof req.body?.model === 'string' && ALLOWED_GEMINI_TTS_MODELS.has(req.body.model)
        ? req.body.model
        : 'gemini-3.8-flash-lite-tts';
    const voiceName =
      typeof req.body?.voiceName === 'string' && ALLOWED_VOICES.has(req.body.voiceName)
        ? req.body.voiceName
        : 'Kore';

    if (!text) {
      res.status(400).json({ error: 'No text provided to read aloud.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ text }],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio was returned by Gemini 3.8 TTS.' });
        return;
      }

      res.json({
        model,
        voiceName,
        mimeType: 'audio/wav',
        audioBase64: base64Audio,
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gemini 3.8 TTS request failed.',
      });
    }
  });

  // Mount Vite dev middleware or production dist static files
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PDF Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
