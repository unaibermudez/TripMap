import { useMemo } from 'react';
import { ChapterTrack } from '@/components/ChapterTrack';
import { CollapsedChapter } from '@/components/CollapsedChapter';
import { selectCurrentChapter } from '@/lib/store';
import { chapterSegments } from '@/lib/timeline';
import { useTripStore } from '@/lib/tripStore';

/**
 * Un solo capítulo abierto, el de la parada activa, con sus paradas; los demás
 * quedan colapsados a ambos lados. El capítulo abierto se deriva de la parada
 * activa (§3), así que cambiar de capítulo no es estado propio de la timeline.
 */
export function Timeline() {
  const trip = useTripStore((state) => state.trip);
  const currentChapter = useTripStore(selectCurrentChapter);

  const segments = useMemo(() => chapterSegments(trip), [trip]);
  const activeIndex = segments.findIndex((segment) => segment.chapter.id === currentChapter.id);

  return (
    <section
      aria-label="Línea de tiempo del viaje"
      className="flex h-11 shrink-0 overflow-hidden rounded-[3px] border border-hairline bg-[rgba(12,18,21,0.92)] md:h-[84px]"
    >
      {segments.map((segment, index) =>
        index === activeIndex ? (
          <ChapterTrack key={segment.chapter.id} segment={segment} />
        ) : (
          <CollapsedChapter
            key={segment.chapter.id}
            segment={segment}
            side={index < activeIndex ? 'past' : 'future'}
            adjacent={Math.abs(index - activeIndex) === 1}
          />
        ),
      )}
    </section>
  );
}
