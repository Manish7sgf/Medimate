import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
} from 'lucide-react';
import type { AssessmentData } from '../types/api';

interface DiagnosisCardProps {
  assessment: AssessmentData;
}

const SEVERITY_CONFIG = {
  mild: { label: 'Mild · Monitor at Home', color: 'var(--color-accent)', bg: 'var(--color-accent-soft)', Icon: CheckCircle2 },
  moderate: { label: 'Moderate · See Doctor Soon', color: 'var(--color-warning)', bg: 'var(--color-warning-soft)', Icon: Activity },
  severe: { label: 'Severe · Urgent Care', color: 'var(--color-danger)', bg: 'var(--color-danger-soft)', Icon: AlertTriangle },
  emergency: { label: 'Emergency · Act Now', color: 'var(--color-danger)', bg: 'var(--color-danger-soft)', Icon: ShieldAlert },
  unknown: { label: 'Evaluation Recommended', color: 'var(--color-primary)', bg: 'var(--color-primary-soft)', Icon: Info },
} as const;

export function DiagnosisCard({ assessment }: DiagnosisCardProps) {
  const sev = SEVERITY_CONFIG[assessment.severity] ?? SEVERITY_CONFIG.unknown;
  const SevIcon = sev.Icon;
  const pct = Math.round((assessment.confidence || 0) * 100);

  return (
    <div
      className="mt-3 rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: assessment.severity === 'emergency' ? 'var(--color-danger)' : 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Preliminary Clinical Assessment
          </div>
          <h3 className="text-base sm:text-lg font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
            {assessment.disease}
          </h3>
        </div>
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0"
          style={{ backgroundColor: sev.bg, color: sev.color }}
        >
          <SevIcon className="w-3.5 h-3.5" aria-hidden="true" />
          {sev.label}
        </span>
      </div>

      {/* Confidence Meter */}
      {assessment.confidence > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Model Confidence</span>
            <span className="font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {pct}% ({assessment.confidence_label.replace('_', ' ')})
            </span>
          </div>
          <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${pct}%`,
                backgroundColor: assessment.severity === 'emergency' ? 'var(--color-danger)' : 'var(--color-primary)',
              }}
            />
          </div>
        </div>
      )}

      {assessment.summary && (
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {assessment.summary}
        </p>
      )}

      {assessment.timeline && (
        <div
          className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
        >
          <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <span><strong style={{ color: 'var(--text-primary)' }}>Expected timeline:</strong> {assessment.timeline}</span>
        </div>
      )}

      {/* Grid sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        {assessment.care_steps.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
              Recommended Next Steps
            </div>
            <ul className="space-y-1 text-xs leading-relaxed list-disc pl-4" style={{ color: 'var(--text-secondary)' }}>
              {assessment.care_steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        )}

        {assessment.warning_signs.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--color-danger)' }}>
              When to Seek Urgent Care
            </div>
            <ul className="space-y-1 text-xs leading-relaxed list-disc pl-4" style={{ color: 'var(--text-secondary)' }}>
              {assessment.warning_signs.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Differential diagnoses */}
      {assessment.differential_diagnoses.length > 0 && (
        <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Other Possibilities to Consider
          </div>
          <div className="flex flex-wrap gap-2">
            {assessment.differential_diagnoses.map((d, i) => (
              <div
                key={i}
                className="px-2.5 py-1.5 rounded-lg border text-xs"
                style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{d.condition}</span>
                {typeof d.probability === 'number' && (
                  <span className="ml-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>{d.probability}%</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
