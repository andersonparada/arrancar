import type { InicioContable } from '../inicio.js';

/** La apertura se armó sin Inventarios: los saldos iniciales de bodega no entraron en ella. */
export const seArmoSinInventarios = (inicio: InicioContable): boolean =>
  inicio.tieneLaAperturaArmada && !inicio.modulosDeLaApertura.has('inventarios');

export const mensajeDeSaldosFueraDeLaApertura = (cantidad: number): string =>
  `${cantidad === 1 ? 'Hay 1 saldo inicial de bodega que no entró' : `Hay ${cantidad} saldos iniciales de bodega que no entraron`} ` +
  'en la apertura, porque Inventarios estaba apagado al armarla. Enciéndalo y arme otra vez la apertura, o pida a su ' +
  'contador la partida.';
