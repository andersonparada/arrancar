import { describe, expect, it } from 'vitest';
import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { diaDeLaFactura, type VentaDeUnDia } from './dia-de-la-factura.js';

const LUNES = '2026-03-30';
const venta = (totalCentavos: number, cambios: Partial<VentaDeUnDia> = {}): VentaDeUnDia => ({
  ...{ totalCentavos, localidadId: null, entra: true, marcada: true },
  ...cambios,
});
const hace = (dias: number): string => sumarDias(LUNES, -dias);

const proponer = (porDia: [number, VentaDeUnDia[]][], cambios: Record<string, unknown> = {}) =>
  diaDeLaFactura(new Map(porDia.map(([dias, ventas]) => [hace(dias), ventas])), {
    ...{ fecha: LUNES, totalCentavos: 2000, localidadId: null, dias: 3 },
    ...cambios,
  });

describe('el día que se propone', () => {
  it.each([
    { caso: 'la del lunes por ventas del sábado', dias: 2, total: 900, esperado: 2 },
    { caso: 'a 4 días sin cuadrar', dias: 4, total: 900, esperado: null },
    { caso: 'a 20 días y exacta', dias: 20, total: 2000, esperado: 20 },
    { caso: 'a 31 días y exacta', dias: 31, total: 2000, esperado: 31 },
    { caso: 'a 32 días', dias: 32, total: 2000, esperado: null },
  ])('$caso', ({ dias, total, esperado }) => {
    expect(proponer([[dias, [venta(total)]]])).toBe(esperado === null ? null : hace(esperado));
  });

  it('el exacto tiene prioridad sobre uno más cercano que no cuadra', () => {
    expect(
      proponer([
        [1, [venta(900)]],
        [12, [venta(2000)]],
        [20, [venta(2000)]],
      ]),
    ).toBe(hace(12));
  });

  it('con 0 días de plazo solo vale la suma exacta', () => {
    expect(proponer([[1, [venta(900)]]], { dias: 0 })).toBeNull();
    expect(proponer([[1, [venta(2000)]]], { dias: 0 })).toBe(hace(1));
  });

  it('solo mira las del establecimiento de la factura y las marcadas bajo el límite', () => {
    const porDia: [number, VentaDeUnDia[]][] = [
      [1, [venta(2000, { localidadId: 'alla' })]],
      [2, [venta(2000, { marcada: false }), venta(2000, { entra: false })]],
      [3, [venta(900, { localidadId: 'aqui' })]],
    ];

    expect(proponer(porDia, { localidadId: 'aqui' })).toBe(hace(3));
  });

  it('sin establecimiento en la factura, basta que uno de ellos cuadre', () => {
    const ventas = [venta(2000, { localidadId: 'aqui' }), venta(500, { localidadId: 'alla' })];

    expect(proponer([[10, ventas]])).toBe(hace(10));
  });
});
