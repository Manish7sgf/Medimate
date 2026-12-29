import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Download, FileText, GitMerge, ImageDown, Maximize2, MoreVertical, X } from 'lucide-react';
import type { FlowMapData } from '../types/api';
import { downloadFlowMapPdf, downloadFlowMapPng, downloadFlowMapSvg } from '../utils/exportMedia';
import { useToast } from './Toast';

interface FlowMapProps {
  flowMap: FlowMapData;
}

function FlowExportMenu({ flowMap }: { flowMap: FlowMapData }) {
  const [open, setOpen] = useState(false);
  const { notify } = useToast();
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
        style={{ color: 'var(--text-secondary)' }}
        aria-label="Download options"
        aria-expanded={open}
        title="Download options"
      >
        <MoreVertical className="w-4 h-4" strokeWidth={1.9} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-44 rounded-xl border p-1 z-30"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              downloadFlowMapSvg(flowMap);
              notify('success', 'SVG downloaded', `${flowMap.title}.svg`);
              setOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium hover:bg-slate-500/10 cursor-pointer transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            <Download className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
            Download as SVG
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              downloadFlowMapPng(flowMap);
              notify('success', 'PNG downloaded', `${flowMap.title}.png`);
              setOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium hover:bg-slate-500/10 cursor-pointer transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            <ImageDown className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
            Download as PNG
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              downloadFlowMapPdf(flowMap);
              notify('info', 'Opening print preview', 'Choose "Save as PDF" to download.');
              setOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium hover:bg-slate-500/10 cursor-pointer transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            <FileText className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
            Save as PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function FlowMap({ flowMap }: FlowMapProps) {
  const [previewOpen, setPreviewOpen] = useState(false);

  if (!flowMap.steps || flowMap.steps.length === 0) return null;

  const renderSteps = () => (
    <div className="space-y-1.5">
      {flowMap.steps.map((step, idx) => {
        const isLast = idx === flowMap.steps.length - 1;
        return (
          <div key={idx}>
            <div
              className="flex items-start gap-3 p-3 rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-subtle)',
              }}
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
              <div className="min-w-0 flex-1 space-y-0.5">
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
              <div className="flex justify-center py-0.5" aria-hidden="true">
                <ArrowDown className="w-3.5 h-3.5 opacity-60" style={{ color: 'var(--color-primary)' }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div
        className="mt-3.5 rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold min-w-0" style={{ color: 'var(--text-primary)' }}>
            <GitMerge className="w-4 h-4 shrink-0" style={{ color: 'var(--color-primary)' }} strokeWidth={2} />
            <span className="truncate">{flowMap.title}</span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Preview flow map"
              title="Preview"
            >
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.9} />
            </button>
            <FlowExportMenu flowMap={flowMap} />
          </div>
        </div>

        {renderSteps()}
      </div>

      {/* Fullscreen Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2 text-sm font-bold min-w-0" style={{ color: 'var(--text-primary)' }}>
                <GitMerge className="w-4 h-4 shrink-0" style={{ color: 'var(--color-primary)' }} />
                <span className="truncate">{flowMap.title}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <FlowExportMenu flowMap={flowMap} />
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Close preview"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {renderSteps()}
          </div>
        </div>
      )}
    </>
  );
}
