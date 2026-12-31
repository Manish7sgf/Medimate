import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';

interface ThemeSwitchProps {
  mode: ThemeMode;
  onChange: (mode: ThemeMode) => void;
}

const OPTIONS: { id: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Light theme', Icon: Sun },
  { id: 'system', label: 'System theme', Icon: Monitor },
  { id: 'dark', label: 'Dark theme', Icon: Moon },
];

export function ThemeSwitch({ mode, onChange }: ThemeSwitchProps) {
  const activeIndex = OPTIONS.findIndex((o) => o.id === mode);

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="relative inline-flex items-center p-[3px] rounded-full border shrink-0"
      style={{
        backgroundColor: 'var(--bg-page)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Sliding glowing circular indicator */}
      <span
        aria-hidden="true"
        className="absolute top-[3px] left-[3px] w-7 h-7 rounded-full border transition-transform duration-200 ease-out pointer-events-none"
        style={{
          transform: `translateX(${activeIndex * 28}px)`,
          backgroundColor: 'var(--color-accent-soft)',
          borderColor: 'var(--color-accent)',
          boxShadow: '0 0 12px -1px var(--color-accent-glow)',
        }}
      />

      {OPTIONS.map(({ id, label, Icon }) => {
        const active = id === mode;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className="relative z-10 w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors duration-200"
            style={{
              color: active ? 'var(--color-accent)' : 'var(--text-muted)',
            }}
          >
            <Icon className="w-3.5 h-3.5" strokeWidth={active ? 2.15 : 1.85} />
          </button>
        );
      })}
    </div>
  );
}
