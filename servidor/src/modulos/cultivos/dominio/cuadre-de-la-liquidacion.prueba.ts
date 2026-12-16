import { describe, expect, it } from 'vitest';
import { exigirCuadreConElAuxiliar } from './cuadre-de-la-liquidacion.js';
import { CierreSinCuadrar } from './errores-de-liquidacion.js';

describe('exigirCuadreConElAuxiliar', () => {
  it('cuadra cuando el saldo es lo mandado a Inventarios más el deterioro', () => {
    expect(() =>
      exigirCuadreConElAuxiliar({
        saldoCentavos: 10_000,
        mandadoAInventariosCentavos: 7_500,
        deterioroCentavos: 2_500,
      }),
    ).not.toThrow();
    expect(() =>
      exigirCuadreConElAuxiliar({ saldoCentavos: 0, mandadoAInventariosCentavos: 0, deterioroCentavos: 0 }),
    ).not.toThrow();
  });

  it('con un centavo de diferencia se rechaza con cierre_sin_cuadrar y los montos', () => {
    const intento = () =>
      exigirCuadreConElAuxiliar({
        saldoCentavos: 10_000,
        mandadoAInventariosCentavos: 7_499,
        deterioroCentavos: 2_500,
      });

    expect(intento).toThrow(CierreSinCuadrar);
    expect(intento).toThrow(expect.objectContaining({ codigo: 'cierre_sin_cuadrar' }));
  });
});
