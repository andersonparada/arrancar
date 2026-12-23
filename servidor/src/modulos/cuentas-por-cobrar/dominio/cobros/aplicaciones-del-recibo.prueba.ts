import { describe, expect, it } from 'vitest';
import { aplicacionesComoSeEmitieron, comoSeEntregaron } from './aplicaciones-del-recibo.js';

describe('las aplicaciones como salieron en el recibo (§24.8-I)', () => {
  it('son las que nacieron con el cobro, en su orden, aunque ya no estén vigentes', () => {
    const emitidas = aplicacionesComoSeEmitieron([
      { cargo: 'CV-1 (trasladada)', vigente: false, nacioConElCobro: true },
      { cargo: 'CV-2 (quitada)', vigente: false, nacioConElCobro: true },
      { cargo: 'CV-3', vigente: true, nacioConElCobro: true },
      { cargo: 'A-1 (del traslado)', vigente: true, nacioConElCobro: false },
      { cargo: 'A-2 (aplicada después)', vigente: true, nacioConElCobro: false },
    ]);
    expect(emitidas.map(({ cargo, vigente }) => [cargo, vigente])).toEqual([
      ['CV-1 (trasladada)', true],
      ['CV-2 (quitada)', true],
      ['CV-3', true],
    ]);
  });

  it('las retenciones y las diferencias se muestran como se entregaron', () => {
    expect(comoSeEntregaron([{ monto: 5, vigente: false }])).toEqual([{ monto: 5, vigente: true }]);
  });
});
