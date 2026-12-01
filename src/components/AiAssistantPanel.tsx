import React from 'react';
import {
  Sparkles,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Send,
  Volume2,
  Download,
  Trash2,
  FileText,
  Languages,
  ListChecks,
  Scale,
  Wand2,
  Lock,
} from 'lucide-react';
import type { PdfDocumentTab } from '../types/pdf';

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

interface ModelsResponse {
  geminiModels: CatalogModel[];
  openRouterModels: CatalogModel[];
  openRouterSource: 'live' | 'fallback';
  lastUpdated: string;
  nextUpdateAt: string;
  providers: {
    geminiConfigured: boolean;
    openRouterConfigured: boolean;
  };
}

interface ValidationEntry {
  configured: boolean;
  valid: boolean;
  status: 'valid' | 'missing_key' | 'invalid_key' | 'rate_limited' | 'error';
  message: string;
  latencyMs?: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  model?: string;
  provider?: string;
  timestamp: string;
}

interface AiAssistantPanelProps {
  docTab: PdfDocumentTab;
}

const VOICES = [
  { id: 'Kore', label: 'Kore (Clear Executive)' },
  { id: 'Puck', label: 'Puck (Upbeat Conversational)' },
  { id: 'Charon', label: 'Charon (Deep Narrator)' },
  { id: 'Fenrir', label: 'Fenrir (Bold Studio)' },
  { id: 'Zephyr', label: 'Zephyr (Calm Warm)' },
];

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({ docTab }) => {
  const [catalog, setCatalog] = React.useState<ModelsResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = React.useState(false);
  const [catalogError, setCatalogError] = React.useState<string | null>(null);

  const [provider, setProvider] = React.useState<'gemini' | 'openrouter'>('gemini');
  const [selectedModel, setSelectedModel] = React.useState<string>('gemini-4-hydrogen');
  const [scope, setScope] = React.useState<'all' | 'current'>('all');

  // Key validation state (strictly server-side validation via /api/ai/validate)
  const [validating, setValidating] = React.useState(false);
  const [validationResults, setValidationResults] = React.useState<{
    checkedAt: string;
    results: Record<string, ValidationEntry>;
  } | null>(null);

  // Chat state
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = React.useState('');
  const [sending, setSending] = React.useState(false);

  // Gemini 3.8 TTS state
  const [ttsModel, setTtsModel] = React.useState('gemini-3.8-flash-lite-tts');
  const [ttsVoice, setTtsVoice] = React.useState('Kore');
  const [generatingAudio, setGeneratingAudio] = React.useState(false);
  const [audioDataUrl, setAudioDataUrl] = React.useState<string | null>(null);
  const [ttsError, setTtsError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<'chat' | 'tts' | 'keys'>('chat');

  const fetchCatalog = React.useCallback(async (forceRefresh = false) => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const resp = await fetch(`/api/ai/models${forceRefresh ? '?refresh=1' : ''}`);
      if (!resp.ok) {
        throw new Error(`Failed to fetch model catalog (${resp.status})`);
      }
      const data = (await resp.json()) as ModelsResponse;
      setCatalog(data);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to reach AI catalog server.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCatalog(false);
  }, [fetchCatalog]);

  const chatModels = React.useMemo(() => {
    if (!catalog) return [];
    if (provider === 'gemini') {
      return catalog.geminiModels.filter((m) => m.category === 'chat');
    }
    return catalog.openRouterModels;
  }, [catalog, provider]);

  const ttsModels = React.useMemo(() => {
    if (!catalog) return [];
    return catalog.geminiModels.filter((m) => m.category === 'tts');
  }, [catalog]);

  // Keep selectedModel synced when switching providers or after daily catalog sync
  React.useEffect(() => {
    if (chatModels.length === 0) return;
    if (!chatModels.some((m) => m.id === selectedModel)) {
      setSelectedModel(chatModels[0].id);
    }
  }, [chatModels, selectedModel]);

  const handleValidateKeys = async () => {
    setValidating(true);
    try {
      const resp = await fetch('/api/ai/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'all' }),
      });
      const data = await resp.json();
      if (resp.ok && data.results) {
        setValidationResults(data);
      }
    } catch (err) {
      setValidationResults({
        checkedAt: new Date().toISOString(),
        results: {
          gemini: {
            configured: false,
            valid: false,
            status: 'error',
            message: err instanceof Error ? err.message : 'Validation request failed.',
          },
        },
      });
    } finally {
      setValidating(false);
    }
  };

  const buildDocumentContext = () => {
    if (scope === 'current') {
      const p = docTab.pageTexts[docTab.currentPage - 1];
      return `[Page ${docTab.currentPage}]\n${p?.text || '(No selectable text on this page)'}`;
    }
    return docTab.pageTexts
      .map((p) => `[Page ${p.page}]\n${p.text || '(No selectable text)'}`)
      .join('\n\n');
  };

  const runPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean, timestamp: now },
    ]);
    setPromptInput('');
    setSending(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          model: selectedModel,
          prompt: clean,
          documentName: docTab.name,
          documentText: buildDocumentContext(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'error',
            text: data.error || `Request failed with HTTP ${resp.status}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.text || '(Empty response)',
          model: data.model,
          provider: data.provider,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Network error calling AI proxy.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateTts = async () => {
    const pageText = docTab.pageTexts[docTab.currentPage - 1]?.text?.trim() || '';
    if (!pageText) {
      setTtsError(`Page ${docTab.currentPage} has no selectable text to read aloud.`);
      return;
    }

    setGeneratingAudio(true);
    setTtsError(null);
    setAudioDataUrl(null);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ttsModel,
          voiceName: ttsVoice,
          text: pageText.slice(0, 2600),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTtsError(data.error || `TTS failed (HTTP ${resp.status})`);
        return;
      }
      setAudioDataUrl(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Failed to generate audio.');
    } finally {
      setGeneratingAudio(false);
    }
  };

  const renderStatusIcon = (status: ValidationEntry['status']) => {
    if (status === 'valid') return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    if (status === 'rate_limited' || status === 'missing_key') {
      return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
    }
    return <XCircle className="w-4 h-4 text-red-600 shrink-0" />;
  };

  const quickActions = [
    {
      label: 'Summarize',
      icon: <FileText className="w-3.5 h-3.5" />,
      prompt: 'Provide a crisp executive summary of this document with key figures and page references.',
    },
    {
      label: 'नेपालीमा बुझाउनुहोस्',
      icon: <Languages className="w-3.5 h-3.5" />,
      prompt: 'यो कागजातको मुख्य बुँदाहरू, रकम र महत्वपूर्ण शर्तहरू स्पष्ट नेपाली भाषामा बुझाउनुहोस्।',
    },
    {
      label: 'Action Items & Dates',
      icon: <ListChecks className="w-3.5 h-3.5" />,
      prompt: 'Extract all deadlines, payment dates, amounts, and required action items as a clean checklist.',
    },
    {
      label: 'Risks & Clauses',
      icon: <Scale className="w-3.5 h-3.5" />,
      prompt: 'Identify legal/commercial risks, renewal clauses, late fees, and obligations for a small business owner.',
    },
    {
      label: 'Proofread',
      icon: <Wand2 className="w-3.5 h-3.5" />,
      prompt: 'Proofread the extracted text for clarity, grammar, or inconsistencies and list suggested improvements.',
    },
  ];

  const activeModelMeta = chatModels.find((m) => m.id === selectedModel);

  return (
    <aside
      aria-label="AI PDF Assistant"
      className="w-full md:w-[390px] lg:w-[430px] bg-white dark:bg-[#151A22] border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#C8322B] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              AI Document Assistant
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Gemini 4 / 3.8 &amp; Daily OpenRouter Free Models
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fetchCatalog(true)}
          disabled={loadingCatalog}
          title="Sync latest OpenRouter free models now"
          className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loadingCatalog ? 'animate-spin' : ''}`} />
          <span>Sync Daily</span>
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="px-4 pt-2.5 pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1">
        {(
          [
            { id: 'chat', label: 'Analyze & Chat' },
            { id: 'tts', label: 'Read Aloud (3.8)' },
            { id: 'keys', label: 'API Validation' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-[#C8322B]/10 text-[#C8322B] dark:text-[#EF635B]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYZE & CHAT */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Provider & Model Picker */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-[#11151C]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setProvider('gemini')}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    provider === 'gemini'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Gemini 4 / 3.1
                </button>
                <button
                  type="button"
                  onClick={() => setProvider('openrouter')}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    provider === 'openrouter'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  OpenRouter Free ({catalog?.openRouterModels.length ?? 0})
                </button>
              </div>

              <select
                aria-label="Context scope"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'all' | 'current')}
                className="h-7 px-2 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
              >
                <option value="all">All {docTab.pageCount} pages</option>
                <option value="current">Page {docTab.currentPage} only</option>
              </select>
            </div>

            <div className="space-y-1">
              <select
                aria-label="Select AI model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full h-8 px-2.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {chatModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.contextLength ? `(${Math.round(m.contextLength / 1000)}k ctx)` : ''}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">
                  {activeModelMeta?.description || 'Select a model to analyze this PDF.'}
                </span>
              </div>

              {catalog && provider === 'openrouter' && (
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>
                    Catalog: {catalog.openRouterSource === 'live' ? 'Live Daily Sync' : 'Offline Fallback'}
                  </span>
                  <span>Updated {catalog.lastUpdated.slice(0, 10)}</span>
                </div>
              )}
            </div>

            {catalogError && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{catalogError}</p>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {quickActions.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  disabled={sending}
                  onClick={() => runPrompt(qa.prompt)}
                  className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#C8322B] hover:text-[#C8322B] text-[11px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-45"
                >
                  {qa.icon}
                  <span>{qa.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3 text-xs text-slate-500 dark:text-slate-400">
                <p className="leading-relaxed">
                  Ask anything about <strong className="text-slate-800 dark:text-slate-200">{docTab.name}</strong> or pick a one-click business analysis action above.
                </p>
                <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2 text-[11px]">
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>
                    Core PDF editing, signing, and conversion stay 100% offline. Document text is sent to the selected AI provider only when you submit a request here.
                  </span>
                </div>
              </div>
            ) : (
              <>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    className="text-[11px] text-slate-500 hover:text-red-600 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear history</span>
                  </button>
                </div>
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 ml-6'
                        : m.role === 'error'
                          ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                          : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {m.text}
                    <div className="mt-1.5 flex items-center justify-between text-[10px] opacity-70 font-mono">
                      <span>{m.model || (m.role === 'user' ? 'You' : 'System')}</span>
                      <span>{m.timestamp}</span>
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 animate-pulse">
                    Analyzing document with {selectedModel}...
                  </div>
                )}
              </>
            )}
          </div>

          {/* Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPrompt(promptInput);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-[#151A22]"
          >
            <input
              type="text"
              aria-label="Ask AI about this PDF"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask in English or नेपाली..."
              className="flex-1 h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
            />
            <button
              type="submit"
              disabled={sending || !promptInput.trim()}
              aria-label="Send AI prompt"
              className="h-9 px-3 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: GEMINI 3.8 TTS READ ALOUD */}
      {activeTab === 'tts' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#C8322B]" />
              <span>Read Page Aloud — Gemini 3.8 Voice</span>
            </h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Synthesize natural studio narration for <strong>Page {docTab.currentPage}</strong> of {docTab.name} using Gemini 3.8 TTS models.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="tts-model" className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                Gemini 3.8 Audio Model
              </label>
              <select
                id="tts-model"
                value={ttsModel}
                onChange={(e) => setTtsModel(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {(ttsModels.length > 0
                  ? ttsModels
                  : [
                      { id: 'gemini-3.8-flash-lite-tts', name: 'Gemini 3.8 Flash Lite TTS' },
                      { id: 'gemini-3.8-flash-tts', name: 'Gemini 3.8 Flash TTS' },
                    ]
                ).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tts-voice" className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                Voice Persona
              </label>
              <select
                id="tts-voice"
                value={ttsVoice}
                onChange={(e) => setTtsVoice(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={generatingAudio}
              onClick={handleGenerateTts}
              className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white font-medium flex items-center justify-center gap-2"
            >
              <Volume2 className="w-4 h-4" />
              <span>
                {generatingAudio
                  ? 'Synthesizing WAV Audio...'
                  : `Read Page ${docTab.currentPage} Aloud`}
              </span>
            </button>
          </div>

          {ttsError && (
            <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
              {ttsError}
            </div>
          )}

          {audioDataUrl && (
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="font-medium text-slate-800 dark:text-slate-100">
                Page {docTab.currentPage} Narration Ready ({ttsVoice})
              </div>
              <audio controls src={audioDataUrl} className="w-full h-9" />
              <a
                href={audioDataUrl}
                download={`${docTab.name.replace(/\.pdf$/i, '')}_page_${docTab.currentPage}.wav`}
                className="inline-flex items-center gap-1.5 text-[#C8322B] font-medium hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download WAV Audio</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SERVER-SIDE API KEY VALIDATION & DAILY SYNC STATUS */}
      {activeTab === 'keys' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C8322B]" />
              <span>API Key &amp; Model Validation</span>
            </h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              API keys are stored securely on the server via environment secrets (<strong>Settings → Secrets</strong>) and never exposed to the browser. Run a live validation check below.
            </p>
          </div>

          <button
            type="button"
            disabled={validating}
            onClick={handleValidateKeys}
            className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white font-semibold flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{validating ? 'Validating Live Keys...' : 'Validate API Keys Now'}</span>
          </button>

          {/* Current Environment Presence */}
          <div className="space-y-2.5">
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Google Gemini (4 / 3.8 / 3.1)
                </span>
                <span className="font-mono text-[11px] text-slate-500">GEMINI_API_KEY</span>
              </div>
              {validationResults?.results.gemini ? (
                <div className="flex items-start gap-2 pt-1">
                  {renderStatusIcon(validationResults.results.gemini.status)}
                  <div className="space-y-0.5">
                    <div className="text-slate-800 dark:text-slate-200 font-medium">
                      {validationResults.results.gemini.message}
                    </div>
                    {validationResults.results.gemini.latencyMs !== undefined && (
                      <div className="font-mono text-[10px] text-slate-500">
                        Verified in {validationResults.results.gemini.latencyMs} ms
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-slate-600 dark:text-slate-400">
                  Environment status:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {catalog?.providers.geminiConfigured ? 'Configured on server' : 'Not configured yet'}
                  </strong>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  OpenRouter Free Models
                </span>
                <span className="font-mono text-[11px] text-slate-500">OPENROUTER_API_KEY</span>
              </div>
              {validationResults?.results.openrouter ? (
                <div className="flex items-start gap-2 pt-1">
                  {renderStatusIcon(validationResults.results.openrouter.status)}
                  <div className="space-y-0.5">
                    <div className="text-slate-800 dark:text-slate-200 font-medium">
                      {validationResults.results.openrouter.message}
                    </div>
                    {validationResults.results.openrouter.latencyMs !== undefined && (
                      <div className="font-mono text-[10px] text-slate-500">
                        Verified in {validationResults.results.openrouter.latencyMs} ms
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-slate-600 dark:text-slate-400">
                  Environment status:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {catalog?.providers.openRouterConfigured ? 'Configured on server' : 'Optional (not set)'}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {catalog && (
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Daily Model Auto-Refresh Schedule
              </div>
              <div>
                OpenRouter free models synced: <strong>{catalog.openRouterModels.length}</strong> ({catalog.openRouterSource})
              </div>
              <div className="font-mono">Last synced: {catalog.lastUpdated.replace('T', ' ').slice(0, 16)} UTC</div>
              <div className="font-mono">Next daily sync: {catalog.nextUpdateAt.replace('T', ' ').slice(0, 16)} UTC</div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
