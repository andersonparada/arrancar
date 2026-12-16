import { describe, expect, it } from 'vitest';
import { exigirCuadreConElAuxiliar } from './cuadre-de-la-liquidacion.js';
import { CierreSinCuadrar } from './errores-de-liquidacion.js';

describe('exigirCuadreConElAuxiliar', () => {
  it('cuadra cuando el saldo es lo mandado a Inventarios más el deterioro', () => {
    const cuadrado = { saldoCentavos: 10_000, mandadoAInventariosCentavos: 7_500, deterioroCentavos: 2_500 };
    const vacio = { saldoCentavos: 0, mandadoAInventariosCentavos: 0, deterioroCentavos: 0 };
    expect(() => exigirCuadreConElAuxiliar(cuadrado, 'ciclo-1')).not.toThrow();
    expect(() => exigirCuadreConElAuxiliar(vacio, 'ciclo-1')).not.toThrow();
  });

  it('con un centavo de diferencia se rechaza con cierre_sin_cuadrar y solo el ciclo en los detalles', () => {
    const intento = () =>
      exigirCuadreConElAuxiliar(
        { saldoCentavos: 10_000, mandadoAInventariosCentavos: 7_499, deterioroCentavos: 2_500 },
        'ciclo-1',
      );

    expect(intento).toThrow(CierreSinCuadrar);
    expect(intento).toThrow(
      expect.objectContaining({ codigo: 'cierre_sin_cuadrar', detalles: { cicloId: 'ciclo-1' } }),
    );
  });

  it('ignora campos de más: el error nunca lleva montos', () => {
    const conDeMas = { saldoCentavos: 1, mandadoAInventariosCentavos: 0, deterioroCentavos: 0, extra: 5 };
    let error: unknown;
    try {
      exigirCuadreConElAuxiliar(conDeMas, 'ciclo-2');
    } catch (e) {
      error = e;
    }
    expect(JSON.stringify((error as CierreSinCuadrar).detalles)).toBe('{"cicloId":"ciclo-2"}');
  });
});
