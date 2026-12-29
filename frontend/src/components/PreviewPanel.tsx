import { ArrowDown, Download, ExternalLink, FileText, GitMerge, ImageDown, X } from 'lucide-react';
import type { FlowMapData, ImageItem } from '../types/api';
import {
  downloadFlowMapPdf,
  downloadFlowMapPng,
  downloadFlowMapSvg,
  downloadImageAsPdf,
  downloadImageFile,
} from '../utils/exportMedia';
import { useToast } from './Toast';

export type PreviewTarget =
  | { kind: 'flow'; data: FlowMapData }
  | { kind: 'image'; data: ImageItem }
  | null;

interface PreviewPanelProps {
  preview: PreviewTarget;
  onClose: () => void;
}

/**
 * Right-side artifact Preview Sidebar (inspired by Claude Artifacts / ChatGPT Canvas).
 * Shows Flow Maps and Images cleanly beside the chat instead of cluttering the message stream.
 */
export function PreviewPanel({ preview, onClose }: PreviewPanelProps) {
  const { notify } = useToast();
  if (!preview) return null;

  return (
    <>
      {/* Mobile/tablet backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] xl:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Preview panel"
        className="fixed xl:relative inset-y-0 right-0 z-50 w-full sm:w-[400px] xl:w-[410px] shrink-0 flex flex-col border-l"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {/* Header */}
        <div
          className="h-16 px-4 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {preview.kind === 'flow' ? (
              <GitMerge className="w-4 h-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
            ) : (
              <ImageDown className="w-4 h-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
            )}
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {preview.data.title}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-500/10 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close preview panel"
            title="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {preview.kind === 'flow' ? (
            <div className="space-y-1.5">
              {preview.data.steps.map((step, idx) => {
                const isLast = idx === preview.data.steps.length - 1;
                return (
                  <div key={idx}>
                    <div
                      className="flex items-start gap-3 p-3.5 rounded-xl border"
                      style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 mt-0.5"
                        style={{
                          background: isLast
                            ? 'linear-gradient(135deg, #059669 0%, #0d9488 100%)'
                            : 'linear-gradient(135deg, #0284c7 0%, #0891b2 100%)',
                        }}
                      >
                        {idx + 1}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {step.title}
                          </span>
                          {step.badge && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--color-primary-soft)',
                                color: 'var(--color-primary)',
                              }}
                            >
                              {step.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {step.detail}
                        </p>
                      </div>
                    </div>
                    {!isLast && (
                      <div className="flex justify-center py-1" aria-hidden="true">
                        <ArrowDown className="w-3.5 h-3.5 opacity-60" style={{ color: 'var(--color-primary)' }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className="rounded-2xl border overflow-hidden p-2 flex items-center justify-center"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)' }}
              >
                <img
                  src={preview.data.url}
                  alt={preview.data.title}
                  className="w-full max-h-[60vh] rounded-xl object-contain"
                />
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Search term: <span style={{ color: 'var(--text-secondary)' }}>{preview.data.query}</span>
              </p>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div
          className="p-3.5 border-t flex flex-wrap gap-2 shrink-0"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-page)' }}
        >
          {preview.kind === 'flow' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  downloadFlowMapSvg(preview.data);
                  notify('success', 'SVG downloaded', `${preview.data.title}.svg`);
                }}
                className="flex-1 btn-glow-soft inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <Download className="w-3.5 h-3.5" />
                SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadFlowMapPng(preview.data);
                  notify('success', 'PNG downloaded', `${preview.data.title}.png`);
                }}
                className="flex-1 btn-glow-soft inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <ImageDown className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadFlowMapPdf(preview.data);
                  notify('info', 'Opening print preview', 'Select "Save as PDF".');
                }}
                className="flex-1 btn-glow inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  downloadImageFile(preview.data);
                  notify('success', 'Image download started');
                }}
                className="flex-1 btn-glow-soft inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <Download className="w-3.5 h-3.5" />
                Image
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadImageAsPdf(preview.data);
                  notify('info', 'Opening print preview', 'Select "Save as PDF".');
                }}
                className="flex-1 btn-glow inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
              <a
                href={preview.data.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-glow-soft inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--color-primary)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
