import { Markdown } from '@/components/Markdown';
import { PhotoGallery } from '@/components/PhotoGallery';
import { formatDateRange } from '@/lib/dates';
import { selectCurrentChapter, selectCurrentStop } from '@/lib/store';
import { arrivalLeg, travelModeLabel } from '@/lib/travel';
import { tripStore, useTripStore } from '@/lib/tripStore';

/** El `aria-controls` del asa que despliega la hoja en móvil. */
export const STOP_PANEL_CONTENT_ID = 'stop-panel-content';

const STEP_BUTTON =
  'flex min-w-0 flex-1 cursor-pointer flex-col px-5 py-2.5 disabled:cursor-default ' +
  'disabled:opacity-40';

/**
 * La parada activa: título, fechas, cuerpo y fotos. Tarjeta flotante a la
 * derecha en escritorio y contenido de la hoja inferior en móvil, con el mismo
 * marcado en los dos casos (§3.6). En móvil el cuerpo solo se ve con la hoja
 * desplegada; la despliega el asa de la hoja. Solo lee del store y dispara sus
 * acciones.
 */
export function StopPanel() {
  const trip = useTripStore((state) => state.trip);
  const currentStopIndex = useTripStore((state) => state.currentStopIndex);
  const stop = useTripStore(selectCurrentStop);
  const chapter = useTripStore(selectCurrentChapter);
  const isPanelOpen = useTripStore((state) => state.isPanelOpen);

  const arrival = arrivalLeg(trip, currentStopIndex);
  const prevStop = trip.stops[currentStopIndex - 1];
  const nextStop = trip.stops[currentStopIndex + 1];

  return (
    <aside
      aria-label="Detalle de la parada"
      className="flex min-h-0 flex-1 flex-col overflow-hidden md:absolute md:top-[var(--margin)] md:right-[var(--margin)] md:bottom-[var(--margin)] md:w-[var(--card-w)] md:rounded-[4px] md:border md:border-hairline md:bg-[rgba(16,23,27,0.96)]"
    >
      <header className="flex min-h-0 shrink items-start gap-3 overflow-hidden px-4 pt-3.5 pb-3 md:px-5 md:pt-4">
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-xs font-semibold tracking-wide uppercase"
            style={{ color: chapter.color }}
          >
            {chapter.title} · Parada {currentStopIndex + 1} de {trip.stops.length}
          </p>
          <h2 className="mt-1 text-xl leading-tight font-semibold text-title">
            {stop.title}
          </h2>
          <p className="mt-1.5 text-sm text-secondary">
            {stop.name} · {formatDateRange(stop.dateStart, stop.dateEnd)}
          </p>
        </div>
      </header>

      <div
        id={STOP_PANEL_CONTENT_ID}
        className={`min-h-0 flex-1 overflow-y-auto px-4 pb-5 group-data-[expanding]/sheet:block md:block md:px-5 ${isPanelOpen ? '' : 'hidden'}`}
      >
        {arrival !== null && (
          <p className="mb-3 text-sm text-muted">Llegada {travelModeLabel(arrival.mode)}</p>
        )}

        <Markdown body={stop.body} />
        <PhotoGallery photos={stop.photos} stopName={stop.name} />
      </div>

      {/* `mt-auto`: con la hoja recogida el cuerpo no ocupa sitio y la
          navegación se queda abajo del todo. */}
      <footer className="mt-auto flex shrink-0 divide-x divide-hairline border-t border-hairline">
        <button
          type="button"
          onClick={() => tripStore.getState().prev()}
          disabled={prevStop === undefined}
          className={`${STEP_BUTTON} items-start text-ui`}
        >
          <span className="text-xs font-medium text-muted">← Anterior</span>
          <span className="max-w-full truncate text-sm font-semibold">
            {prevStop?.name ?? 'Inicio del viaje'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => tripStore.getState().next()}
          disabled={nextStop === undefined}
          className={`${STEP_BUTTON} items-end text-title`}
        >
          <span className="text-xs font-medium" style={{ color: chapter.color }}>
            Siguiente →
          </span>
          <span className="max-w-full truncate text-sm font-semibold">
            {nextStop?.name ?? 'Fin del viaje'}
          </span>
        </button>
      </footer>
    </aside>
  );
}
