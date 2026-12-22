import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSettingsStore } from '@/store/settingsStore';
import { useT } from '@/i18n/useT';
import { LEADERBOARD_URL } from '@/leaderboard/config';
import { Sheet } from './Sheet';
import { SettingsPanel } from './SettingsPanel';
import { StatsPanel } from './StatsPanel';
import { WorldLeaderboard } from './WorldLeaderboard';
import type { DrawMode } from './Segmented';
import './MenuSheet.css';

type Tab = 'stats' | 'world' | 'settings';

// Line icons on a 24-unit grid, drawn with currentColor like the top bar's.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="m-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const TAB_ICONS: Record<Tab, ReactNode> = {
  stats: (
    <Icon>
      <path d="M5 20v-7" />
      <path d="M12 20V4" />
      <path d="M19 20v-10" />
    </Icon>
  ),
  world: (
    <Icon>
      <path d="M8 4h8v5a4 4 0 0 1-8 0Z" />
      <path d="M8 6H5c0 3 1.2 4.5 3.3 4.8" />
      <path d="M16 6h3c0 3-1.2 4.5-3.3 4.8" />
      <path d="M12 13v4" />
      <path d="M8.5 20h7" />
    </Icon>
  ),
  settings: (
    <Icon>
      <path d="M4 7h9" />
      <path d="M17 7h3" />
      <circle cx="15" cy="7" r="2" />
      <path d="M4 17h3" />
      <path d="M11 17h9" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  ),
};

function GameActions({
  onNewGame,
  onRestart,
  canRestart,
}: {
  onNewGame: () => void;
  onRestart: () => void;
  canRestart: boolean;
}) {
  const { t } = useT();
  return (
    <div className="m-actions">
      <button type="button" className="m-action m-action--primary" onClick={onNewGame}>
        <Icon>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </Icon>
        <span className="m-action__text">
          <span className="m-action__label">{t('menu.newGame')}</span>
          <span className="m-action__hint">{t('menu.newGameHint')}</span>
        </span>
      </button>
      <button type="button" className="m-action" onClick={onRestart} disabled={!canRestart}>
        <Icon>
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
        </Icon>
        <span className="m-action__text">
          <span className="m-action__label">{t('menu.restart')}</span>
          <span className="m-action__hint">{t('menu.restartHint')}</span>
        </span>
      </button>
    </div>
  );
}

// The menu: the two game actions, then one tab each for the player's
// statistics, the shared leaderboard (when the build has one) and the
// settings. Only the tab bar stays in view while a tab scrolls.
export function MenuSheet({
  open,
  onClose,
  onNewGame,
  onRestart,
  canRestart,
  onDrawCountChange,
}: {
  open: boolean;
  onClose: () => void;
  onNewGame: () => void;
  onRestart: () => void;
  canRestart: boolean;
  // A draw-mode pick from the settings tab. Board decides whether it deals at
  // once or asks first; the setting itself is saved there.
  onDrawCountChange: (drawCount: 1 | 3) => void;
}) {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('stats');
  // The draw mode on show, shared by the statistics and the leaderboard so a
  // player comparing the two stays on the same mode. Starts on the one played.
  const [mode, setMode] = useState<DrawMode>(() =>
    useSettingsStore.getState().settings.drawCount === 3 ? '3' : '1',
  );
  const headRef = useRef<HTMLDivElement | null>(null);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'stats', label: t('stats.title') },
    ...(LEADERBOARD_URL !== null ? [{ id: 'world' as const, label: t('menu.tabWorld') }] : []),
    { id: 'settings', label: t('settings.title') },
  ];

  // A newly chosen tab starts at its top — but only as far up as the point
  // where the tab bar reaches the top of the sheet, so the bar doesn't jump
  // away from under the finger that just pressed it.
  useLayoutEffect(() => {
    const head = headRef.current;
    const scroller = head?.closest('.sheet__body');
    if (!head || !scroller) return;
    const barReachesTopAt = head.offsetHeight + parseFloat(getComputedStyle(scroller).paddingTop);
    scroller.scrollTop = Math.min(scroller.scrollTop, barReachesTopAt);
  }, [tab]);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((x) => x.id === tab);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    setTab(next.id);
    e.currentTarget.querySelector<HTMLElement>(`#menu-tab-${next.id}`)?.focus();
  };

  // Close the sheet after a game-changing action so the player sees the new
  // board immediately.
  const fire = (handler: () => void) => () => {
    handler();
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('menu.title')} tall>
      <div className="m-menu">
        <div className="m-head" ref={headRef}>
          <GameActions
            onNewGame={fire(onNewGame)}
            onRestart={fire(onRestart)}
            canRestart={canRestart}
          />
        </div>

        <div className="m-tabs" role="tablist" aria-label={t('menu.title')} onKeyDown={onTabKey}>
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`menu-tab-${id}`}
              aria-selected={tab === id}
              aria-controls="menu-panel"
              tabIndex={tab === id ? 0 : -1}
              className={`m-tab${tab === id ? ' is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {TAB_ICONS[id]}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div
          key={tab}
          className="m-panel"
          role="tabpanel"
          id="menu-panel"
          aria-labelledby={`menu-tab-${tab}`}
        >
          {tab === 'stats' && <StatsPanel mode={mode} onModeChange={setMode} />}
          {tab === 'world' && (
            <WorldLeaderboard
              mode={mode}
              onModeChange={setMode}
              onOpenSettings={() => setTab('settings')}
            />
          )}
          {tab === 'settings' && <SettingsPanel onDrawCountChange={onDrawCountChange} />}
        </div>
      </div>
    </Sheet>
  );
}
