import { useEffect, useState } from 'react';
import { useT } from '@/i18n/useT';
import { fetchLeaderboard, type WorldBoard } from '@/leaderboard/api';
import { useSettingsStore } from '@/store/settingsStore';
import { ScoreTable } from './ScoreTable';
import { DrawModeSwitch, type DrawMode } from './Segmented';

type LoadState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; board: WorldBoard };

// Where the player stands with the shared leaderboard, in one line, with the
// way to the setting that changes it. The name is what marks "their" rows
// below, so it is spelled out here.
function Participation({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { t } = useT();
  const choice = useSettingsStore((s) => s.settings.leaderboard);
  const playerName = useSettingsStore((s) => s.settings.playerName);

  if (choice === 'on' && playerName !== '') {
    return (
      <p className="m-note">
        <span>
          {t('records.statusOn')} <b className="m-note__name">{playerName}</b>
        </span>
        <button type="button" className="m-note__action" onClick={onOpenSettings}>
          {t('records.statusChange')}
        </button>
      </p>
    );
  }
  if (choice === 'off') {
    return (
      <p className="m-note">
        <span>{t('records.statusOff')}</span>
        <button type="button" className="m-note__action" onClick={onOpenSettings}>
          {t('records.statusJoin')}
        </button>
      </p>
    );
  }
  return (
    <p className="m-note">
      <span>{t('records.statusAsk')}</span>
    </p>
  );
}

// The menu's "Leaderboard" tab: the shared (cross-player) top scores for one
// draw mode, fetched from the leaderboard worker each time the tab is shown,
// the mode changes, or the player asks again after a failure.
export function WorldLeaderboard({
  mode,
  onModeChange,
  onOpenSettings,
}: {
  mode: DrawMode;
  onModeChange: (mode: DrawMode) => void;
  onOpenSettings: () => void;
}) {
  const { t, formatNumber } = useT();
  const playerName = useSettingsStore((s) => s.settings.playerName);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const drawCount = Number(mode) as 1 | 3;

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: 'loading' });
    void fetchLeaderboard(drawCount, controller.signal).then((board) => {
      // An aborted request resolves to null too; don't let it overwrite the
      // state of the request that replaced it (mode switch, StrictMode remount).
      if (controller.signal.aborted) return;
      setState(board === null ? { kind: 'error' } : { kind: 'ready', board });
    });
    return () => controller.abort();
  }, [drawCount, attempt]);

  const body = () => {
    if (state.kind === 'loading') {
      return (
        <p className="m-empty" role="status">
          {t('records.worldLoading')}
        </p>
      );
    }
    if (state.kind === 'error') {
      return (
        <div className="m-empty" role="alert">
          <p>{t('records.worldError')}</p>
          <button type="button" className="btn btn--ghost" onClick={() => setAttempt((n) => n + 1)}>
            {t('records.worldRetry')}
          </button>
        </div>
      );
    }
    const { entries, total } = state.board;
    if (entries.length === 0) return <p className="m-empty">{t('records.worldEmpty')}</p>;
    const heading = t('records.worldTop', { n: entries.length });
    return (
      <>
        <h3 className="m-subhead m-subhead--split">
          {heading}
          <span className="m-subhead__note">
            {t('records.worldTotal', { n: formatNumber(total) })}
          </span>
        </h3>
        <ScoreTable
          players
          caption={heading}
          rows={entries.map((e) => ({
            ...e,
            me: playerName !== '' && e.name === playerName,
          }))}
        />
      </>
    );
  };

  return (
    <section className="m-block">
      <Participation onOpenSettings={onOpenSettings} />
      <div className="m-block__head">
        <DrawModeSwitch value={mode} onChange={onModeChange} />
      </div>
      {body()}
    </section>
  );
}
