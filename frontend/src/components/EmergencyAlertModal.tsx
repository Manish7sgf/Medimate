import { AlertTriangle, PhoneCall, ShieldAlert, X } from 'lucide-react';
import type { AssessmentData } from '../types/api';

interface EmergencyAlertModalProps {
  open: boolean;
  level: 'emergency' | 'severe';
  title: string;
  summary: string;
  warningSigns?: string[];
  assessment?: AssessmentData | null;
  onClose: () => void;
}

const EMERGENCY_NUMBERS = [
  { label: 'India / EU', number: '112' },
  { label: 'Ambulance (IN)', number: '108' },
  { label: 'US / Canada', number: '911' },
  { label: 'UK', number: '999' },
];

export function EmergencyAlertModal({
  open,
  level,
  title,
  summary,
  warningSigns = [],
  assessment,
  onClose,
}: EmergencyAlertModalProps) {
  if (!open) return null;

  const isCritical = level === 'emergency';
  const accent = isCritical ? '#dc2626' : '#ea580c';
  const softBg = isCritical ? 'rgba(220, 38, 38, 0.12)' : 'rgba(234, 88, 12, 0.12)';
  const Icon = isCritical ? ShieldAlert : AlertTriangle;
  const signs = (warningSigns.length > 0 ? warningSigns : assessment?.warning_signs || []).slice(0, 4);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div
        className="toast-enter relative w-full max-w-md rounded-2xl border-2 overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: accent,
          boxShadow: `0 0 40px -8px ${accent}99, 0 20px 50px rgba(0, 0, 0, 0.5)`,
        }}
      >
        {/* Top alert stripe */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3"
          style={{ backgroundColor: softBg }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 animate-pulse"
              style={{ backgroundColor: accent, boxShadow: `0 0 18px ${accent}88` }}
            >
              <Icon className="w-6 h-6" strokeWidth={2.1} aria-hidden="true" />
            </div>
            <div>
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: accent }}
              >
                {isCritical ? 'Critical Emergency Alert' : 'Urgent Care Recommended'}
              </div>
              <h2
                id="emergency-modal-title"
                className="text-base sm:text-lg font-bold leading-snug mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Dismiss emergency alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {summary}
          </p>

          {signs.length > 0 && (
            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: accent }}>
                Warning Signs to Watch
              </div>
              <ul className="space-y-1 text-xs leading-relaxed list-disc pl-4" style={{ color: 'var(--text-secondary)' }}>
                {signs.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {/* One-tap Emergency Numbers */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Emergency Numbers
            </div>
            <div className="grid grid-cols-2 gap-2">
              {EMERGENCY_NUMBERS.map((item) => (
                <a
                  key={item.number}
                  href={`tel:${item.number}`}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: softBg,
                    borderColor: `${accent}55`,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5" style={{ color: accent }} />
                    {item.label}
                  </span>
                  <span className="font-bold tabular-nums" style={{ color: accent }}>
                    {item.number}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: accent }}
          >
            I Understand — View Guidance
          </button>
        </div>
      </div>
    </div>
  );
}
