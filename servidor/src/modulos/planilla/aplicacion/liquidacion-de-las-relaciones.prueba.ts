import { describe, expect, it } from 'vitest';
import { esperanALaAnterior, novedadesPorRelacion } from './liquidacion-de-las-relaciones.js';
import type { NovedadDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const relacion = (relacionId: string, fechaDeFin: string, antiguedadDesde: string): RelacionPorLiquidar =>
  ({ trabajadorId: 'ana', relacionId, fechaDeFin, antiguedadDesde }) as RelacionPorLiquidar;

const enero = relacion('enero', '2026-01-31', '2026-01-01');
const febrero = relacion('febrero', '2026-02-28', '2026-02-01');

const novedad = (id: string, fecha: string) => ({ id, fecha }) as NovedadDeFiniquito;

describe('relaciones de la misma persona en un finiquito', () => {
  it('cada novedad de monto va a un solo recibo: el de la primera relación que la cubre', () => {
    const novedades = [novedad('n1', '2026-01-15'), novedad('n2', '2026-02-15')];

    const repartidas = novedadesPorRelacion([enero, febrero], new Map([['ana', novedades]]));

    expect(repartidas.get('enero')?.map(({ id }) => id)).toEqual(['n1']);
    expect(repartidas.get('febrero')?.map(({ id }) => id)).toEqual(['n2']);
  });

  it('la que conserva la antigüedad de otra del mismo finiquito espera, con la fecha de la que va primero', () => {
    const conservada = relacion('febrero', '2026-02-28', '2026-01-01');

    expect(esperanALaAnterior([enero, conservada])).toEqual([
      {
        trabajadorId: 'ana',
        relacionId: 'febrero',
        codigo: 'finiquito_relacion_anterior_primero',
        fecha: '2026-01-31',
      },
    ]);
    expect(esperanALaAnterior([enero, febrero])).toEqual([]);
  });
});
