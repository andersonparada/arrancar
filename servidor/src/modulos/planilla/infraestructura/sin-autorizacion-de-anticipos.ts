import type { LectorDeAutorizacionDeAnticipos } from '../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';

/**
 * Mientras PL-FTa no guarde la autorización escrita del trabajador para descontar un anticipo de su aguinaldo y su Bono 14,
 * nunca consta: esos rubros no responden por el anticipo (CT arts. 99 y 100).
 */
export class SinAutorizacionDeAnticipos implements LectorDeAutorizacionDeAnticipos {
  async autorizada(): Promise<boolean> {
    return false;
  }
}
