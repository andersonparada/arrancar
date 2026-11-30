import { NumeracionNoDisponible } from '../../../dominio/errores-de-ventas.js';
import { NumeracionCambiada } from '../../errores-de-ventas.js';
import type { NumeracionElegida, NumeracionesParaVender } from '../../puertos/puertos-de-ventas.js';

const INTENTOS = 2;

/**
 * Elige la numeración de control de una venta bloqueando y volviendo a elegir (§25.4, revisión de seguridad H3): en
 * READ COMMITTED, una numeración «reemplazada» mientras se vende haría caer la venta en la general sin avisar. Si la
 * elección no se estabiliza, la venta falla con `numeracion_cambiada` y nunca toma un número de la numeración equivocada.
 */
export class ElegirNumeracion {
  constructor(private readonly numeraciones: NumeracionesParaVender) {}

  /**
   * @throws NumeracionNoDisponible si la forma no tiene numeración activa para esa caja.
   * @throws NumeracionCambiada si cambió dos veces mientras se elegía.
   */
  async para(destino: { formaId: string; cajaId: string }): Promise<NumeracionElegida> {
    for (let intento = 1; intento <= INTENTOS; intento += 1) {
      const primera = await this.numeraciones.elegir(destino);
      const segunda = await this.numeraciones.elegir(destino);
      if (primera?.id !== segunda?.id) continue;
      if (!primera)
        throw new NumeracionNoDisponible('La forma no tiene una numeración de control activa para esta caja.');
      return primera;
    }
    throw new NumeracionCambiada();
  }
}
