import { withBase } from '@/lib/assets';
import { photoLabel } from '@/lib/panelText';
import { selectCurrentStop } from '@/lib/store';
import { tripStore, useTripStore } from '@/lib/tripStore';

/**
 * El `ref` de la miniatura activa: la trae a la vista cuando la tira se
 * desplaza, al cambiar de foto o al montarse. Fuera del componente para que sea
 * estable y solo se llame cuando cambia la activa. Espera al siguiente frame
 * porque la galería monta sus miniaturas con el diálogo aún cerrado, sin caja
 * que desplazar: lo abre justo después, en un efecto.
 */
export function revealThumb(element: HTMLButtonElement | null): void {
  if (element === null) return;
  requestAnimationFrame(() => element.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
}

/**
 * Una miniatura por foto, bajo la foto de la tarjeta de escritorio. Elegir una
 * es `setPhoto`: no toca la URL. Con una sola foto no hay tira.
 */
export function PhotoStrip() {
  const stop = useTripStore(selectCurrentStop);
  const photoIndex = useTripStore((state) => state.photoIndex);
  if (stop.photos.length < 2) return null;

  return (
    <div className="thin-scroll flex shrink-0 gap-2 overflow-x-auto px-5 pt-2.5 pb-1">
      {stop.photos.map((photo, index) => {
        const isActive = index === photoIndex;
        return (
          <button
            // Por posición y no por foto: al cambiar de parada los botones se
            // reutilizan y el que tenía el foco lo conserva.
            key={index}
            type="button"
            aria-label={photoLabel(index, photo)}
            aria-current={isActive ? 'true' : undefined}
            ref={isActive ? revealThumb : undefined}
            onClick={() => tripStore.getState().setPhoto(index)}
            // La activa lleva el anillo del diseño; el foco, además, otro por
            // dentro, para que no se confundan. Sin hueco para un anillo más
            // ancho: la tira no tiene más que 4 px de aire debajo. En el diseño
            // la opacidad de las inactivas es del botón entero, así que su filo
            // va tan apagado como la foto (0,12 × 0,6).
            className={`relative h-11 w-[52px] shrink-0 cursor-pointer overflow-hidden rounded-[2px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-title focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:rounded-[2px] focus-visible:after:shadow-[inset_0_0_0_2px_var(--color-title)] ${
              isActive ? 'outline-2 outline-title' : 'outline-1 outline-white/[0.072]'
            }`}
          >
            {/* La opacidad, en la foto: en el botón apagaría también el foco. */}
            <img
              src={withBase(photo.src)}
              alt=""
              loading="lazy"
              decoding="async"
              className={`block size-full object-cover ${isActive ? '' : 'opacity-60'}`}
              style={{ objectPosition: photo.focus }}
            />
          </button>
        );
      })}
    </div>
  );
}
