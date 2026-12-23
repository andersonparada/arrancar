import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import { problemaDelReparto, repartoPropuesto, tomasDe, vencidosDe } from './reparto-de-lotes';

const lote = (id: string, fechaDeVencimiento: string | null, disponible = '5') => ({
  id,
  codigo: id.toUpperCase(),
  fechaDeVencimiento,
  disponible,
});

const linea = (cambios: Partial<LineaPorDescargar> = {}) =>
  ({
    cantidad: '8',
    unidad: 'lb',
    fechaDeDescarga: '2026-03-05',
    lotesVendidos: [],
    lotes: [lote('sin', null), lote('viejo', '2026-03-01'), lote('b', '2026-04-01'), lote('a', '2026-03-10')],
    ...cambios,
  }) as unknown as LineaPorDescargar;

describe('reparto de una línea entre lotes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('propone por vencimiento, el que no vence al final y nunca el vencido', () => {
    expect(repartoPropuesto(linea())).toEqual({ a: '5', b: '3' });
    expect(repartoPropuesto(linea({ cantidad: '12' }))).toEqual({ a: '5', b: '5', sin: '2' });
  });

  it('propone primero el lote que se vendió', () => {
    const vendida = linea({ lotesVendidos: [{ loteId: 'b', cantidad: '8' }] });
    expect(repartoPropuesto(vendida)).toEqual({ b: '5', a: '3' });
  });

  it('exige que sume exactamente lo vendido y que cada lote alcance', () => {
    expect(problemaDelReparto(linea(), { a: '5', b: '3' })).toBeNull();
    expect(problemaDelReparto(linea(), { a: '5' })).toContain('Reparta exactamente');
    expect(problemaDelReparto(linea(), { a: '6', b: '2' })).toContain('Del lote A solo hay');
    expect(problemaDelReparto(linea(), {})).toBe('Elija de qué lotes sale.');
    expect(problemaDelReparto(linea(), { a: 'cinco' })).toContain('válidas');
  });

  it('manda solo los lotes de los que toma algo y reconoce los vencidos', () => {
    expect(tomasDe({ a: '2.5000', b: '', sin: '0' })).toEqual([{ loteId: 'a', cantidad: '2.5' }]);
    expect(vencidosDe(linea(), { viejo: '1' }).map((v) => v.id)).toEqual(['viejo']);
    expect(vencidosDe(linea(), { viejo: '0', a: '1' })).toEqual([]);
  });
});
