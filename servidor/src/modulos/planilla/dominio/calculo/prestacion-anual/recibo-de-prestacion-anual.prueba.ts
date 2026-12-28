import { describe, expect, it } from 'vitest';
import { alimentos } from '../embargos.soporte.js';
import type { DescuentoDeCalculo } from '../entrada.js';
import { CUOTAS, datosDe, deuda } from '../finiquito/descuentos-de-finiquito.soporte.js';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { reciboDePrestacionAnual } from './recibo-de-prestacion-anual.js';

const bono = () => lineaDe(conceptoDe('bono_14'), { monto: 420_000, origen: 'sistema' });

const reciboCon = (descuentos: DescuentoDeCalculo[]) =>
  reciboDePrestacionAnual({ linea: bono(), cuotas: CUOTAS, descuentos: datosDe(descuentos), avisos: [] });

const embargo = (alcanzaAguinaldoYBono14: boolean) =>
  alimentos({ id: 'embargo', cuota: 50_000, alcanzaAguinaldoYBono14 });

describe('el recibo de la prestación anual y los embargos', () => {
  it('retiene el que alcanza el aguinaldo y el Bono 14, y el neto es la diferencia', () => {
    const recibo = reciboCon([embargo(true)]);

    expect(recibo).toMatchObject({ descuentos: 50_000, neto: 370_000, aportes: 0 });
  });

  it('el que no los alcanza no retiene ni avisa', () => {
    const recibo = reciboCon([embargo(false)]);

    expect(recibo).toMatchObject({ neto: 420_000, avisos: [] });
    expect(recibo.lineas).toHaveLength(1);
  });

  it('ni préstamos ni anticipos se descuentan', () => {
    const recibo = reciboCon([deuda('prestamo', 'prestamo_de_tercero', 90_000), deuda('vale', 'anticipo', 5_000)]);

    expect(recibo).toMatchObject({ descuentos: 0, neto: 420_000 });
  });
});
