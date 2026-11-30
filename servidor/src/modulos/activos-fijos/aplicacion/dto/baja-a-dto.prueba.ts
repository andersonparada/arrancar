import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { PropiedadesDeBaja } from '../../dominio/baja.js';
import { resultadoFiscalParaAvisos } from './baja-a-dto.js';

function fila(resultadoFiscalCentavos: number | null, conVenta = true): PropiedadesDeBaja {
  return {
    id: Identificador.nuevo<'Baja'>(),
    resultadoFiscalCentavos,
    venta: conVenta ? { precioCentavos: 1 } : null,
  } as unknown as PropiedadesDeBaja;
}

describe('resultadoFiscalParaAvisos', () => {
  it('suma el acto cuando las filas tienen signos distintos (pérdida del principal, ganancia del acto)', () => {
    const principal = fila(-18750);
    const componente = fila(118749);

    const total = resultadoFiscalParaAvisos(principal, [principal, componente]);

    expect(total).toBe(99999);
  });

  it('sin otras ventas deja el resultado de la fila', () => {
    const sola = fila(-500);
    expect(resultadoFiscalParaAvisos(sola, [sola])).toBe(-500);
  });

  it('sin resultado no hay aviso', () => {
    const sola = fila(null, false);
    expect(resultadoFiscalParaAvisos(sola, [sola, fila(10)])).toBeNull();
  });
});
