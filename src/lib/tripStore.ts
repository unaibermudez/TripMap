import { useStore } from 'zustand';
import { trip } from '@/data';
import { HINTS_STORAGE_KEY, parseSeenHints, serializeSeenHints } from '@/lib/hints';
import { createTripStore, type TripState } from '@/lib/store';

/** `localStorage` puede no existir (build) o estar bloqueado: entonces no se recuerda nada. */
function readStorage(): string | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(HINTS_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** La única instancia del estado central (§3). La isla `<App>` la consume. */
// Con portada: sin `?stop=` la app se abre presentando el viaje.
export const tripStore = createTripStore(trip, {
  intro: true,
  seenHints: parseSeenHints(readStorage()),
});

// Las pistas vistas se guardan en cuanto cambian, igual que la URL sigue al
// store (urlSync.ts): el store no sabe nada del navegador.
if (typeof window !== 'undefined') {
  tripStore.subscribe((state, previous) => {
    if (state.seenHints === previous.seenHints) return;
    try {
      window.localStorage.setItem(HINTS_STORAGE_KEY, serializeSeenHints(state.seenHints));
    } catch {
      // Sin almacenamiento la pista volverá a salir; no pasa nada más.
    }
  });
}

export function useTripStore<T>(selector: (state: TripState) => T): T {
  return useStore(tripStore, selector);
}
