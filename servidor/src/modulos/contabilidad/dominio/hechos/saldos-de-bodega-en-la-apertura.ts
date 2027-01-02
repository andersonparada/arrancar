import type { InicioContable } from '../inicio.js';

/** La apertura se armó sin Inventarios: los saldos iniciales de bodega no entraron en ella. */
export const seArmoSinInventarios = (inicio: InicioContable): boolean =>
  inicio.tieneLaAperturaArmada && !inicio.modulosDeLaApertura.has('inventarios');

/** Los módulos los activa soporte, y con la apertura armada solo se rehace reabriendo la carga inicial. */
export const mensajeDeSaldosFueraDeLaApertura = (cantidad: number): string => {
  const uno = cantidad === 1;
  const cuales = uno
    ? 'Hay 1 saldo inicial de bodega que no entró'
    : `Hay ${cantidad} saldos iniciales de bodega que no entraron`;
  return (
    `${cuales} en la apertura, porque Inventarios estaba apagado al armarla. Si sigue apagado, pida a soporte que lo ` +
    `active. Después reabra la carga inicial y ciérrela otra vez para que ${uno ? 'entre' : 'entren'}. Si no puede ` +
    `reabrirla, pida la partida a su contador. Haga solo una de las dos cosas, para no ${uno ? 'contarlo' : 'contarlos'} dos veces.`
  );
};
