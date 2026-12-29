import { describe, expect, it } from 'vitest';
import { finDelMes, gruposPorMes, nuncaAntesDelLote, sumaDe } from './costos.js';

const diferencia = (fecha: string, montoCentavos: number) => ({ fecha, montoCentavos });

describe('poner al día un lote', () => {
  it('suma con signo lo pendiente', () => {
    expect(sumaDe([diferencia('2026-03-01', 3_750), diferencia('2026-03-02', -500)])).toBe(3_250);
    expect(sumaDe([])).toBe(0);
  });

  it('nunca se fecha antes de que el producto entrara', () => {
    expect(nuncaAntesDelLote('2026-03-10', '2026-03-02')).toBe('2026-03-10');
    expect(nuncaAntesDelLote('2026-03-10', '2026-04-02')).toBe('2026-04-02');
  });

  it('hace un ajuste por mes, con su último día: lo de diciembre no se va con lo de enero', () => {
    const grupos = gruposPorMes([
      ...[diferencia('2027-01-10', 800), diferencia('2026-12-28', 3_000), diferencia('2026-12-29', 1_000)],
    ]);

    expect(grupos.map(({ fecha, montoCentavos }) => [fecha, montoCentavos])).toEqual([
      ['2026-12-29', 4_000],
      ['2027-01-10', 800],
    ]);
  });

  it('lo que sube en diciembre y baja en enero son dos ajustes; lo que se anula en el mismo mes, ninguno', () => {
    const cruzado = [diferencia('2026-12-28', 4_000), diferencia('2027-01-10', -4_000)];

    expect(gruposPorMes(cruzado).map(({ montoCentavos }) => montoCentavos)).toEqual([4_000, -4_000]);
    expect(gruposPorMes([diferencia('2026-12-01', 5), diferencia('2026-12-02', -5)])).toEqual([]);
  });

  it('halla el último día del mes, también en febrero bisiesto', () => {
    expect([finDelMes('2026-12-01'), finDelMes('2028-02-01')]).toEqual(['2026-12-31', '2028-02-29']);
  });
});
