import { describe, expect, it } from 'vitest';
import { descuento } from '../calculo/embargos.soporte.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import { loLiberable } from './lo-liberable.js';
import { ORDENES_QUE_SE_COMBINAN } from './lo-reservado.js';
import type { LineaRetenida } from './retencion.js';
import { comun, lineaRetenida, oficio, paraMedir, persona, posteriores } from './retenciones.soporte.js';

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

/** Una línea posterior al cese de su orden, sin nombrar más que a ella. */
const trasElCeseCon = (ordenesDeHoy: OrdenParaMedir[]) =>
  loLiberable(persona({ lineas: [lineaRetenida('noviembre', { trasElCese: true, piso: 30_000 })], ordenesDeHoy }), {
    lineaId: 'noviembre',
    nombradas: [PROPIA],
    siempre: false,
  });

describe('lo que una resolución suelta de una línea frenada', () => {
  it('lo que frena una orden que nombra; lo de una que no nombra sigue frenado', () => {
    expect(suelta([PROPIA, AJENA])).toEqual({ enDisputa: 30_000, maximo: 30_000 });
    expect(suelta([PROPIA])).toEqual({ enDisputa: 30_000, maximo: 0 });
  });

  it('menos lo liberado ya pagado y lo autorizado que sirve (R9)', () => {
    expect(suelta([PROPIA, AJENA], { pagadoLiberado: 10_000 })?.maximo).toBe(20_000);
    expect(suelta([PROPIA, AJENA], { pagadoLiberado: 10_000, liberable: 5_000 })?.maximo).toBe(15_000);
  });

  it('lo retenido tras el cese no suelta lo que frena una orden que no nombra', () => {
    const trasElCese = { trasElCese: true, piso: 30_000 };

    expect(suelta([PROPIA], trasElCese)).toEqual({ enDisputa: 30_000, maximo: 0 });
    expect(suelta([PROPIA, AJENA], trasElCese)).toEqual({ enDisputa: 30_000, maximo: 30_000 });
  });

  it('tras el cese y sin otra orden se suelta entero', () => {
    expect(trasElCeseCon([comun()])).toEqual({ enDisputa: 30_000, maximo: 30_000 });
  });

  it('tras el cese la propia orden cuenta con lo que pidió, aunque hoy no pida o esté por terminar', () => {
    const atras = paraMedir(descuento({ id: 'atras', cuota: 30_000, fechaDeNotificacion: '2026-10-05' }));
    const propia = { ...comun(0), sinEfectoDesde: '2026-11-01' };

    expect(trasElCeseCon([propia, atras])?.maximo).toBe(30_000);
  });

  it('sin la medición del recibo no suelta nada si una orden que no nombra alcanza la línea', () => {
    const delante = paraMedir(descuento({ id: 'delante', cuota: 500_000, fechaDeNotificacion: '2026-01-05' }));
    const sinMedir = (nombradas: string[], linea = {}) =>
      loLiberable(
        {
          ...persona({
            lineas: [lineaRetenida('noviembre', { piso: 30_000, huboOtro: true, ...linea })],
            ordenesDeHoy: [comun(), delante],
          }),
          recibos: new Map(),
        },
        { lineaId: 'noviembre', nombradas, siempre: false },
      );

    expect(sinMedir([PROPIA])).toEqual({ enDisputa: 30_000, maximo: 0 });
    expect(sinMedir([PROPIA], { trasElCese: true })?.maximo).toBe(0);
    expect(sinMedir([PROPIA, 'delante'])?.maximo).toBe(30_000);
  });

  describe('cuando ya se pagó la parte sin disputa y la disputa creció', () => {
    /** Va delante y solo deja Q100 al común: frena Q200 de la línea. */
    const delante = paraMedir(descuento({ id: 'delante', cuota: 340_000, fechaDeNotificacion: '2026-01-05' }));
    const otra = paraMedir(descuento({ id: 'otra', cuota: 340_000, fechaDeNotificacion: '2026-01-06' }));
    const pedir = (nombradas: string[], linea: Parameters<typeof lineaRetenida>[1], ordenes = [comun(), delante]) =>
      loLiberable(persona({ lineas: [lineaRetenida('noviembre', linea)], ordenesDeHoy: ordenes }), {
        lineaId: 'noviembre',
        nombradas,
        siempre: false,
      });
    const conOtra = [comun(), delante, otra];

    it('tras el cese no suelta lo que frena la que no nombra', () => {
      const cesada = { trasElCese: true, piso: 30_000 };

      expect(pedir([PROPIA], cesada)?.maximo).toBe(10_000);
      expect(pedir([PROPIA], { ...cesada, pagadoLibre: 10_000 })?.maximo).toBe(0);
    });

    it('sin cese, tampoco cuando aparece otra orden que sí se nombra', () => {
      expect(pedir([PROPIA, 'otra'], {}, conOtra)).toEqual({ enDisputa: 30_000, maximo: 10_000 });
      expect(pedir([PROPIA, 'otra'], { pagadoLibre: 10_000 }, conOtra)).toEqual({ enDisputa: 30_000, maximo: 0 });
    });

    it('lo que ya salió nombrando a la que frena no se le reserva dos veces', () => {
      const salio = (monto: number, nombradas: string[]) => ({ liberaciones: [{ monto, nombradas }] });
      const pagado = (nombradas: string[]) => ({ pagadoLiberado: 20_000, ...salio(20_000, nombradas) });
      const porPagar = (nombradas: string[]) => ({ liberable: 10_000, ...salio(10_000, nombradas) });

      expect(pedir([PROPIA, 'otra'], pagado([PROPIA, 'delante']), conOtra)?.maximo).toBe(10_000);
      expect(pedir([PROPIA, 'otra'], pagado([PROPIA, 'otra']), conOtra)?.maximo).toBe(0);
      expect(pedir([PROPIA, 'otra'], porPagar([PROPIA, 'delante']), conOtra)?.maximo).toBe(10_000);
      expect(pedir([PROPIA, 'otra'], porPagar([PROPIA, 'otra']), conOtra)?.maximo).toBe(0);
    });
  });

  describe('cuando varias liberaciones pequeñas nombran unas órdenes y no otras', () => {
    /** Cada orden va delante del común y frena de su línea de Q3,500 tanto como su cuota. */
    const CUOTAS: Record<string, number> = { a: 50_000, b: 200_000, c: 100_000 };
    const delante = (id: string) => paraMedir(descuento({ id, cuota: CUOTAS[id]!, fechaDeNotificacion: '2026-01-05' }));
    type Paso = [monto: number, nombradas: string[]];

    /** El máximo que se puede pedir antes de cada paso y, al final, el de una resolución que nombra `ultima`. */
    const maximos = (pasos: Paso[], ultima: string[], cambios: Partial<LineaRetenida> & { como: Como }) => {
      const { como, ...deLaLinea } = cambios;
      const ordenesDeHoy = [comun(350_000), ...[...new Set(pasos.flatMap(([, ids]) => ids))].sort().map(delante)];
      return [...pasos, [0, ultima] as Paso].map(([, ids], numero) => {
        const liberaciones = pasos.slice(0, numero).map(([monto, otras]) => ({ monto, nombradas: [PROPIA, ...otras] }));
        const salido = liberaciones.reduce((suma, { monto }) => suma + monto, 0);
        const linea = lineaRetenida('noviembre', { monto: 350_000, liberaciones, [como]: salido, ...deLaLinea });
        const pedido = { lineaId: 'noviembre', nombradas: [PROPIA, ...ids], siempre: false };
        return loLiberable(persona({ lineas: [linea], ordenesDeHoy }), pedido)?.maximo;
      });
    };
    type Como = 'liberable' | 'pagadoLiberado';

    it.each<Como>(['liberable', 'pagadoLiberado'])('lo que una ya no necesita no le quita a otra (%s)', (como) => {
      const trasElCese: Paso[] = [
        [50_000, ['a']],
        [50_000, ['a']],
        [50_000, ['c']],
      ];
      const sinCese: Paso[] = [
        [50_000, ['a', 'b']],
        [50_000, ['a', 'b']],
        [50_000, ['c']],
      ];

      expect(maximos(trasElCese, [], { como, trasElCese: true, piso: 350_000 })).toEqual([
        250_000, 200_000, 250_000, 150_000,
      ]);
      expect(maximos(sinCese, ['b'], { como }).at(-1)).toBe(150_000);
    });
  });

  describe('cuando lo que frena una orden sin nombrar son sus atrasos', () => {
    const pagado = { pagadoLiberado: 20_000, liberaciones: [{ monto: 20_000, nombradas: [PROPIA, AJENA] }] };
    const conAtrasos = (montoDeAtrasos: number | null, lineas: LineaRetenida[], lineaId = 'noviembre') =>
      loLiberable(
        persona({
          lineas,
          ordenesDeHoy: [comun(), posteriores()],
          oficios: [oficio({ traeAtrasos: 'si', montoDeAtrasos })],
        }),
        { lineaId, nombradas: [PROPIA], siempre: false },
      );

    it.each([null, 30_000, 50_000])('lo ya pagado con liberación no se descuenta dos veces (atrasos %s)', (monto) => {
      expect(conAtrasos(monto, [lineaRetenida('noviembre', pagado)])).toEqual({ enDisputa: 30_000, maximo: 0 });
    });

    it('con una cifra menor que la línea, lo pagado no le abona: los atrasos siguen frenando otro tanto', () => {
      const salio = { pagadoLiberado: 10_000, liberaciones: [{ monto: 10_000, nombradas: [PROPIA, AJENA] }] };

      expect(conAtrasos(10_000, [lineaRetenida('noviembre', salio)])).toEqual({ enDisputa: 20_000, maximo: 0 });
    });

    it('lo pagado con liberación de otra línea no vuelve a absorber los atrasos con cifra', () => {
      const lineas = [lineaRetenida('octubre'), lineaRetenida('noviembre', { ...pagado, pagadoLiberado: 30_000 })];

      expect(conAtrasos(30_000, lineas, 'octubre')).toEqual({ enDisputa: 30_000, maximo: 0 });
    });
  });

  it('con demasiadas órdenes consentidas que combinar no descuenta ningún consentimiento', () => {
    const pedir = (cuantas: number) => {
      const ids = Array.from({ length: cuantas }, (_, numero) => `orden-${numero}`);
      const delante = ids.map((id) => paraMedir(descuento({ id, cuota: 1_000, fechaDeNotificacion: '2026-01-05' })));
      const liberaciones = [{ monto: 1_000, nombradas: [PROPIA, ...ids] }];
      const linea = lineaRetenida('noviembre', { monto: 350_000, liberable: 1_000, liberaciones });
      const grande = paraMedir(descuento({ id: 'grande', cuota: 200_000, fechaDeNotificacion: '2026-01-05' }));
      const ordenesDeHoy = [comun(350_000), grande, ...delante];
      const pedido = { lineaId: 'noviembre', nombradas: [PROPIA, 'grande'], siempre: false };
      return loLiberable(persona({ lineas: [linea], ordenesDeHoy }), pedido)?.maximo;
    };

    expect(pedir(ORDENES_QUE_SE_COMBINAN)).toBe(200_000);
    expect(pedir(ORDENES_QUE_SE_COMBINAN + 1)).toBe(199_000);
  });

  it('una línea que no está no da nada', () => {
    const pedido = { lineaId: 'otra', nombradas: [PROPIA], siempre: false };
    expect(loLiberable(persona({ lineas: [], ordenesDeHoy: [] }), pedido)).toBeNull();
  });
});
