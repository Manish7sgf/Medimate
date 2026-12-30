import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  Download,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Monitor,
  Moon,
  PanelLeftOpen,
  Paperclip,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Sun,
  X,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { DisclaimerModal } from './components/DisclaimerModal';
import { EmergencyAlertModal } from './components/EmergencyAlertModal';
import { MedimateLogo } from './components/MedimateLogo';
import { MessageBubble } from './components/MessageBubble';
import { PreviewPanel, type PreviewTarget } from './components/PreviewPanel';
import { ProfileModal } from './components/ProfileModal';
import { RecordsView } from './components/RecordsView';
import { Sidebar } from './components/Sidebar';
import { useToast } from './components/Toast';
import { useTheme, type ThemeMode } from './hooks/useTheme';
import { api, getStoredToken, setStoredToken } from './services/api';
import type {
  AssessmentData,
  ConversationSummary,
  FileAttachmentPayload,
  HealthRecord,
  MessageItem,
  User,
} from './types/api';

const STARTER_PROMPTS = [
  'I have a fever and sore throat since yesterday',
  'Persistent headache for 3 days, mild nausea',
  'Dry cough and fatigue for 5 days',
  'Suggest home workouts with images and a routine table',
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

type LoaderKind = 'greeting' | 'images' | 'plan' | 'report' | 'symptoms' | 'thinking';
type PendingState = { kind: LoaderKind; label: string };

function detectLoaderKind(text: string, hasFiles: boolean): PendingState {
  if (hasFiles || /\b(report|lab|blood test|x-?ray|mri|ct scan|pdf|document|results?)\b/i.test(text)) {
    return { kind: 'report', label: 'Reviewing report...' };
  }
  if (/\b(image|images|photo|photos|picture|pictures|visual|show me)\b/i.test(text)) {
    return { kind: 'images', label: 'Finding images...' };
  }
  if (/\b(exercise|workout|stretch|yoga|diet|meal|nutrition|routine|plan|table|flow|chart|diagram|schedule|tips)\b/i.test(text)) {
    return { kind: 'plan', label: 'Creating plan...' };
  }
  if (/^\s*(hi+|hey+|hello+|thanks?|thank you|ok|okay|vanakkam|namaste)[!.?\s]*$/i.test(text)) {
    return { kind: 'greeting', label: 'Loading...' };
  }
  if (/\b(fever|cough|pain|ache|headache|cold|flu|rash|nausea|vomit|dizzy|fatigue|tired|sore|throat|swelling|allergy|symptom|symptoms|infection|bleeding|stomach|chest|breath)\b/i.test(text)) {
    return { kind: 'symptoms', label: 'Analyzing symptoms...' };
  }
  return { kind: 'thinking', label: 'Thinking...' };
}

function parseRoute(pathname: string): { view: 'chat' | 'records'; conversationId: number | null } {
  if (pathname === '/records' || pathname.startsWith('/records/')) {
    return { view: 'records', conversationId: null };
  }
  const match = pathname.match(/^\/c\/(\d+)\/?$/);
  if (match) {
    return { view: 'chat', conversationId: Number(match[1]) };
  }
  return { view: 'chat', conversationId: null };
}

function chatKey(id: number | null): string {
  return id === null ? 'new' : String(id);
}

const THEME_ORDER: ThemeMode[] = ['dark', 'light', 'system'];

export function App() {
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const { notify } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('medimate_sidebar_width'));
    return Number.isFinite(saved) && saved >= 220 && saved <= 440 ? saved : 288;
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget>(null);
  const [emergencyModal, setEmergencyModal] = useState<{
    open: boolean;
    level: 'emergency' | 'severe';
    title: string;
    summary: string;
    assessment?: AssessmentData | null;
  } | null>(null);

  const initialRoute = parseRoute(window.location.pathname);
  const [activeView, setActiveView] = useState<'chat' | 'records'>(initialRoute.view);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(initialRoute.conversationId);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [records, setRecords] = useState<HealthRecord[]>([]);

  const [input, setInput] = useState('');
  // Per-chat pending loader state — switching chats never leaks another chat's animation
  const [pendingByChat, setPendingByChat] = useState<Record<string, PendingState>>({});
  const [errorByChat, setErrorByChat] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<FileAttachmentPayload[]>([]);
  const [listening, setListening] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  // Refs for race-condition-free async updates across chat switches
  const activeConvIdRef = useRef<number | null>(initialRoute.conversationId);
  const activeViewRef = useRef<'chat' | 'records'>(initialRoute.view);
  const fetchSeqRef = useRef(0);

  const mainRef = useRef<HTMLElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  const navigate = useCallback((view: 'chat' | 'records', convId: number | null, replace = false) => {
    const path = view === 'records' ? '/records' : convId !== null ? `/c/${convId}` : '/';
    if (window.location.pathname !== path) {
      if (replace) window.history.replaceState({}, '', path);
      else window.history.pushState({}, '', path);
    }
    setActiveView(view);
    setActiveConversationId(convId);
    activeViewRef.current = view;
    activeConvIdRef.current = convId;
  }, []);

  const handleResizeSidebar = (nextWidth: number) => {
    setSidebarWidth(nextWidth);
    localStorage.setItem('medimate_sidebar_width', String(nextWidth));
  };

  // Auth check on load
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api
      .me()
      .then((u) => setUser(u))
      .catch(() => setStoredToken(null))
      .finally(() => setAuthChecking(false));
  }, []);

  const refreshSidebar = useCallback(async () => {
    if (!user) return;
    try {
      const [convs, recs] = await Promise.all([api.listConversations(), api.listRecords()]);
      setConversations(convs);
      setRecords(recs);
    } catch {
      // silent refresh
    }
  }, [user]);

  useEffect(() => {
    refreshSidebar();
  }, [refreshSidebar]);

  const loadConversationById = useCallback(
    async (id: number) => {
      const seq = ++fetchSeqRef.current;
      setLoadingConversation(true);
      setMessages([]);
      try {
        const detail = await api.getConversation(id);
        if (fetchSeqRef.current !== seq) return; // stale request from an older click
        setMessages(detail.messages);
      } catch {
        if (fetchSeqRef.current !== seq) return;
        // Conversation deleted or invalid URL — cleanly return to /
        navigate('chat', null, true);
      } finally {
        if (fetchSeqRef.current === seq) setLoadingConversation(false);
      }
    },
    [navigate]
  );

  // Restore deep-linked conversation on initial load / browser refresh
  useEffect(() => {
    if (!user) return;
    if (activeView === 'chat' && activeConversationId !== null) {
      loadConversationById(activeConversationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Browser back / forward button support
  useEffect(() => {
    const onPopState = () => {
      const route = parseRoute(window.location.pathname);
      setActiveView(route.view);
      setActiveConversationId(route.conversationId);
      activeViewRef.current = route.view;
      activeConvIdRef.current = route.conversationId;
      if (route.view === 'chat' && route.conversationId !== null) {
        loadConversationById(route.conversationId);
      } else if (route.view === 'chat') {
        fetchSeqRef.current++;
        setLoadingConversation(false);
        setMessages([]);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [loadConversationById]);

  const currentKey = chatKey(activeConversationId);
  const currentPending = pendingByChat[currentKey] || null;
  const currentError = errorByChat[currentKey] || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentPending]);

  const handleMainScroll = () => {
    const el = mainRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distance > 180);
  };

  const cycleTheme = () => {
    const idx = THEME_ORDER.indexOf(themeMode);
    setThemeMode(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
  };

  const handleExport = () => {
    if (!messages.length) return;
    const title =
      conversations.find((c) => c.id === activeConversationId)?.title || 'Medimate Consultation';
    const lines = [
      `# ${title}`,
      `Exported: ${new Date().toLocaleString()}`,
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'Patient' : 'Medimate'}\n${m.content}\n`),
      '---',
      '*Informational guidance only — not a substitute for professional medical diagnosis.*',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'consultation'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Consultation exported', `${title}.md`);
  };

  const handleSelectConversation = (id: number) => {
    if (activeView === 'chat' && activeConversationId === id) return;
    setPreviewTarget(null);
    navigate('chat', id);
    loadConversationById(id);
  };

  const handleNewConversation = () => {
    fetchSeqRef.current++;
    setLoadingConversation(false);
    setMessages([]);
    setAttachments([]);
    setPreviewTarget(null);
    navigate('chat', null);
  };

  const handleDeleteConversation = async (id: number) => {
    try {
      await api.deleteConversation(id);
      if (activeConversationId === id) handleNewConversation();
      setPendingByChat((prev) => {
        const next = { ...prev };
        delete next[String(id)];
        return next;
      });
      notify('success', 'Consultation deleted');
      refreshSidebar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete conversation.';
      notify('error', 'Delete failed', msg);
      setErrorByChat((prev) => ({ ...prev, [currentKey]: msg }));
    }
  };

  const handleDeleteRecord = async (id: number) => {
    try {
      await api.deleteRecord(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      notify('success', 'Health record removed');
    } catch {
      notify('error', 'Could not remove record');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const next: FileAttachmentPayload[] = [];
    for (const file of files.slice(0, 3)) {
      if (file.size > 5 * 1024 * 1024) {
        notify('warning', 'File too large', `"${file.name}" exceeds the 5 MB limit.`);
        continue;
      }
      try {
        const content = await fileToBase64(file);
        next.push({ name: file.name, size: file.size, type: file.type, content });
      } catch {
        notify('error', 'File read error', `Could not read "${file.name}".`);
      }
    }
    if (next.length > 0) {
      notify('info', next.length === 1 ? 'File attached' : `${next.length} files attached`, next.map((f) => f.name).join(', '));
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 3));
  };

  const handleToggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      notify('warning', 'Voice input unavailable', 'Try Chrome or Edge for speech-to-text.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSend = async (overrideText?: string, opts?: { isRetry?: boolean }) => {
    if (overrideText === 'Try again') {
      const lastUser = [...messages]
        .reverse()
        .find((m) => m.role === 'user' && m.content.trim().toLowerCase() !== 'try again');
      if (lastUser) return handleSend(lastUser.content, { isRetry: true });
      return;
    }
    const text = (overrideText ?? input).trim();
    const targetConvId = activeConversationId;
    const originKey = chatKey(targetConvId);

    if (!text || pendingByChat[originKey]) return;

    const currentFiles = opts?.isRetry ? [] : [...attachments];
    if (!overrideText && !opts?.isRetry) {
      setInput('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }
    if (!opts?.isRetry) setAttachments([]);

    setErrorByChat((prev) => {
      const next = { ...prev };
      delete next[originKey];
      return next;
    });
    setPendingByChat((prev) => ({
      ...prev,
      [originKey]: detectLoaderKind(text, currentFiles.length > 0),
    }));

    if (opts?.isRetry) {
      // Remove the last assistant message cleanly without duplicating the user bubble
      setMessages((prev) => {
        if (prev.length > 0 && prev[prev.length - 1].role === 'assistant') {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } else {
      const tempUserMsg: MessageItem = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: text,
        created_at: new Date().toISOString(),
        meta_json: currentFiles.length ? { attachments: currentFiles.map((f) => f.name) } : null,
      };
      setMessages((prev) => [...prev, tempUserMsg]);
    }

    try {
      const res = await api.sendMessage({
        message: text,
        conversation_id: targetConvId,
        files: currentFiles.length ? currentFiles : undefined,
        new_conversation: targetConvId === null,
      });

      // Only mutate the visible chat if the user is STILL viewing the originating chat!
      const stillViewingOrigin =
        activeViewRef.current === 'chat' && activeConvIdRef.current === targetConvId;

      if (stillViewingOrigin) {
        if (targetConvId === null) {
          navigate('chat', res.conversation_id, true);
        }
        const assistantMsg: MessageItem = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: res.response,
          created_at: new Date().toISOString(),
          meta_json: {
            stage: res.stage,
            quick_replies: res.quick_replies,
            emergency: res.emergency,
            assessment: res.assessment || null,
            images: res.images || [],
            flow_map: res.flow_map || null,
            model_used: res.model_used,
            latency_ms: res.latency_ms,
          },
        };
        setMessages((prev) => [...prev, assistantMsg]);

        // Pop centered Emergency / Urgent Care card immediately for critical situations
        const isCritical = Boolean(res.emergency || res.assessment?.severity === 'emergency');
        const isSevere = res.assessment?.severity === 'severe';
        if (isCritical || isSevere) {
          setEmergencyModal({
            open: true,
            level: isCritical ? 'emergency' : 'severe',
            title: res.assessment?.disease || (isCritical ? 'Seek Emergency Care Immediately' : 'Urgent Medical Evaluation Needed'),
            summary:
              res.assessment?.summary ||
              'Your symptoms indicate a condition that needs immediate attention from a licensed doctor or emergency services.',
            assessment: res.assessment || null,
          });
        }
      }

      refreshSidebar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message.';
      notify('error', 'Request failed', msg);
      setErrorByChat((prev) => ({ ...prev, [originKey]: msg }));
    } finally {
      setPendingByChat((prev) => {
        const next = { ...prev };
        delete next[originKey];
        return next;
      });
    }
  };

  const handleRegenerate = () => {
    const lastUser = [...messages]
      .reverse()
      .find((m) => m.role === 'user' && m.content.trim().toLowerCase() !== 'try again');
    if (lastUser) handleSend(lastUser.content, { isRetry: true });
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setConversations([]);
    setRecords([]);
    setPendingByChat({});
    setErrorByChat({});
    handleNewConversation();
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-page)' }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--color-primary)' }} />
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={(u) => setUser(u)} />;
  }

  const hasEmergency = messages.some((m) => m.meta_json?.emergency);
  const ThemeIcon = themeMode === 'light' ? Sun : themeMode === 'dark' ? Moon : Monitor;

  return (
    <div className="h-[100dvh] flex overflow-hidden" style={{ backgroundColor: 'var(--bg-page)' }}>
      <Sidebar
        open={sidebarOpen}
        desktopCollapsed={desktopCollapsed}
        width={sidebarWidth}
        onResize={handleResizeSidebar}
        onCloseMobile={() => setSidebarOpen(false)}
        onToggleCollapse={() => setDesktopCollapsed(true)}
        user={user}
        activeView={activeView}
        onSelectView={(v) => navigate(v, v === 'records' ? null : activeConversationId)}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenDisclaimer={() => setDisclaimerOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top bar */}
        <header
          className="h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 -ml-2 rounded-lg lg:hidden cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {desktopCollapsed && (
              <button
                type="button"
                onClick={() => setDesktopCollapsed(false)}
                className="group hidden lg:flex items-center justify-center relative w-9 h-9 rounded-xl cursor-pointer transition-colors hover:bg-slate-500/10"
                aria-label="Expand sidebar"
                title="Open sidebar"
              >
                <MedimateLogo
                  size={30}
                  className="transition-all duration-150 group-hover:opacity-0 group-hover:scale-90 drop-shadow-[0_0_10px_rgba(2,132,199,0.35)]"
                />
                <PanelLeftOpen
                  className="w-5 h-5 absolute opacity-0 scale-90 transition-all duration-150 group-hover:opacity-100 group-hover:scale-100"
                  style={{ color: 'var(--text-primary)' }}
                  strokeWidth={1.85}
                />
              </button>
            )}

            <h1 className="text-sm sm:text-base font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {activeView === 'records'
                ? 'Health Records'
                : activeConversationId
                  ? conversations.find((c) => c.id === activeConversationId)?.title || 'Consultation'
                  : 'New Consultation'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(activeView === 'chat' && messages.length > 0) && (
              <button
                type="button"
                onClick={handleExport}
                className="btn-glow-soft inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                aria-label="Export consultation summary"
                title="Export consultation summary"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.85} />
                <span className="hidden sm:inline">Export</span>
              </button>
            )}

            {/* Quick one-tap New Chat button on mobile (and when desktop sidebar is collapsed) */}
            <button
              type="button"
              onClick={handleNewConversation}
              className={`btn-glow-soft p-2 rounded-xl border cursor-pointer ${
                desktopCollapsed ? 'inline-flex' : 'inline-flex lg:hidden'
              }`}
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="New consultation"
              title="New consultation"
            >
              <SquarePen className="w-4 h-4" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              className="btn-glow-soft p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label={`Switch theme (current: ${themeMode})`}
              title={`Theme: ${themeMode}`}
            >
              <ThemeIcon className="w-4 h-4" strokeWidth={1.85} />
            </button>
          </div>
        </header>

        {/* Emergency sticky banner */}
        {activeView === 'chat' && hasEmergency && (
          <div
            role="alert"
            className="px-4 sm:px-6 py-2.5 border-b flex items-center gap-2.5 text-xs font-medium shrink-0"
            style={{
              backgroundColor: 'var(--color-danger-soft)',
              borderColor: 'var(--color-danger)',
              color: 'var(--color-danger)',
            }}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Emergency red-flag symptoms detected. Please call emergency services (911 / 112 / 999 / 108) or visit the nearest ER immediately.
            </span>
          </div>
        )}

        {activeView === 'records' ? (
          <RecordsView records={records} onDelete={handleDeleteRecord} />
        ) : (
          <>
            {/* Message area */}
            <main
              ref={mainRef}
              onScroll={handleMainScroll}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
            >
              <div className="max-w-3xl mx-auto space-y-6">
                {loadingConversation ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--color-primary)' }} />
                    <span>Loading consultation...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-6 sm:py-16 text-center space-y-5 sm:space-y-7">
                    <MedimateLogo
                      size={64}
                      className="mx-auto drop-shadow-[0_0_24px_rgba(2,132,199,0.38)]"
                    />
                    <div className="space-y-2 max-w-lg mx-auto">
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                        How can I help you today?
                      </h2>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Share your symptoms or upload a lab report. Medimate asks targeted follow-up questions and builds a structured triage summary.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto text-left">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handleSend(prompt)}
                          className="btn-glow-soft p-4 rounded-2xl border text-xs sm:text-sm font-medium flex items-start gap-2.5 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <Sparkles
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: 'var(--color-primary)' }}
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span>{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      isLatest={idx === messages.length - 1}
                      onQuickReply={(text) => handleSend(text)}
                      onRegenerate={handleRegenerate}
                      onOpenPreview={setPreviewTarget}
                    />
                  ))
                )}

                {currentPending && (
                  <div className="flex items-start gap-3.5" aria-live="polite" aria-label={currentPending.label}>
                    <div className="loader-ring shrink-0 mt-0.5 rounded-xl">
                      <MedimateLogo size={32} className="animate-pulse" />
                    </div>
                    <div className="space-y-2.5 flex-1 max-w-lg pt-1.5">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1" aria-hidden="true">
                          <span className="loader-dot" />
                          <span className="loader-dot" />
                          <span className="loader-dot" />
                        </div>
                        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          {currentPending.label}
                        </span>
                      </div>

                      {currentPending.kind === 'images' ? (
                        <div className="grid grid-cols-3 gap-2 max-w-sm">
                          <div className="loader-shimmer aspect-[4/3] rounded-xl" />
                          <div className="loader-shimmer aspect-[4/3] rounded-xl" />
                          <div className="loader-shimmer aspect-[4/3] rounded-xl" />
                        </div>
                      ) : currentPending.kind === 'plan' ? (
                        <div className="space-y-1.5 max-w-md">
                          <div className="loader-shimmer h-6 w-full rounded-lg" />
                          <div className="loader-shimmer h-5 w-11/12 rounded-lg" />
                          <div className="loader-shimmer h-5 w-4/5 rounded-lg" />
                        </div>
                      ) : currentPending.kind === 'greeting' ? (
                        <div className="loader-shimmer h-2.5 w-2/5 rounded-full" />
                      ) : (
                        <div className="space-y-1.5 max-w-md">
                          <div className="loader-shimmer h-2.5 w-4/5 rounded-full" />
                          <div className="loader-shimmer h-2.5 w-3/5 rounded-full" />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {currentError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl border text-xs"
                    style={{
                      backgroundColor: 'var(--color-danger-soft)',
                      borderColor: 'var(--color-danger)',
                      color: 'var(--color-danger)',
                    }}
                  >
                    {currentError}
                  </div>
                )}

                <div ref={bottomRef} />
              </div>
            </main>

            {/* Floating Scroll-to-Bottom button */}
            {showScrollBtn && (
              <button
                type="button"
                onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="btn-glow-soft absolute right-6 bottom-28 z-20 p-2 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                aria-label="Scroll to latest message"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}

            {/* Modern Floating-Style Composer */}
            <footer
              className="px-3 sm:px-6 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))] shrink-0"
              style={{ backgroundColor: 'var(--bg-page)' }}
            >
              <div className="max-w-3xl mx-auto space-y-2">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((file, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <Paperclip className="w-3 h-3" aria-hidden="true" />
                        <span className="max-w-[160px] truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove ${file.name}`}
                          className="cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="composer-glow flex items-end gap-1.5 p-2 rounded-3xl border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,.csv"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2.5 rounded-full cursor-pointer hover:bg-slate-500/10 transition-colors shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Attach PDF or text report"
                    title="Attach medical report"
                  >
                    <Paperclip className="w-4 h-4" strokeWidth={1.9} />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`p-2.5 rounded-full cursor-pointer hover:bg-slate-500/10 transition-colors shrink-0 ${
                      listening ? 'animate-pulse' : ''
                    }`}
                    style={{ color: listening ? 'var(--color-danger)' : 'var(--text-muted)' }}
                    aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                    title="Voice input"
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" strokeWidth={1.9} />}
                  </button>

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 144)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Ask about symptoms..."
                    className={`flex-1 resize-none bg-transparent py-2.5 px-2 text-base sm:text-sm outline-none max-h-36 leading-snug ${
                      input.includes('\n') || input.length > 40 ? 'overflow-y-auto' : 'overflow-y-hidden'
                    }`}
                    style={{ color: 'var(--text-primary)' }}
                  />

                  <button
                    type="submit"
                    disabled={Boolean(currentPending) || !input.trim()}
                    className="btn-glow w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                    aria-label="Send message"
                    title="Send message"
                  >
                    {currentPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
                    )}
                  </button>
                </form>

                <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
                  Informational guidance only — always consult a licensed doctor for diagnosis or emergencies.
                </p>
              </div>
            </footer>
          </>
        )}
      </div>

      <PreviewPanel preview={previewTarget} onClose={() => setPreviewTarget(null)} />
      <EmergencyAlertModal
        open={Boolean(emergencyModal?.open)}
        level={emergencyModal?.level || 'emergency'}
        title={emergencyModal?.title || 'Medical Alert'}
        summary={emergencyModal?.summary || ''}
        assessment={emergencyModal?.assessment || null}
        onClose={() => setEmergencyModal(null)}
      />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <DisclaimerModal open={disclaimerOpen} onClose={() => setDisclaimerOpen(false)} />
    </div>
  );
}

export default App;
