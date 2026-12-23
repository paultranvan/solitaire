import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

// A build without the shared leaderboard (the default). The leaderboard tab
// and its settings are covered in WorldRank.test.tsx, which turns it on.
vi.mock('@/leaderboard/config', () => ({ LEADERBOARD_URL: null }));

import { defaultSettings, useSettingsStore } from '@/store/settingsStore';
import { defaultStats, useStatsStore, type GameRecord } from '@/store/statsStore';
import { MenuSheet } from '../MenuSheet';
import packageJson from '../../../package.json';

const won: GameRecord = {
  outcome: 'won',
  score: 5000,
  durationSec: 200,
  moves: 150,
  dateMs: new Date(2026, 4, 9).getTime(),
  drawCount: 3,
  seed: 'deal',
  redealCount: 0,
  hintsUsed: 0,
  undosUsed: 0,
};

const renderMenu = (props: Partial<Parameters<typeof MenuSheet>[0]> = {}) => {
  const handlers = {
    onClose: vi.fn(),
    onNewGame: vi.fn(),
    onRestart: vi.fn(),
    onDrawCountChange: vi.fn(),
  };
  render(<MenuSheet open canRestart {...handlers} {...props} />);
  return handlers;
};

const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const settings = () => useSettingsStore.getState().settings;

beforeEach(() => {
  useSettingsStore.setState({ settings: { ...defaultSettings(), language: 'en' } });
  useStatsStore.setState({ stats: defaultStats() });
});

afterEach(cleanup);

describe('MenuSheet', () => {
  it('opens on the statistics, with one tab per section and no leaderboard', () => {
    renderMenu();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Statistics',
      'Settings',
    ]);
    expect(screen.getByRole('tab', { name: 'Statistics' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'All games' })).toBeInTheDocument();

    openTab('Settings');
    expect(screen.queryByRole('heading', { name: 'All games' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('tabpanel'))
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['Game', 'Display', 'Sound and vibration', 'Your data']);
    expect(screen.queryByRole('switch', { name: 'Publish my wins' })).not.toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys', () => {
    renderMenu();
    const tablist = screen.getByRole('tablist');
    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveFocus();
    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Statistics' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('shows the statistics of the draw mode being played first', () => {
    useSettingsStore.getState().update({ drawCount: 3 });
    const stats = defaultStats();
    stats.games = [won];
    useStatsStore.setState({ stats });
    renderMenu();
    expect(screen.getByRole('button', { name: 'Draw 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(screen.getByRole('table')).getByText('5,000')).toBeInTheDocument();
  });

  it('runs a game action and closes', () => {
    const first = renderMenu();
    fireEvent.click(screen.getByRole('button', { name: /New Game/ }));
    expect(first.onNewGame).toHaveBeenCalledTimes(1);
    expect(first.onClose).toHaveBeenCalledTimes(1);
    cleanup();

    const second = renderMenu();
    fireEvent.click(screen.getByRole('button', { name: /Restart/ }));
    expect(second.onRestart).toHaveBeenCalledTimes(1);
    expect(second.onClose).toHaveBeenCalledTimes(1);
    cleanup();

    renderMenu({ canRestart: false });
    expect(screen.getByRole('button', { name: /Restart/ })).toBeDisabled();
  });

  it('changes settings from their rows', () => {
    const handlers = renderMenu();
    openTab('Settings');

    // The draw mode is handed to the board, which decides whether to deal at
    // once or ask first; the menu doesn't save it itself.
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Cards per draw' })).getByRole('button', {
        name: '3',
      }),
    );
    expect(handlers.onDrawCountChange).toHaveBeenCalledWith(3);
    expect(settings().drawCount).toBe(1);

    fireEvent.click(screen.getByRole('switch', { name: 'Solvable deals only' }));
    expect(settings().requireWinnable).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: 'Crimson' }));
    expect(settings().cardBack).toBe('crimson');
    expect(screen.getByRole('radio', { name: 'Crimson' })).toBeChecked();

    // The layout row spells out what the chosen hand means.
    expect(screen.getByText('Stock on the right, foundations on the left')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Left-handed' }));
    expect(settings().handedness).toBe('left');
    expect(screen.getByText('Stock on the left, foundations on the right')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: 'Sound effects' }));
    expect(settings().sound).toBe(false);

    // Switching language relabels the menu in place.
    fireEvent.click(screen.getByRole('button', { name: 'Français' }));
    expect(screen.getByRole('tab', { name: 'Réglages' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the version from package.json at the bottom of the settings', () => {
    renderMenu();
    openTab('Settings');
    expect(screen.getByText(`Version ${packageJson.version}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Français' }));
    expect(screen.getByText(`Version ${packageJson.version}`)).toBeInTheDocument();
  });

  it('erases the statistics only after a confirmation', () => {
    const stats = defaultStats();
    stats.games = [won];
    useStatsStore.setState({ stats });
    renderMenu();
    openTab('Settings');

    fireEvent.click(screen.getByRole('button', { name: 'Erase…' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Erase all your statistics?');
    // No shared leaderboard in this build, so nothing to say about it.
    expect(screen.queryByText(/stay on the leaderboard/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useStatsStore.getState().stats.games).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Erase…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, erase' }));
    expect(useStatsStore.getState().stats.games).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Erase…' })).toBeInTheDocument();
  });
});
