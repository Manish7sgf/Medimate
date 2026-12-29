import { useEffect, useState } from 'react';
import { Loader2, Save, UserCog, X } from 'lucide-react';
import { api } from '../services/api';
import type { PatientProfile } from '../types/api';
import { useToast } from './Toast';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<Omit<PatientProfile, 'updated_at'>>({
    age: null,
    biological_sex: '',
    allergies: '',
    chronic_conditions: '',
    medications: '',
    preferred_language: 'English',
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setStatus(null);
    setError(null);
    api
      .getProfile()
      .then((data) =>
        setForm({
          age: data.age ?? null,
          biological_sex: data.biological_sex || '',
          allergies: data.allergies || '',
          chronic_conditions: data.chronic_conditions || '',
          medications: data.medications || '',
          preferred_language: data.preferred_language || 'English',
        })
      )
      .catch(() => setError('Could not load saved medical profile.'))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    setError(null);
    try {
      await api.updateProfile(form);
      notify('success', 'Medical profile saved', 'Medimate will use this context in future chats.');
      setStatus('Profile saved.');
      setTimeout(onClose, 500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save profile.';
      notify('error', 'Save failed', msg);
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl brand-glow flex items-center justify-center text-white">
              <UserCog className="w-4 h-4" strokeWidth={1.9} />
            </div>
            <div>
              <h2 id="profile-modal-title" className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Medical Profile
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Used automatically for safer, personalized guidance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close medical profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--color-primary)' }} />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Age
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={form.age ?? ''}
                  onChange={(e) => setForm({ ...form, age: e.target.value ? Number(e.target.value) : null })}
                  placeholder="e.g. 28"
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Biological Sex
                </label>
                <select
                  value={form.biological_sex || ''}
                  onChange={(e) => setForm({ ...form, biological_sex: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <option value="">Prefer not to say</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Language
                </label>
                <select
                  value={form.preferred_language}
                  onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <option value="English">English</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Known Allergies
              </label>
              <input
                type="text"
                value={form.allergies || ''}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="e.g. Penicillin, Aspirin, Peanuts"
                className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Chronic Conditions
              </label>
              <input
                type="text"
                value={form.chronic_conditions || ''}
                onChange={(e) => setForm({ ...form, chronic_conditions: e.target.value })}
                placeholder="e.g. Asthma, Type 2 Diabetes, Hypertension"
                className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Current Medications
              </label>
              <input
                type="text"
                value={form.medications || ''}
                onChange={(e) => setForm({ ...form, medications: e.target.value })}
                placeholder="e.g. Metformin 500mg, Albuterol inhaler"
                className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-xl text-xs border" style={{ backgroundColor: 'var(--color-danger-soft)', borderColor: 'var(--color-danger)', color: 'var(--color-danger)' }}>
                {error}
              </div>
            )}
            {status && (
              <div className="p-2.5 rounded-xl text-xs border" style={{ backgroundColor: 'var(--color-accent-soft)', borderColor: 'var(--color-accent)', color: 'var(--color-accent)' }}>
                {status}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-glow px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Profile
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
