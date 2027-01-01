import { describe, expect, it } from 'vitest';
import { avisoDeRubro } from './aviso-de-presupuesto.js';

describe('aviso de presupuesto de una orden', () => {
  it('antes de enviarla dice por cuánto se pasaría y que puede enviarla', () => {
    expect(avisoDeRubro({ rubro: 'Cajas', porCentavos: 150_050 }, false)).toBe(
      'Con esta orden, el presupuesto de «Cajas» se pasa por Q 1,500.50. Puede enviarla de todos modos.',
    );
  });

  it('a quien no ve presupuestos no le dice montos', () => {
    expect(avisoDeRubro({ rubro: 'Cajas', porCentavos: null }, true)).toBe(
      'El presupuesto de «Cajas» está pasado, contando lo pedido.',
    );
  });
});
