import { useMemo } from 'react';
import { useStatsStore } from '@/store/statsStore';
import { useT } from '@/i18n/useT';
import { modeWins, topScores } from '@/store/records';
import { formatWinPct } from './format';
import { ScoreTable } from './ScoreTable';
import { DrawModeSwitch, type DrawMode } from './Segmented';
import './StatsPanel.css';

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="tile">
      {/* A long figure (a duration) is set smaller so it stays on the tile. */}
      <span className={`tile__value${value.length > 8 ? ' tile__value--long' : ''}`}>{value}</span>
      <span className="tile__label">{label}</span>
    </div>
  );
}

// The menu's "Statistics" tab: the player's own figures, in two scopes that
// each say what they cover — every game played, then one draw mode at a time
// (scores from the two modes don't compare) with its ten best wins.
export function StatsPanel({
  mode,
  onModeChange,
}: {
  mode: DrawMode;
  onModeChange: (mode: DrawMode) => void;
}) {
  const stats = useStatsStore((s) => s.stats);
  const { t, formatNumber, formatBestTime, formatDuration } = useT();

  const played = stats.byMode['1'].played + stats.byMode['3'].played;
  const won = stats.byMode['1'].won + stats.byMode['3'].won;
  const inMode = stats.byMode[mode];
  const rows = useMemo(
    () =>
      topScores(modeWins(stats.games, Number(mode) as 1 | 3), 10).map((g, i) => ({
        rank: i + 1,
        score: g.score,
        durationSec: g.durationSec,
        moves: g.moves,
        dateMs: g.dateMs,
      })),
    [stats.games, mode],
  );
  const numOrDash = (n: number | null) => (n === null ? '—' : formatNumber(n));

  return (
    <>
      <section className="m-block">
        <h3 className="m-eyebrow">{t('stats.allGames')}</h3>
        <div className="tiles">
          <Tile value={formatNumber(played)} label={t('stats.played')} />
          <Tile value={formatNumber(won)} label={t('stats.wins')} />
          <Tile value={formatWinPct(won, played)} label={t('stats.winRate')} />
          <Tile value={formatNumber(stats.currentStreak)} label={t('stats.streak')} />
          <Tile value={formatNumber(stats.longestStreak)} label={t('stats.best')} />
          <Tile value={formatDuration(stats.totalSecondsPlayed)} label={t('stats.totalTime')} />
        </div>
      </section>

      <section className="m-block">
        <div className="m-block__head">
          <h3 className="m-eyebrow">{t('stats.byMode')}</h3>
          <DrawModeSwitch value={mode} onChange={onModeChange} />
        </div>

        <dl className="mode-line">
          <div>
            <dt>{t('stats.played')}</dt>
            <dd>{formatNumber(inMode.played)}</dd>
          </div>
          <div>
            <dt>{t('stats.won')}</dt>
            <dd>{formatNumber(inMode.won)}</dd>
          </div>
          <div>
            <dt>{t('stats.winRate')}</dt>
            <dd>{formatWinPct(inMode.won, inMode.played)}</dd>
          </div>
        </dl>

        <div className="tiles tiles--records">
          <Tile value={numOrDash(inMode.bestScore)} label={t('stats.bestScore')} />
          <Tile value={formatBestTime(inMode.bestTimeSec)} label={t('stats.bestTime')} />
          <Tile value={numOrDash(inMode.fewestMovesWin)} label={t('stats.minMoves')} />
        </div>

        <h4 className="m-subhead">{t('records.topScores')}</h4>
        {rows.length === 0 ? (
          <p className="m-empty">{t('records.empty')}</p>
        ) : (
          <ScoreTable caption={t('records.topScores')} rows={rows} />
        )}
      </section>
    </>
  );
}
