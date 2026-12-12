import { StopMeta } from '@/components/StopMeta';
import { withBase } from '@/lib/assets';
import { selectCurrentStop } from '@/lib/store';
import { useTripStore } from '@/lib/tripStore';

/**
 * La cabecera de la hoja de móvil recogida: la línea de arriba, el título y una
 * miniatura de la parada, que avisa de que hay fotos y relato debajo.
 */
export function SheetPeek() {
  const stop = useTripStore(selectCurrentStop);
  const photo = stop.photos[0];

  return (
    <div className="flex items-start gap-3 pr-4">
      <div className="min-w-0 flex-1">
        <StopMeta compact />
      </div>
      {photo !== undefined && (
        <img
          key={photo.src}
          src={withBase(photo.src)}
          alt=""
          width={photo.width}
          height={photo.height}
          className="mt-3.5 size-14 shrink-0 rounded-[3px] object-cover"
        />
      )}
    </div>
  );
}
