import { ShieldCheck, X } from 'lucide-react';

interface DisclaimerModalProps {
  open: boolean;
  onClose: () => void;
}

export function DisclaimerModal({ open, onClose }: DisclaimerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclaimer-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-lg"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--color-primary)' }} />
            <h2 id="disclaimer-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Medical Disclaimer &amp; Privacy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <p>
            <strong style={{ color: 'var(--text-primary)' }}>Not a Medical Diagnosis:</strong> Medimate provides
            informational symptom guidance and educational resources. It does not replace
            evaluation, diagnosis, or treatment by a licensed healthcare professional.
          </p>
          <p>
            <strong style={{ color: 'var(--text-primary)' }}>Emergencies:</strong> If you experience chest pain,
            difficulty breathing, severe bleeding, sudden weakness, or other urgent symptoms, call emergency services
            (<strong>911 / 112 / 999 / 108</strong>) or go to the nearest ER immediately.
          </p>
          <p>
            <strong style={{ color: 'var(--text-primary)' }}>Data Handling:</strong> Your consultations and uploaded
            report excerpts are stored in your local/configured Medimate database so you can review past assessments.
            Avoid uploading unnecessary sensitive identifiers.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--color-primary-solid)' }}
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
}
