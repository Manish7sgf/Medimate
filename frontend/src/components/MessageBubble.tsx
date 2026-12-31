import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Download,
  FileText,
  PanelRightOpen,
  Paperclip,
  RotateCw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DiagnosisCard } from './DiagnosisCard';
import { FlowMap } from './FlowMap';
import type { PreviewTarget } from './PreviewPanel';
import { useToast } from './Toast';
import type { MessageItem } from '../types/api';
import { downloadImageAsPdf, downloadImageFile } from '../utils/exportMedia';

interface MessageBubbleProps {
  message: MessageItem;
  isLatest: boolean;
  onQuickReply?: (text: string) => void;
  onRegenerate?: () => void;
  onOpenPreview?: (target: PreviewTarget) => void;
}

/**
 * Organize & sanitize LLM markdown output:
 * 1. Break inline numbered lists (`: 1. ... 2. ... 3. ...`) into clean stacked lines.
 * 2. Ensure GFM tables always have blank lines before header rows.
 * 3. Drop an incomplete/truncated final table row.
 */
function normalizeMarkdown(raw: string): string {
  // 1. Split inline numbered items (`(1)`, `(2)`, `1)`, `1.`, `[1]`), including `, and (2) ...`
  const text = raw
    .replace(/\r\n/g, '\n')
    .replace(
      /(?:,\s*and\s+|\s+and\s+|[:?!.;,]\s*)(?:\((\d{1,2})\)|\[(\d{1,2})\]|(\d{1,2})[.)])\s+([A-Za-z*"'`])/g,
      (full, g1?: string, g2?: string, g3?: string, firstChar?: string) => {
        const num = g1 || g2 || g3 || '1';
        const cap = firstChar && /[a-z]/.test(firstChar) ? firstChar.toUpperCase() : firstChar || '';
        const lead = full.startsWith(':') ? ':' : full.startsWith('?') ? '?' : full.startsWith('!') ? '!' : full.startsWith('.') ? '.' : '';
        return num === '1' ? `${lead}\n\n${num}. ${cap}` : `${lead}\n${num}. ${cap}`;
      }
    );

  const lines = text.split('\n');
  const out: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const next = lines[i + 1] ?? '';
    const isTableHeader =
      line.trim().startsWith('|') && /^\|[\s:-]+\|/.test(next.trim());

    if (isTableHeader && out.length > 0 && out[out.length - 1].trim() !== '') {
      out.push('');
    }
    out.push(line);
  }

  // Drop an obviously truncated final table row (missing trailing cells)
  if (out.length >= 3) {
    const last = out[out.length - 1].trim();
    const sepIdx = out.findIndex((l) => /^\|[\s:-]+\|/.test(l.trim()));
    if (sepIdx !== -1 && last.startsWith('|')) {
      const expectedCols = out[sepIdx].trim().split('|').filter(Boolean).length;
      const actualCols = last.split('|').filter((c) => c.trim() !== '').length;
      if (actualCols > 0 && actualCols < expectedCols && out.length - 1 > sepIdx) {
        out.pop();
      }
    }
  }

  return out.join('\n');
}

export function MessageBubble({
  message,
  isLatest,
  onQuickReply,
  onRegenerate,
  onOpenPreview,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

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
    <div className="flex flex-col items-start">
      <div className="w-full min-w-0 space-y-3">
        {(meta.stage === 'assessment' || meta.stage === 'emergency' || isEmergency) && (
          <div className="flex items-center gap-2 px-0.5">
            {isEmergency && (
              <ShieldAlert
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--color-danger)' }}
                strokeWidth={2.1}
                aria-hidden="true"
              />
            )}
            <span
              className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: isEmergency ? 'var(--color-danger-soft)' : 'var(--color-accent-soft)',
                color: isEmergency ? 'var(--color-danger)' : 'var(--color-accent)',
              }}
            >
              {isEmergency ? 'Urgent' : 'Assessment'}
            </span>
          </div>
        )}

        <div
          className="rounded-2xl border text-sm leading-relaxed px-5 py-4"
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
              {normalizeMarkdown(message.content)}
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
                  onClick={() => onOpenPreview?.({ kind: 'image', data: img })}
                  className="aspect-[4/3] w-full overflow-hidden relative cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                  aria-label={`Preview ${img.title}`}
                  title="Open in preview sidebar"
                >
                  <img
                    src={img.url}
                    alt={img.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-2 top-2 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <PanelRightOpen className="w-3.5 h-3.5" />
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

        {/* Collapsible Flow Map with right-side Preview trigger */}
        {meta.flow_map && (
          <FlowMap
            flowMap={meta.flow_map}
            onOpenPreview={(data) => onOpenPreview?.({ kind: 'flow', data })}
          />
        )}

        {/* Quick-reply suggestion chips */}
        {quickReplies.length > 0 && onQuickReply && (
          <div className="flex flex-wrap gap-2 pt-0.5">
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

        {/* Unified icon-only action toolbar */}
        <div className="flex items-center gap-1 pt-0.5 px-0.5" style={{ color: 'var(--text-muted)' }}>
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
            <>
              <span
                className="mx-1 h-3 w-px"
                style={{ backgroundColor: 'var(--border-strong)' }}
                aria-hidden="true"
              />
              <span className="text-[11px] tabular-nums opacity-70">
                {meta.latency_ms >= 60000
                  ? `${Math.floor(meta.latency_ms / 60000)}m ${Math.round((meta.latency_ms % 60000) / 1000)}s`
                  : `${(meta.latency_ms / 1000).toFixed(1)}s`}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
