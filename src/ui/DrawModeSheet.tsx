import { useT } from '@/i18n/useT';
import { Sheet } from './Sheet';
import './AutoCompleteSheet.css';

// Asks before a draw-mode change replaces a game in progress. A game's draw
// count never changes in place (its move log is replayed from seed + draw
// count), so the only way to switch is a new deal.
export function DrawModeSheet({
  drawCount,
  onConfirm,
  onCancel,
}: {
  // The draw count asked for; null keeps the sheet closed.
  drawCount: 1 | 3 | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  return (
    <Sheet open={drawCount !== null} onClose={onCancel} title={t('drawMode.title')}>
      <div className="autocomplete">
        <h2 className="sheet-headline">{t('drawMode.heading', { n: drawCount ?? 1 })}</h2>
        <p className="sheet-sub">{t('drawMode.subtitle')}</p>
        <div className="autocomplete__actions">
          <button type="button" className="btn btn--primary" onClick={onConfirm}>
            {t('drawMode.confirm')}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            {t('drawMode.cancel')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
