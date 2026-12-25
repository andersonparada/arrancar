import { describe, expect, it } from 'vitest';
import { loLiberable } from './lo-liberable.js';
import { comun, lineaRetenida, oficio, persona, posteriores } from './retenciones.soporte.js';

const PROPIA = comun().descuento.id;
const AJENA = posteriores().descuento.id;

/** Un mes retenido por el común y unos alimentos posteriores que rigen en él: Q300 en disputa. */
const suelta = (nombradas: string[], linea: Parameters<typeof lineaRetenida>[1] = {}) =>
  loLiberable(
    persona({
      lineas: [lineaRetenida('noviembre', linea)],
      ordenesDeHoy: [comun(), posteriores()],
      oficios: [oficio({ rigeDesde: '2026-11-15' })],
    }),
    { lineaId: 'noviembre', nombradas, siempre: false },
  );

describe('lo que una resolución suelta de una línea frenada', () => {
  it('lo que frena una orden que nombra; lo de una que no nombra sigue frenado', () => {
    expect(suelta([PROPIA, AJENA])).toEqual({ enDisputa: 30_000, maximo: 30_000 });
    expect(suelta([PROPIA])).toEqual({ enDisputa: 30_000, maximo: 0 });
  });

  it('menos lo liberado ya pagado y lo autorizado que sirve (R9)', () => {
    expect(suelta([PROPIA, AJENA], { pagadoLiberado: 10_000 })?.maximo).toBe(20_000);
    expect(suelta([PROPIA, AJENA], { pagadoLiberado: 10_000, liberable: 5_000 })?.maximo).toBe(15_000);
  });

  it('lo retenido tras el cese se suelta entero, aunque solo nombre a su orden', () => {
    expect(suelta([PROPIA], { trasElCese: true, piso: 30_000 })).toEqual({ enDisputa: 30_000, maximo: 30_000 });
  });

  it('una línea que no está no da nada', () => {
    const pedido = { lineaId: 'otra', nombradas: [PROPIA], siempre: false };
    expect(loLiberable(persona({ lineas: [], ordenesDeHoy: [] }), pedido)).toBeNull();
  });
});
