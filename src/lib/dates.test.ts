import { describe, expect, it } from 'vitest';
import {
  formatDateRange,
  formatShortDay,
  formatShortRange,
  tripDateRange,
  tripDayCount,
} from '@/lib/dates';

describe('formatShortDay', () => {
  it('da el día y el mes, sin cero delante', () => {
    expect(formatShortDay('2023-01-05')).toBe('5 ene');
  });

  it('no corre la fecha por el huso horario', () => {
    // `new Date('2023-01-01')` es medianoche UTC, que en Madrid o en Nuakchot
    // se leería como el 31 de diciembre.
    expect(formatShortDay('2023-01-01')).toBe('1 ene');
    expect(formatShortDay('2023-12-31')).toBe('31 dic');
  });

  it('rechaza lo que no sea una fecha ISO', () => {
    expect(() => formatShortDay('2023-1-5')).toThrow(/YYYY-MM-DD/);
    expect(() => formatShortDay('')).toThrow(/YYYY-MM-DD/);
  });

  it('rechaza un mes que no existe', () => {
    expect(() => formatShortDay('2023-13-01')).toThrow(/13/);
  });
});

describe('formatDateRange', () => {
  it('sin fecha de fin da una fecha suelta', () => {
    expect(formatDateRange('2023-01-10')).toBe('10 ene 2023');
  });

  it('con el mismo día en los dos extremos no repite la fecha', () => {
    expect(formatDateRange('2023-01-10', '2023-01-10')).toBe('10 ene 2023');
  });

  it('dentro del mismo mes solo repite los días', () => {
    expect(formatDateRange('2023-01-10', '2023-01-14')).toBe('10–14 ene 2023');
  });

  it('dentro del mismo año no repite el año', () => {
    expect(formatDateRange('2023-01-27', '2023-02-02')).toBe('27 ene – 2 feb 2023');
  });

  it('entre años distintos escribe las dos fechas enteras', () => {
    expect(formatDateRange('2023-11-30', '2024-04-05')).toBe('30 nov 2023 – 5 abr 2024');
  });
});

describe('formatShortRange', () => {
  it('sin fin, o con el mismo día, es una fecha suelta sin año', () => {
    expect(formatShortRange('2026-05-01')).toBe('1 may');
    expect(formatShortRange('2026-05-01', '2026-05-01')).toBe('1 may');
  });

  it('dentro del mismo mes solo repite los días', () => {
    expect(formatShortRange('2023-01-10', '2023-01-14')).toBe('10–14 ene');
  });

  it('entre meses del mismo año da los dos días con su mes', () => {
    expect(formatShortRange('2026-04-29', '2026-05-01')).toBe('29 abr – 1 may');
  });

  it('entre años distintos sí escribe los años', () => {
    expect(formatShortRange('2023-12-30', '2024-01-02')).toBe('30 dic 2023 – 2 ene 2024');
  });
});

describe('tripDateRange', () => {
  it('va de la fecha más temprana a la más tardía aunque las paradas no estén en orden', () => {
    const stops = [
      { dateStart: '2026-04-30' },
      { dateStart: '2026-04-29', dateEnd: '2026-04-29' },
      { dateStart: '2026-05-01', dateEnd: '2026-05-03' },
      { dateStart: '2026-05-02' },
    ];
    expect(tripDateRange({ stops })).toBe('29 abr – 3 may 2026');
  });

  it('con una sola parada de un día es esa fecha', () => {
    expect(tripDateRange({ stops: [{ dateStart: '2026-05-01' }] })).toBe('1 may 2026');
  });

  it('admite el formato corto, sin año, para el título en móvil', () => {
    const stops = [{ dateStart: '2026-04-29' }, { dateStart: '2026-04-30', dateEnd: '2026-05-01' }];
    expect(tripDateRange({ stops }, formatShortRange)).toBe('29 abr – 1 may');
  });
});

describe('tripDayCount', () => {
  it('cuenta el primer y el último día, aunque el viaje cambie de mes', () => {
    const trip = {
      stops: [
        { dateStart: '2026-04-29' },
        { dateStart: '2026-05-02', dateEnd: '2026-05-03' },
        { dateStart: '2026-05-09' },
      ],
    };
    expect(tripDayCount(trip)).toBe(11);
  });

  it('un viaje de un solo día dura uno', () => {
    expect(tripDayCount({ stops: [{ dateStart: '2026-03-28' }] })).toBe(1);
  });

  it('no se descuadra con el cambio de hora de marzo', () => {
    expect(tripDayCount({ stops: [{ dateStart: '2026-03-28' }, { dateStart: '2026-03-30' }] })).toBe(3);
  });
});
