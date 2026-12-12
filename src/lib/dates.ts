import type { Stop } from '@/lib/schema';

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

interface DateParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Las fechas del viaje son días de calendario, no instantes: se parten a mano
 * en vez de pasarlas por `Date`, que las interpretaría en UTC y las mostraría
 * corridas un día en cualquier huso al oeste de Greenwich.
 */
function parseIsoDate(iso: string): DateParts {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    throw new Error(`"${iso}" no es una fecha ISO de la forma YYYY-MM-DD.`);
  }
  return {
    year: Number(iso.slice(0, 4)),
    month: Number(iso.slice(5, 7)),
    day: Number(iso.slice(8, 10)),
  };
}

function monthName(month: number): string {
  const name = MONTHS[month - 1];
  if (name === undefined) throw new Error(`El mes ${month} no existe.`);
  return name;
}

function dayAndMonth({ day, month }: DateParts): string {
  return `${day} ${monthName(month)}`;
}

function fullDate(parts: DateParts): string {
  return `${dayAndMonth(parts)} ${parts.year}`;
}

/** "10 ene": para etiquetas donde el año ya lo dice el contexto. */
export function formatShortDay(iso: string): string {
  return dayAndMonth(parseIsoDate(iso));
}

/**
 * Rango de fechas sin repetir lo que ya se ha dicho: "10–14 ene 2023",
 * "27 ene – 2 feb 2023", "10 ene 2023 – 5 abr 2024". Sin `end`, o con el mismo
 * día en los dos extremos, es una fecha suelta.
 */
export function formatDateRange(start: string, end?: string): string {
  const from = parseIsoDate(start);
  if (end === undefined || end === start) return fullDate(from);

  const to = parseIsoDate(end);
  if (from.year !== to.year) return `${fullDate(from)} – ${fullDate(to)}`;
  if (from.month !== to.month) return `${dayAndMonth(from)} – ${fullDate(to)}`;
  return `${from.day}–${to.day} ${monthName(to.month)} ${to.year}`;
}

/**
 * Como `formatDateRange`, pero sin año cuando los dos extremos caen en el
 * mismo: "29 abr – 1 may", "10–14 ene", "1 may".
 */
export function formatShortRange(start: string, end?: string): string {
  const from = parseIsoDate(start);
  if (end === undefined || end === start) return dayAndMonth(from);

  const to = parseIsoDate(end);
  if (from.year !== to.year) return `${fullDate(from)} – ${fullDate(to)}`;
  if (from.month !== to.month) return `${dayAndMonth(from)} – ${dayAndMonth(to)}`;
  return `${from.day}–${to.day} ${monthName(to.month)}`;
}

/**
 * Del primer día al último del viaje. Se buscan los extremos en vez de mirar
 * la primera y la última parada porque el orden del fichero no es el de las
 * fechas. Las ISO YYYY-MM-DD se comparan bien como texto.
 */
export function tripDateRange(
  trip: { stops: readonly Pick<Stop, 'dateStart' | 'dateEnd'>[] },
  format: (start: string, end: string) => string = formatDateRange,
): string {
  let first: string | undefined;
  let last: string | undefined;
  for (const stop of trip.stops) {
    const stopEnd = stop.dateEnd ?? stop.dateStart;
    if (first === undefined || stop.dateStart < first) first = stop.dateStart;
    if (last === undefined || stopEnd > last) last = stopEnd;
  }
  if (first === undefined || last === undefined) throw new Error('El viaje no tiene paradas.');
  return format(first, last);
}

const DAY_MS = 86_400_000;

/**
 * Cuántos días dura el viaje, contando el primero y el último. Las fechas son
 * días de calendario (ISO sin hora), así que se restan en UTC.
 */
export function tripDayCount(trip: {
  stops: readonly Pick<Stop, 'dateStart' | 'dateEnd'>[];
}): number {
  const days = tripDateRange(trip, (start, end) =>
    String((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS + 1),
  );
  return Number(days);
}
