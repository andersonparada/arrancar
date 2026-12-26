import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../entrada.js';
import type { OrdenParaMedir } from '../orden-para-medir.js';
import type { LineaCalculada } from '../salida.js';
import { aplicarDescuentosDelFiniquito } from './descuentos-de-finiquito.js';
import { fechasPosibles } from '../dudas-de-la-orden.js';
import { comun, datosDe, deAlimentos, deIndemnizacion, delSistema } from './descuentos-de-finiquito.soporte.js';
import { descontandoLoAnterior } from './descuentos-ya-tomados.js';

const disputaDe = (lineas: readonly LineaCalculada[]) =>
  lineas
    .filter((linea) => linea.medicionDeEmbargo)
    .map((linea) => [linea.descuentoProgramadoId, linea.monto, linea.medicionDeEmbargo!.enDisputa]);

const medida = (descuento: DescuentoDeCalculo, pediria: DescuentoDeCalculo | null = null): OrdenParaMedir => ({
  descuento,
  pediria,
  sinLugar: false,
  otrasFechas: [],
  sinEfectoDesde: null,
  antecesoras: [],
});

const ordenado = (id: string, cambios: Partial<DescuentoDeCalculo> = {}) =>
  comun(id, { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 500_000, ...cambios });

/** La disputa de un finiquito con vacaciones y aguinaldo de Q4,000.00 cada uno. */
function conAguinaldo(ordenes: OrdenParaMedir[]) {
  const lineas = [delSistema('vacaciones_compensadas', 400_000), delSistema('aguinaldo', 400_000)];
  const descuentos = ordenes.map(({ descuento }) => descuento);
  return disputaDe(aplicarDescuentosDelFiniquito(lineas, datosDe(descuentos, { ordenesDeEmbargo: ordenes })).lineas);
}

describe('lo que está en disputa en el finiquito (PL-EMB, §43.5)', () => {
  it('dos órdenes del mismo día: la primera queda con lo que no le toca seguro', () => {
    const ordenes = [comun('a'), comun('b')];
    const { lineas } = aplicarDescuentosDelFiniquito([delSistema('vacaciones_compensadas', 400_000)], datosDe(ordenes));

    expect(disputaDe(lineas)).toEqual([
      ['a', 140_000, 140_000],
      ['b', 0, 0],
    ]);
  });

  it('si el cambio pendiente amplía el alcance de la primera, frena lo de la segunda', () => {
    const a = ordenado('a');
    const b = ordenado('b', { fechaDeNotificacion: '2026-02-01', alcanzaAguinaldoYBono14: true });

    expect(conAguinaldo([medida(a, { ...a, alcanzaAguinaldoYBono14: true }), medida(b)])).toEqual([
      ['a', 140_000, 0],
      ['b', 140_000, 140_000],
    ]);
  });

  it('si sube lo pedido y reduce el alcance, frena lo que dejaría de retener', () => {
    const a = ordenado('a', { montoEnLaLiquidacion: 300_000, alcanzaAguinaldoYBono14: true });
    const pediria = { ...a, enLaLiquidacion: 'hasta_el_limite' as const, alcanzaAguinaldoYBono14: false };

    expect(conAguinaldo([medida(a, pediria)])).toEqual([['a', 280_000, 140_000]]);
  });

  it('en la segunda relación, lo que pediría también descuenta lo que tomó la primera', () => {
    const a = ordenado('a', { montoEnLaLiquidacion: 40_000 });
    const ordenes = [medida(a, { ...a, montoEnLaLiquidacion: 35_000 })];
    const lineas = [delSistema('vacaciones_compensadas', 100_000)];
    const primero = datosDe([a], { ordenesDeEmbargo: ordenes, fechaDeFin: '2026-01-31' });
    const uno = aplicarDescuentosDelFiniquito(lineas, primero);
    const segundo = descontandoLoAnterior(datosDe([a], { ordenesDeEmbargo: ordenes, fechaDeFin: '2026-02-28' }), [
      { fechaDeFin: '2026-01-31', lineas: uno.lineas },
    ]);

    expect(disputaDe(uno.lineas)).toEqual([['a', 35_000, 0]]);
    expect(disputaDe(aplicarDescuentosDelFiniquito(lineas, segundo).lineas)).toEqual([['a', 5_000, 5_000]]);
  });

  it('clases mezcladas: unos alimentos quedan como tales y los otros pasan delante del común', () => {
    const fechaDeNotificacion = '2026-01-05';
    const dudoso = (id: string) => {
      const dato = deAlimentos(id, {
        enLaLiquidacion: 'monto_ordenado',
        montoEnLaLiquidacion: 100_000,
        fechaDeNotificacion,
        alimentosAtrasadosDesde: '2026-01-01',
        alcanzaIndemnizacion: true,
      });
      return { ...medida(dato), otrasFechas: fechasPosibles([fechaDeNotificacion], ['2020-01-01']) };
    };
    const ordenes = [dudoso('p'), dudoso('q'), medida(ordenado('m', { montoEnLaLiquidacion: 350_000 }))];
    const lineas = [delSistema('vacaciones_compensadas', 1_000_000), deIndemnizacion(200_000)];
    const descuentos = ordenes.map(({ descuento }) => descuento);
    const recibo = aplicarDescuentosDelFiniquito(lineas, datosDe(descuentos, { ordenesDeEmbargo: ordenes }));

    expect(disputaDe(recibo.lineas).find(([id]) => id === 'm')).toEqual(['m', 100_000, 100_000]);
  });

  it('unos alimentos que no alcanzan la liquidación piden cero y aun así dejan a los comunes en el adicional', () => {
    const x = deAlimentos('x', { enLaLiquidacion: 'no_alcanza' });
    const comunes = ['a', 'b'].map((id) => ordenado(id, { montoEnLaLiquidacion: 70_000 }));
    const lineas = [delSistema('vacaciones_compensadas', 1_000_000)];
    const recibo = aplicarDescuentosDelFiniquito(lineas, datosDe([x, ...comunes]));

    expect(disputaDe(recibo.lineas).filter(([id]) => id !== 'x')).toEqual([
      ['a', 70_000, 40_000],
      ['b', 30_000, 0],
    ]);
    expect(recibo.lineas.find((l) => l.medicionDeEmbargo)!.medicionDeEmbargo!.datos.ordenes).toContainEqual({
      descuentoId: 'x',
      pidio: 0,
      corrio: true,
      alimentos: 'si',
    });
  });
});
