import { useT } from '@/i18n/useT';
import { formatDMY, formatMMSS } from './format';
import './ScoreTable.css';

export type ScoreRow = {
  rank: number;
  score: number;
  durationSec: number;
  moves: number;
  dateMs: number;
  // World rows only: who played it, and whether that is this player.
  name?: string;
  me?: boolean;
};

// A ranked list of games with one labelled column per figure. `players` adds
// the name column the world leaderboard needs.
export function ScoreTable({
  caption,
  rows,
  players = false,
}: {
  // Names the table for assistive tech; the visible heading sits above it.
  caption: string;
  rows: ScoreRow[];
  players?: boolean;
}) {
  const { t, formatNumber } = useT();
  return (
    <table className={`score-table${players ? ' score-table--players' : ''}`}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="score-table__rank" aria-label={t('records.colRank')}>
            #
          </th>
          {players && (
            <th scope="col" className="score-table__name">
              {t('records.colPlayer')}
            </th>
          )}
          <th scope="col">{t('win.score')}</th>
          <th scope="col">{t('win.time')}</th>
          <th scope="col">{t('win.moves')}</th>
          <th scope="col" className="score-table__date">
            {t('records.colDate')}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={`${r.dateMs}-${i}`} className={r.me ? 'is-me' : undefined}>
            <td className="score-table__rank">
              {r.rank <= 3 ? (
                <span className={`rank-badge rank-badge--${r.rank}`}>{r.rank}</span>
              ) : (
                r.rank
              )}
            </td>
            {players && (
              <td className="score-table__name">
                <span className="score-table__player">{r.name}</span>
                {r.me && <span className="score-table__you">{t('records.you')}</span>}
              </td>
            )}
            <td className="score-table__score">{formatNumber(r.score)}</td>
            <td>{formatMMSS(r.durationSec)}</td>
            <td>{formatNumber(r.moves)}</td>
            <td className="score-table__date">{formatDMY(r.dateMs)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
