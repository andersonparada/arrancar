import { describe, expect, it } from 'vitest';
import { exigirCorreccionDeInicio, type SituacionDeLaCorreccion } from './correccion-de-inicio.js';

const situacion = (cambios: Partial<SituacionDeLaCorreccion> = {}): SituacionDeLaCorreccion => ({
  actual: '2026-11-10',
  nueva: '2026-11-03',
  reciboEn: null,
  primeraCondicion: '2026-11-10',
  segundoCambio: null,
  registros: { total: 0, ultima: null },
  fechaDeCorte: null,
  confirmaQueQuitaTiempo: true,
  ...cambios,
});

describe('corregir la fecha de ingreso', () => {
  it('se adelanta o se atrasa cuando se ve la condición con que entró', () => {
    expect(() => exigirCorreccionDeInicio(situacion())).not.toThrow();
    expect(() => exigirCorreccionDeInicio(situacion({ nueva: '2026-11-15' }))).not.toThrow();
  });

  it.each([
    ['solo se ve la condición de después del traslado', '2026-12-01'],
    ['no se ve ninguna', null],
  ])('se rechaza si %s', (_, primeraCondicion) => {
    for (const nueva of ['2026-11-03', '2026-11-15']) {
      expect(() => exigirCorreccionDeInicio(situacion({ primeraCondicion, nueva }))).toThrow(
        /no ve todas las condiciones/,
      );
    }
  });
});
