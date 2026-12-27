import { describe, expect, it } from 'vitest';
import { PasoAntesDeUnaAplicacion, PasoSinRetiro } from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento, TipoDeMovimiento } from './movimiento-de-lote.js';
import { exigirCabezasTratadas, exigirSinPasosSinRetiro } from './pasos-y-retiros.js';

const movimiento = (tipo: TipoDeMovimiento, datos: { fecha: string; cabezas: number; parId?: string }) =>
  ({ tipo, parId: null, categoria: 'oveja', ...datos }) as PropiedadesDeMovimiento;

const libro = [movimiento('alta_inicial', { fecha: '2026-01-01', cabezas: 100 })];
const periodo = { desde: '2026-04-01', hasta: '2026-04-30', codigo: 'G1' };

describe('las cabezas tratadas siguen en el lote el día de la aplicación', () => {
  const tratadas = [{ fecha: '2026-04-10', cabezas: 60 }];

  it('rechaza el paso anterior que deja menos cabezas que las tratadas', () => {
    const atrasado = () => exigirCabezasTratadas(libro, tratadas, { fecha: '2026-04-09', cabezas: 41 });

    expect(atrasado).toThrow(PasoAntesDeUnaAplicacion);
  });

  it('acepta el que deja las tratadas y el del mismo día, que viaja con el retiro', () => {
    expect(() => exigirCabezasTratadas(libro, tratadas, { fecha: '2026-04-09', cabezas: 40 })).not.toThrow();
    expect(() => exigirCabezasTratadas(libro, tratadas, { fecha: '2026-04-10', cabezas: 100 })).not.toThrow();
  });
});

describe('no quedan cabezas pasadas sin el retiro', () => {
  const salida = (fecha: string) => [...libro, movimiento('paso_salida', { fecha, cabezas: 5, parId: 'par' })];

  it('rechaza si del lote salieron cabezas a otro mientras dura el retiro', () => {
    expect(() => exigirSinPasosSinRetiro(salida('2026-04-01'), periodo)).toThrow(PasoSinRetiro);
  });

  it('no cuenta los pasos de antes o de después, ni el cambio de categoría dentro del lote', () => {
    const interno = [
      ...salida('2026-04-05'),
      movimiento('paso_entrada', { fecha: '2026-04-05', cabezas: 5, parId: 'par' }),
    ];

    for (const anotado of [salida('2026-03-31'), salida('2026-05-01'), interno])
      expect(() => exigirSinPasosSinRetiro(anotado, periodo)).not.toThrow();
  });
});
