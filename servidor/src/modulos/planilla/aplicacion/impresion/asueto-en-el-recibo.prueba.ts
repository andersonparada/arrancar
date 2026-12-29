import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';
import { armarBoleta } from './boleta-de-pago.js';

const asueto = (cambios: Partial<LineaImprimible>) =>
  lineaDePrueba({
    nombreDelConcepto: 'Asueto pagado',
    origen: 'sistema',
    cantidad: '1.00',
    valor: null,
    base: '128.00',
    semanaDesde: '2026-12-07',
    ...cambios,
  });

const notaDe = (linea: LineaImprimible) =>
  armarBoleta(reciboDePrueba({ lineas: [linea] }), { mostrarAportesPatronales: false, detalle: [] }).ingresos[0]!.nota;

describe('cada asueto pagado dice su fecha en el recibo (QA-17)', () => {
  it('entero, medio y el que completa lo pagado antes', () => {
    const entero = asueto({ monto: '128.00', fechaDelAsueto: '2026-12-08' });
    const medio = asueto({ cantidad: '0.50', base: '131.59', monto: '65.79', fechaDelAsueto: '2026-12-14' });
    const resto = asueto({ monto: '21.33', fechaDelAsueto: '2026-12-09' });

    expect(notaDe(entero)).toBe('Asueto del 08/12/2026');
    expect(notaDe(medio)).toBe('Asueto del 14/12/2026: Medio día de Q 131.59');
    expect(notaDe(resto)).toBe('Completa el asueto del 09/12/2026; una parte ya se pagó en otra planilla');
  });
});
