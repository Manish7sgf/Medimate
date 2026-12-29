import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Maximize2,
  Paperclip,
  RotateCw,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiagnosisCard } from './DiagnosisCard';
import { FlowMap } from './FlowMap';
import { MedimateLogo } from './MedimateLogo';
import { useToast } from './Toast';
import type { ImageItem, MessageItem } from '../types/api';
import { downloadImageAsPdf, downloadImageFile } from '../utils/exportMedia';

interface MessageBubbleProps {
  message: MessageItem;
  isLatest: boolean;
  onQuickReply?: (text: string) => void;
  onRegenerate?: () => void;
}

export function MessageBubble({ message, isLatest, onQuickReply, onRegenerate }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [previewImg, setPreviewImg] = useState<ImageItem | null>(null);

  const meta = message.meta_json || {};
  const isEmergency = Boolean(meta.emergency);
  const quickReplies = isLatest && Array.isArray(meta.quick_replies) ? meta.quick_replies : [];
  const attachments = Array.isArray(meta.attachments) ? meta.attachments : [];
  const images = Array.isArray(meta.images) ? meta.images : [];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      notify('success', 'Copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('error', 'Copy failed', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message.content.replace(/[*#_`]/g, ''));
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {attachments.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5">
            {attachments.map((name, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Paperclip className="w-3 h-3" aria-hidden="true" />
                {name}
              </span>
            ))}
          </div>
        )}
        <div
          className="max-w-[85%] sm:max-w-[72%] px-4 py-2.5 rounded-2xl rounded-br-sm text-sm leading-relaxed text-white whitespace-pre-wrap"
          style={{
            background: 'linear-gradient(135deg, #0284c7 0%, #0891b2 100%)',
            boxShadow: '0 4px 14px -4px var(--color-primary-glow)',
          }}
        >
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3.5">
      {isEmergency ? (
        <div
          className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-white mt-0.5"
          style={{ backgroundColor: '#dc2626', boxShadow: '0 0 14px rgba(220,38,38,0.45)' }}
          aria-hidden="true"
        >
          <ShieldAlert className="w-4 h-4" strokeWidth={2} />
        </div>
      ) : (
        <MedimateLogo size={32} className="shrink-0 mt-0.5 drop-shadow-[0_0_8px_rgba(5,150,105,0.3)]" />
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Medimate
          </span>
          {(meta.stage === 'assessment' || meta.stage === 'emergency') && (
            <span
              className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: isEmergency ? 'var(--color-danger-soft)' : 'var(--color-accent-soft)',
                color: isEmergency ? 'var(--color-danger)' : 'var(--color-accent)',
              }}
            >
              {isEmergency ? 'Urgent' : 'Assessment'}
            </span>
          )}
        </div>

        <div
          className={`rounded-2xl border text-sm leading-relaxed ${
            isEmergency ? 'px-4 py-3.5' : 'px-4 py-3.5'
          }`}
          style={{
            backgroundColor: isEmergency ? 'var(--color-danger-soft)' : 'var(--bg-surface)',
            borderColor: isEmergency ? 'var(--color-danger)' : 'var(--border-subtle)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="md-content">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                table: ({ children }) => (
                  <div className="table-scroll">
                    <table>{children}</table>
                  </div>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        </div>

        {meta.assessment && <DiagnosisCard assessment={meta.assessment} />}

        {/* Verified online visual references with preview & download */}
        {images.length > 0 && (
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {images.map((img, i) => (
              <div
                key={i}
                className="group rounded-2xl border overflow-hidden flex flex-col transition-all hover:border-sky-500/60"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewImg(img)}
                  className="aspect-[4/3] w-full overflow-hidden relative cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                  aria-label={`Preview ${img.title}`}
                >
                  <img
                    src={img.url}
                    alt={img.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-2 top-2 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </button>
                <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {img.title}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadImageFile(img)}
                      className="p-1 rounded hover:bg-slate-500/10 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                      title="Download image"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadImageAsPdf(img)}
                      className="p-1 rounded hover:bg-slate-500/10 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                      title="Save as PDF"
                    >
                      <FileText className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Image Preview Lightbox */}
        {previewImg && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewImg(null)}
          >
            <div
              className="w-full max-w-2xl rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {previewImg.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadImageFile(previewImg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Image
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadImageAsPdf(previewImg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <a
                    href={previewImg.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--color-primary)' }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Source
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewImg(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 flex items-center justify-center max-h-[75vh] overflow-auto" style={{ backgroundColor: 'var(--bg-page)' }}>
                <img src={previewImg.url} alt={previewImg.title} className="max-h-[68vh] w-auto rounded-xl object-contain" />
              </div>
            </div>
          </div>
        )}

        {/* Interactive step-by-step Flow Map */}
        {meta.flow_map && <FlowMap flowMap={meta.flow_map} />}

        {/* Quick-reply chips */}
        {quickReplies.length > 0 && onQuickReply && (
          <div className="flex flex-wrap gap-2 mt-3.5">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => onQuickReply(reply)}
                className="btn-glow-soft px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer min-h-[34px]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--color-primary)',
                  backgroundColor: 'var(--color-primary-soft)',
                }}
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        {/* Icon-only compact action row */}
        <div className="flex items-center gap-1 mt-2" style={{ color: 'var(--text-muted)' }}>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
            aria-label={copied ? 'Copied' : 'Copy response'}
            title={copied ? 'Copied' : 'Copy'}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--color-accent)' }} strokeWidth={2} />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.85} />
            )}
          </button>
          <button
            type="button"
            onClick={handleSpeak}
            className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
            aria-label={speaking ? 'Stop reading aloud' : 'Read aloud'}
            title={speaking ? 'Stop' : 'Listen'}
          >
            {speaking ? (
              <VolumeX className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} strokeWidth={1.85} />
            ) : (
              <Volume2 className="w-3.5 h-3.5" strokeWidth={1.85} />
            )}
          </button>
          {isLatest && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
              aria-label="Regenerate response"
              title="Regenerate"
            >
              <RotateCw className="w-3.5 h-3.5" strokeWidth={1.85} />
            </button>
          )}
          {meta.latency_ms ? (
            <span className="ml-1.5 text-[11px] tabular-nums opacity-65">
              {meta.latency_ms >= 60000
                ? `${Math.floor(meta.latency_ms / 60000)}m ${Math.round((meta.latency_ms % 60000) / 1000)}s`
                : `${(meta.latency_ms / 1000).toFixed(1)}s`}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
