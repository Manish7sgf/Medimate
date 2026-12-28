import { useState } from 'react';
import { FileText, Search, Trash2 } from 'lucide-react';
import type { HealthRecord } from '../types/api';

interface RecordsViewProps {
  records: HealthRecord[];
  onDelete: (id: number) => void;
}

export function RecordsView({ records, onDelete }: RecordsViewProps) {
  const [query, setQuery] = useState('');

  const filtered = records.filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.diagnosis.toLowerCase().includes(q) ||
      r.severity.toLowerCase().includes(q) ||
      (r.raw_ehr_text || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              Health Records
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              History of preliminary triage assessments saved to your account.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search assessments..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm bg-transparent"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <FileText className="w-8 h-8 mx-auto" style={{ color: 'var(--text-muted)' }} />
            <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              No health records yet
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Complete a symptom consultation to automatically save assessments here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filtered.map((rec) => {
              const sevColor =
                rec.severity === 'emergency' || rec.severity === 'severe'
                  ? 'var(--color-danger)'
                  : rec.severity === 'moderate'
                    ? 'var(--color-warning)'
                    : 'var(--color-accent)';
              const sevBg =
                rec.severity === 'emergency' || rec.severity === 'severe'
                  ? 'var(--color-danger-soft)'
                  : rec.severity === 'moderate'
                    ? 'var(--color-warning-soft)'
                    : 'var(--color-accent-soft)';

              return (
                <div
                  key={rec.id}
                  className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {rec.diagnosis}
                      </h3>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        style={{ backgroundColor: sevBg, color: sevColor }}
                      >
                        {rec.severity}
                      </span>
                      {typeof rec.confidence === 'number' && rec.confidence > 0 && (
                        <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {Math.round(rec.confidence * 100)}% confidence
                        </span>
                      )}
                    </div>
                    {rec.raw_ehr_text && (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {rec.raw_ehr_text}
                      </p>
                    )}
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {new Date(rec.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(rec.id)}
                    className="self-end sm:self-start p-2 rounded-lg hover:bg-red-500/10 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={`Delete record ${rec.diagnosis}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
