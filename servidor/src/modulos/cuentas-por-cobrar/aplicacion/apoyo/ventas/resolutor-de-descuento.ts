import type { CalculoDeVenta } from '../../../dominio/calculo-de-lineas.js';
import { DescuentoSinPermiso } from '../../../dominio/errores-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { EntradaDeVenta } from './venta-preparada.js';

export const PERMISO_DESCONTAR = 'cuentas-por-cobrar.ventas.descontar';

/**
 * La rebaja de un precio escrito cuenta como descuento. Un descuento hasta el tope sin permiso lo da cualquier vendedor; sobre ese tope, quien vende necesita
 * `ventas.descontar` o la autorización de un encargado, y queda a nombre de quien lo dio (§4.3, §4.8).
 */
export class ResolutorDeDescuento {
  constructor(private readonly autorizaciones: AutorizacionesDeVenta) {}

  /**
   * @returns quién da los descuentos sobre el tope, o `null` si ninguno pasa del tope.
   * @throws DescuentoSinPermiso si pasan del tope y no hay permiso ni autorización.
   */
  async resolver({ entrada, calculo }: { entrada: EntradaDeVenta; calculo: CalculoDeVenta }) {
    const { operador, asignaciones } = entrada;
    const montoEnCentavos = calculo.descuentoSobreElTopeEnCentavos + calculo.rebajaSobreElTopeEnCentavos;
    if (montoEnCentavos === 0) return null;
    if (tienePermiso(asignaciones, PERMISO_DESCONTAR)) {
      return { usuarioId: operador.usuarioId, autoaprobado: false, montoEnCentavos };
    }
    const rebajado = calculo.descuentoEnCentavos + calculo.rebajaEnCentavos;
    const consumida = await this.gastarLaAutorizacion(entrada, rebajado);
    return { usuarioId: consumida.autorizadaPor, autoaprobado: consumida.autoaprobada, montoEnCentavos };
  }

  private gastarLaAutorizacion({ operador, solicitud }: EntradaDeVenta, descuentoEnCentavos: number) {
    if (!solicitud.autorizacionDeDescuentoId) {
      throw new DescuentoSinPermiso(
        'Ese descuento o rebaja de precio pasa del tope: pida la autorización de un encargado.',
      );
    }
    return this.autorizaciones.gastar(operador, {
      autorizacionId: solicitud.autorizacionDeDescuentoId,
      operacion: {
        accion: 'descuento',
        cajaId: solicitud.cajaId,
        referencia: solicitud.claveDeIdempotencia,
        montoEnCentavos: descuentoEnCentavos,
      },
    });
  }
}
