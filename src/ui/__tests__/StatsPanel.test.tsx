import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StatsPanel } from '../StatsPanel';
import type { DrawMode } from '../Segmented';
import { defaultSettings, useSettingsStore } from '@/store/settingsStore';
import { defaultStats, useStatsStore, type GameRecord } from '@/store/statsStore';

const won = (score: number, drawCount: 1 | 3 = 1): GameRecord => ({
  outcome: 'won',
  score,
  durationSec: 200,
  moves: 150,
  dateMs: new Date(2026, 4, 9).getTime(),
  drawCount,
  seed: '',
  redealCount: 0,
  hintsUsed: 0,
  undosUsed: 0,
});

// The menu owns the selected draw mode; this stands in for it.
function Panel() {
  const [mode, setMode] = useState<DrawMode>('1');
  return <StatsPanel mode={mode} onModeChange={setMode} />;
}

beforeEach(() => {
  useSettingsStore.setState({ settings: { ...defaultSettings(), language: 'en' } });
});

afterEach(cleanup);

const seed = (drawCount: 1 | 3, scores: number[]) => {
  const stats = defaultStats();
  stats.games = scores.map((s) => won(s, drawCount));
  useStatsStore.setState({ stats });
};

// The tile (or line entry) carrying a label, to read the figure beside it.
const figure = (label: string, scope: HTMLElement) =>
  within(scope).getByText(label).parentElement as HTMLElement;

describe('StatsPanel', () => {
  it('shows the empty state when a mode has no wins', () => {
    seed(1, []);
    render(<Panel />);
    expect(screen.getByText(/no wins yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('lists at most 10 wins, best first, under labelled columns', () => {
    seed(
      1,
      Array.from({ length: 12 }, (_, i) => (i + 1) * 100),
    );
    render(<Panel />);
    const table = screen.getByRole('table', { name: 'My 10 best scores' });
    const [head, ...rows] = within(table).getAllByRole('row');
    expect(
      within(head)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['#', 'Score', 'Time', 'Moves', 'Date']);
    expect(rows).toHaveLength(10);
    expect(
      within(rows[0])
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['1', '1,200', '03:20', '150', '09/05/2026']);
    expect(within(rows[9]).getByText('300')).toBeInTheDocument();
    expect(within(table).queryByText('200')).not.toBeInTheDocument();
  });

  it('adds both draw modes up in the "All games" figures', () => {
    const stats = defaultStats();
    stats.byMode['1'].played = 8;
    stats.byMode['1'].won = 6;
    stats.byMode['3'].played = 2;
    stats.byMode['3'].won = 1;
    stats.currentStreak = 2;
    stats.longestStreak = 4;
    stats.totalSecondsPlayed = 5400;
    useStatsStore.setState({ stats });
    render(<Panel />);
    const all = screen.getByRole('heading', { name: 'All games' }).parentElement as HTMLElement;
    expect(figure('Played', all)).toHaveTextContent('10');
    expect(figure('Wins', all)).toHaveTextContent('7');
    expect(figure('Win rate', all)).toHaveTextContent('70%');
    expect(figure('Current streak', all)).toHaveTextContent('2');
    expect(figure('Best streak', all)).toHaveTextContent('4');
    expect(figure('Time played', all)).toHaveTextContent('1h 30m');
  });

  it('shows the selected mode: its counts, win rate and records', () => {
    const stats = defaultStats();
    stats.byMode['1'] = {
      played: 8,
      won: 6,
      bestScore: 8420,
      bestTimeSec: 192,
      fewestMovesWin: 142,
    };
    stats.byMode['3'].played = 2;
    useStatsStore.setState({ stats });
    render(<Panel />);
    const byMode = screen.getByRole('heading', { name: 'By draw mode' }).parentElement
      ?.parentElement as HTMLElement;
    expect(figure('Played', byMode)).toHaveTextContent('8');
    expect(figure('Won', byMode)).toHaveTextContent('6');
    expect(figure('Win rate', byMode)).toHaveTextContent('75%');
    expect(figure('Best score', byMode)).toHaveTextContent('8,420');
    expect(figure('Best time', byMode)).toHaveTextContent('03:12');
    expect(figure('Fewest moves', byMode)).toHaveTextContent('142');
  });

  it('switches mode when Draw 3 is pressed', () => {
    const stats = defaultStats();
    stats.games = [won(500, 1), won(999, 3)];
    useStatsStore.setState({ stats });
    render(<Panel />);
    expect(screen.queryByText('999')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3' }));
    expect(screen.getByText('999')).toBeInTheDocument();
    expect(screen.queryByText('500')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draw 3' })).toHaveAttribute('aria-pressed', 'true');
  });
});
