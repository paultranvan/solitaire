import { useT } from '@/i18n/useT';

// A draw mode as the stats store keys it.
export type DrawMode = '1' | '3';

type Option<T> = { value: T; label: string; title?: string };

// A small either/or switch: a row of buttons, one of them pressed.
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  // Names the group for assistive tech; not displayed.
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`seg__btn${o.value === value ? ' is-active' : ''}`}
          aria-pressed={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// The Draw 1 / Draw 3 switch above anything that is ranked per draw mode.
export function DrawModeSwitch({
  value,
  onChange,
}: {
  value: DrawMode;
  onChange: (mode: DrawMode) => void;
}) {
  const { t } = useT();
  return (
    <Segmented
      label={t('stats.drawMode')}
      value={value}
      onChange={onChange}
      options={[
        { value: '1', label: t('stats.draw', { n: 1 }) },
        { value: '3', label: t('stats.draw', { n: 3 }) },
      ]}
    />
  );
}
