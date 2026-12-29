import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';
import { armarBoleta } from './boleta-de-pago.js';

const linea = (cambios: Partial<LineaImprimible>) =>
  lineaDePrueba({ origen: 'sistema', naturaleza: 'comision', cantidad: null, valor: null, ...cambios });

const asueto = (cambios: Partial<LineaImprimible>) =>
  linea({ codigo: 'ASUETO_COMIS', base: '600.00', valor: '4.50', fechaDelAsueto: '2026-12-24', ...cambios });

const sexta = (cambios: Partial<LineaImprimible>) => linea({ codigo: 'SEPTIMO_COMIS', valor: '6', ...cambios });

const notaDe = (una: LineaImprimible) =>
  armarBoleta(reciboDePrueba({ lineas: [una] }), { mostrarAportesPatronales: false, detalle: [] }).ingresos[0]!.nota;

describe('el asueto y la sexta parte de una comisión dicen su cuenta (QA-21)', () => {
  it('el asueto dice su fecha, la comisión y los días; medio si lo es', () => {
    expect(notaDe(asueto({ monto: '133.33' }))).toBe(
      'Asueto del 24/12/2026: Q 600.00 de comisión ÷ 4.50 días trabajados',
    );
    expect(notaDe(asueto({ monto: '66.67' }))).toBe(
      'Asueto del 24/12/2026: Q 600.00 de comisión ÷ 4.50 días trabajados, medio día',
    );
  });

  it('las dos sextas partes se distinguen por su base', () => {
    expect(notaDe(sexta({ base: '600.00', monto: '100.00' }))).toBe('Sexta parte de Q 600.00 de comisión');
    expect(notaDe(sexta({ base: '200.00', monto: '33.33', fechaDelAsueto: '2026-12-24' }))).toBe(
      'Sexta parte de Q 200.00 pagados por asueto',
    );
  });
});
