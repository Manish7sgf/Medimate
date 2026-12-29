import { useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  LogOut,
  PanelLeftClose,
  Search,
  ShieldCheck,
  SquarePen,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { MedimateLogo } from './MedimateLogo';
import type { ConversationSummary, User } from '../types/api';

interface SidebarProps {
  open: boolean;
  desktopCollapsed: boolean;
  width: number;
  onResize: (width: number) => void;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  user: User;
  activeView: 'chat' | 'records';
  onSelectView: (view: 'chat' | 'records') => void;
  conversations: ConversationSummary[];
  activeConversationId: number | null;
  onSelectConversation: (id: number) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: number) => void;
  onOpenProfile: () => void;
  onOpenDisclaimer: () => void;
  onLogout: () => void;
}

export function Sidebar({
  open,
  desktopCollapsed,
  width,
  onResize,
  onCloseMobile,
  onToggleCollapse,
  user,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onOpenProfile,
  onOpenDisclaimer,
  onLogout,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [resizing, setResizing] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  const draggingRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    setResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const clamped = Math.min(440, Math.max(220, ev.clientX));
      onResize(clamped);
    };

    const onUp = () => {
      draggingRef.current = false;
      setResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const initials = (user.username || 'U').slice(0, 2).toUpperCase();

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:relative inset-y-0 left-0 z-40 shrink-0 flex flex-col border-r overflow-hidden ${
          resizing ? '' : 'transition-all duration-200'
        } ${open ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'} ${
          desktopCollapsed ? 'lg:border-r-0' : ''
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
          width: isDesktop ? (desktopCollapsed ? 0 : `${width}px`) : undefined,
        }}
      >
        <div className={`h-full flex flex-col ${isDesktop ? 'w-full min-w-[220px]' : 'w-72'}`}>
          {/* Brand header + collapse button */}
          <div
            className="flex items-center justify-between px-4 h-16 border-b shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5">
              <MedimateLogo size={36} className="shrink-0 drop-shadow-[0_0_10px_rgba(2,132,199,0.35)]" />
              <div>
                <div className="text-sm font-bold leading-tight tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  Medimate
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Health Assistant
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex p-2 rounded-lg cursor-pointer transition-colors hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              className="p-2 rounded-lg lg:hidden cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary actions */}
          <div className="p-3 space-y-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onSelectView('chat');
                onNewConversation();
                onCloseMobile();
              }}
              className="btn-glow w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
            >
              <SquarePen className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              New Consultation
            </button>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSelectView('records');
                  onCloseMobile();
                }}
                className="btn-glow-soft flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: activeView === 'records' ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: activeView === 'records' ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: activeView === 'records' ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                Records
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenProfile();
                  onCloseMobile();
                }}
                className="btn-glow-soft flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'transparent',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <UserCog className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                Profile
              </button>
            </div>
          </div>

          {/* Search box */}
          <div className="px-3 pb-2 shrink-0">
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-page)', borderColor: 'var(--border-subtle)' }}
            >
              <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          {/* History list */}
          <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1">
            <div
              className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest"
              style={{ color: 'var(--text-muted)' }}
            >
              Recent Consultations
            </div>
            {filtered.length === 0 ? (
              <p className="px-2 py-4 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                {search ? 'No matching consultations.' : 'Your consultations will appear here.'}
              </p>
            ) : (
              filtered.map((conv) => {
                const active = activeView === 'chat' && activeConversationId === conv.id;
                return (
                  <div
                    key={conv.id}
                    className="group flex items-center gap-1 rounded-xl border px-2.5 py-2 transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                      borderColor: active ? 'var(--border-strong)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectView('chat');
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div
                        className="text-xs font-medium truncate"
                        style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                      >
                        {conv.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <span>{conv.message_count} msgs</span>
                        {conv.severity && (
                          <span
                            className="capitalize font-medium"
                            style={{
                              color:
                                conv.severity === 'emergency' || conv.severity === 'severe'
                                  ? 'var(--color-danger)'
                                  : conv.severity === 'moderate'
                                    ? 'var(--color-warning)'
                                    : 'var(--color-accent)',
                            }}
                          >
                            · {conv.severity}
                          </span>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      className="p-2 rounded-lg opacity-70 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:bg-red-500/10 cursor-pointer transition-opacity shrink-0"
                      style={{ color: 'var(--color-danger)' }}
                      aria-label={`Delete ${conv.title}`}
                      title="Delete chat"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer: clean user account bar (Online mark removed) */}
          <div className="p-3 border-t shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                  style={{ backgroundColor: 'var(--color-primary-solid)' }}
                >
                  {initials}
                </div>
                <div className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {user.username}
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenDisclaimer}
                  className="p-2 rounded-lg cursor-pointer transition-colors hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Safety and privacy disclaimer"
                  title="Safety & Privacy"
                >
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.85} />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="p-2 rounded-lg cursor-pointer transition-colors hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={`Sign out ${user.username}`}
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.85} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop drag-to-resize handle */}
        {!desktopCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            title="Drag to resize · Double-click to reset"
            onMouseDown={startResize}
            onDoubleClick={() => onResize(288)}
            className={`hidden lg:block absolute top-0 right-0 h-full w-1.5 cursor-col-resize z-50 transition-colors ${
              resizing ? 'bg-sky-500/70' : 'hover:bg-sky-500/45'
            }`}
          />
        )}
      </aside>
    </>
  );
}
