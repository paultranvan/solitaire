import { useId, useRef, useState, type ReactNode } from 'react';
import { useStatsStore } from '@/store/statsStore';
import { useSettingsStore, CARD_BACKS, type CardBack } from '@/store/settingsStore';
import { useT } from '@/i18n/useT';
import type { StringKey } from '@/i18n/strings';
import { LEADERBOARD_URL } from '@/leaderboard/config';
import { NAME_MAX_LENGTH, normalizeName } from '@/leaderboard/name';
import {
  MAX_IMPORT_BYTES,
  parseImport,
  serializeExport,
  type ParseResult,
} from '@/persistence/statsTransfer';
import { Segmented } from './Segmented';
import './SettingsPanel.css';

const CARD_BACK_NAMES: Record<CardBack, StringKey> = {
  navy: 'settings.cardBackNavy',
  crimson: 'settings.cardBackCrimson',
  emerald: 'settings.cardBackEmerald',
};

// One titled card of related settings.
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="s-group">
      <h3 className="m-eyebrow">{title}</h3>
      <div className="s-card">{children}</div>
    </section>
  );
}

// A setting: what it is, optionally what it does, and its control. `stack`
// puts the control under the text, for the ones too wide to sit beside it;
// `wide` does so only on a phone, for the ones that fit beside it elsewhere.
function Row({
  label,
  hint,
  stack = false,
  wide = false,
  children,
}: {
  label: string;
  hint?: string;
  stack?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`s-row${stack ? ' s-row--stack' : ''}${wide ? ' s-row--wide' : ''}`}>
      <div className="s-row__text">
        <span className="s-row__label">{label}</span>
        {hint !== undefined && <span className="s-row__hint">{hint}</span>}
      </div>
      <div className="s-row__control">{children}</div>
    </div>
  );
}

// An on/off setting. The whole row is the label, so a tap anywhere on it
// flips the switch.
function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="s-row s-row--toggle">
      <span className="s-row__text">
        <span className="s-row__label" id={`${id}-label`}>
          {label}
        </span>
        {hint !== undefined && (
          <span className="s-row__hint" id={`${id}-hint`}>
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="toggle__input"
        checked={value}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint !== undefined ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={`toggle__switch${value ? ' is-on' : ''}`} aria-hidden="true">
        <span className="toggle__thumb" />
      </span>
    </label>
  );
}

// Display name used on the shared leaderboard. The draft is committed on blur
// or Enter if it is acceptable; otherwise the field snaps back to the saved
// name rather than storing something the server would refuse.
function PlayerNameRow({ saved, onSave }: { saved: string; onSave: (name: string) => void }) {
  const { t } = useT();
  const id = useId();
  const [draft, setDraft] = useState(saved);
  const normalized = normalizeName(draft);
  const invalid = draft !== '' && normalized === null;

  const commit = () => {
    if (normalized === null) setDraft(saved);
    else {
      setDraft(normalized);
      if (normalized !== saved) onSave(normalized);
    }
  };

  return (
    <div className="s-row s-row--stack">
      <label className="s-row__label" htmlFor={id}>
        {t('settings.playerName')}
      </label>
      <input
        id={id}
        className="text-input"
        type="text"
        value={draft}
        maxLength={NAME_MAX_LENGTH * 2}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      {invalid ? (
        <span className="s-row__hint s-row__hint--err" id={`${id}-hint`} role="alert">
          {t('world.nameInvalid')}
        </span>
      ) : (
        <span className="s-row__hint" id={`${id}-hint`}>
          {t('settings.playerNameHint')}
        </span>
      )}
    </div>
  );
}

type ImportFeedback =
  | { kind: 'success'; added: number; skipped: number }
  | { kind: 'noNew' }
  | { kind: 'error'; reason: Exclude<ParseResult, { ok: true }>['reason'] };

// Export the game log to a file, or merge one back in.
function BackupRow() {
  const stats = useStatsStore((s) => s.stats);
  const mergeImported = useStatsStore((s) => s.mergeImported);
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<ImportFeedback | null>(null);
  const timerRef = useRef<number | null>(null);

  const showFeedback = (f: ImportFeedback) => {
    setFeedback(f);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleExport = () => {
    const json = serializeExport(stats);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const today = new Date().toISOString().slice(0, 10);
    a.download = `solitaire-stats-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Reject before reading: file.text() would pull the whole thing into memory.
    if (file.size > MAX_IMPORT_BYTES) {
      showFeedback({ kind: 'error', reason: 'too-large' });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      showFeedback({ kind: 'error', reason: 'not-json' });
      return;
    }
    const result = parseImport(text);
    if (!result.ok) {
      showFeedback({ kind: 'error', reason: result.reason });
      return;
    }
    const { added, skipped } = mergeImported(result.games);
    showFeedback(added === 0 ? { kind: 'noNew' } : { kind: 'success', added, skipped });
  };

  const renderFeedback = () => {
    if (!feedback) return null;
    if (feedback.kind === 'error') {
      const key =
        feedback.reason === 'wrong-kind'
          ? 'stats.importErrorKind'
          : feedback.reason === 'unsupported-version'
            ? 'stats.importErrorVersion'
            : 'stats.importErrorRead';
      return (
        <p className="s-feedback s-feedback--err" role="alert">
          {t(key)}
        </p>
      );
    }
    const text =
      feedback.kind === 'noNew'
        ? t('stats.importNoNew')
        : t('stats.importResultAdded', { added: feedback.added }) +
          (feedback.skipped > 0
            ? t('stats.importResultSkipped', { skipped: feedback.skipped })
            : '');
    return (
      <p className="s-feedback" role="status">
        {text}
      </p>
    );
  };

  return (
    <Row label={t('stats.backupTitle')} hint={t('stats.backupHint')} stack>
      <div className="s-buttons">
        <button type="button" className="btn btn--ghost" onClick={handleExport}>
          {t('stats.exportButton')}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => inputRef.current?.click()}>
          {t('stats.importButton')}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFile}
        />
      </div>
      {renderFeedback()}
    </Row>
  );
}

// Erasing the statistics asks once more, in place, and says what it leaves
// untouched.
function ResetRow() {
  const reset = useStatsStore((s) => s.reset);
  const { t } = useT();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Row label={t('stats.resetTitle')} hint={t('stats.resetHint')}>
        <button type="button" className="btn btn--ghost" onClick={() => setConfirming(true)}>
          {t('stats.resetButton')}
        </button>
      </Row>
    );
  }
  return (
    <div className="s-row s-row--stack s-row--confirm">
      <span className="s-row__label" role="alert">
        {t('stats.resetPrompt')}
      </span>
      {LEADERBOARD_URL !== null && <span className="s-row__hint">{t('stats.resetWorldNote')}</span>}
      <div className="s-buttons">
        <button
          type="button"
          className="btn btn--danger"
          onClick={() => {
            reset();
            setConfirming(false);
          }}
        >
          {t('stats.resetYes')}
        </button>
        <button type="button" className="btn" onClick={() => setConfirming(false)}>
          {t('stats.resetNo')}
        </button>
      </div>
    </div>
  );
}

// The menu's "Settings" tab: every preference, grouped by what it affects,
// then what the player can do with their stored data. The draw mode is the
// one setting that touches the game on the board, so it goes through Board
// (onDrawCountChange) rather than straight to the store.
export function SettingsPanel({
  onDrawCountChange,
}: {
  onDrawCountChange: (drawCount: 1 | 3) => void;
}) {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const { t } = useT();

  const takePartHint =
    settings.leaderboard === 'off'
      ? t('settings.takePartOff')
      : settings.leaderboard === 'on' && settings.playerName !== ''
        ? t('settings.takePartOn')
        : t('settings.takePartAsk');

  return (
    <>
      <Group title={t('settings.groupGame')}>
        <Row label={t('settings.drawCount')} hint={t('settings.drawCountHint')}>
          <Segmented
            label={t('settings.drawCount')}
            value={settings.drawCount}
            onChange={onDrawCountChange}
            options={[
              { value: 1, label: '1' },
              { value: 3, label: '3' },
            ]}
          />
        </Row>
        <ToggleRow
          label={t('settings.requireWinnable')}
          hint={t('settings.requireWinnableHint')}
          value={settings.requireWinnable}
          onChange={(requireWinnable) => update({ requireWinnable })}
        />
      </Group>

      <Group title={t('settings.groupDisplay')}>
        <Row label={t('settings.cardBack')} wide>
          <div className="swatches" role="radiogroup" aria-label={t('settings.cardBack')}>
            {CARD_BACKS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-label={t(CARD_BACK_NAMES[id])}
                aria-checked={settings.cardBack === id}
                className={`swatch card--back--${id}${settings.cardBack === id ? ' is-active' : ''}`}
                onClick={() => update({ cardBack: id })}
              />
            ))}
          </div>
        </Row>
        <Row
          wide
          label={t('settings.layout')}
          hint={t(
            settings.handedness === 'right'
              ? 'settings.rightHandedTitle'
              : 'settings.leftHandedTitle',
          )}
        >
          <Segmented
            label={t('settings.layout')}
            value={settings.handedness}
            onChange={(handedness) => update({ handedness })}
            options={[
              { value: 'right', label: t('settings.rightHanded') },
              { value: 'left', label: t('settings.leftHanded') },
            ]}
          />
        </Row>
        <ToggleRow
          label={t('settings.animations')}
          value={settings.animations}
          onChange={(animations) => update({ animations })}
        />
        <Row label={t('settings.language')} wide>
          <Segmented
            label={t('settings.language')}
            value={settings.language}
            onChange={(language) => update({ language })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'fr', label: 'Français' },
            ]}
          />
        </Row>
      </Group>

      <Group title={t('settings.groupSound')}>
        <ToggleRow
          label={t('settings.sound')}
          value={settings.sound}
          onChange={(sound) => update({ sound })}
        />
        <ToggleRow
          label={t('settings.haptics')}
          value={settings.haptics}
          onChange={(haptics) => update({ haptics })}
        />
      </Group>

      {LEADERBOARD_URL !== null && (
        <Group title={t('settings.leaderboard')}>
          <ToggleRow
            label={t('settings.takePart')}
            hint={takePartHint}
            value={settings.leaderboard !== 'off'}
            // Turning it on without a name goes back to 'ask', so the publish
            // prompt (with its notice) is what collects the name.
            onChange={(v) =>
              update({ leaderboard: !v ? 'off' : settings.playerName !== '' ? 'on' : 'ask' })
            }
          />
          {settings.leaderboard !== 'off' && (
            <PlayerNameRow
              // Remount when the saved name changes elsewhere (publish prompt)
              // so the field never shows a stale draft.
              key={settings.playerName}
              saved={settings.playerName}
              onSave={(playerName) => update({ playerName })}
            />
          )}
        </Group>
      )}

      <Group title={t('settings.groupData')}>
        <BackupRow />
        <ResetRow />
      </Group>

      <p className="s-version">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </>
  );
}
