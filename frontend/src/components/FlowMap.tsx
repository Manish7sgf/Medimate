import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  GitMerge,
  ImageDown,
  MoreVertical,
  PanelRightOpen,
} from 'lucide-react';
import type { FlowMapData } from '../types/api';
import { downloadFlowMapPdf, downloadFlowMapPng, downloadFlowMapSvg } from '../utils/exportMedia';
import { useToast } from './Toast';

interface FlowMapProps {
  flowMap: FlowMapData;
  onOpenPreview?: (flowMap: FlowMapData) => void;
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
              notify('info', 'Opening print preview', 'Select "Save as PDF".');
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

export function FlowMap({ flowMap, onOpenPreview }: FlowMapProps) {
  // Compact / shrunk by default so flow charts don't bloat the chat stream
  const [collapsed, setCollapsed] = useState(true);

  if (!flowMap.steps || flowMap.steps.length === 0) return null;

  return (
    <div
      className="mt-3 rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Compact Header with Shrink/Expand, Side Preview & 3-Dot Download */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand flow map' : 'Shrink flow map'}
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}
          >
            <GitMerge className="w-3.5 h-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {flowMap.title}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {flowMap.steps.length} steps · {collapsed ? 'Click to expand' : 'Expanded'}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            aria-label={collapsed ? 'Expand flow map' : 'Shrink flow map'}
            title={collapsed ? 'Expand' : 'Shrink'}
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>

          {onOpenPreview && (
            <button
              type="button"
              onClick={() => onOpenPreview(flowMap)}
              className="p-1.5 rounded-lg hover:bg-slate-500/10 cursor-pointer transition-colors"
              style={{ color: 'var(--color-primary)' }}
              aria-label="Open in preview sidebar"
              title="Open in side preview"
            >
              <PanelRightOpen className="w-4 h-4" strokeWidth={1.9} />
            </button>
          )}

          <FlowExportMenu flowMap={flowMap} />
        </div>
      </div>

      {/* Expandable Inline Steps */}
      {!collapsed && (
        <div
          className="px-3.5 pb-3.5 pt-2 border-t space-y-1.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {flowMap.steps.map((step, idx) => {
            const isLast = idx === flowMap.steps.length - 1;
            return (
              <div key={idx}>
                <div
                  className="flex items-start gap-3 p-2.5 rounded-xl border"
                  style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 mt-0.5"
                    style={{
                      background: isLast
                        ? 'linear-gradient(135deg, #059669 0%, #0d9488 100%)'
                        : 'linear-gradient(135deg, #0284c7 0%, #0891b2 100%)',
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {step.title}
                      </span>
                      {step.badge && (
                        <span
                          className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                          style={{ backgroundColor: 'var(--color-primary-soft)', color: 'var(--color-primary)' }}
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
                    <ArrowDown className="w-3 h-3 opacity-60" style={{ color: 'var(--color-primary)' }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
