import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import type { PagoDeCompensacion } from '../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { PagosPorCompensacion } from '../aplicacion/puertos/puertos-de-compensaciones.js';

/** La mitad por pagar, por el mediador. Con Cuentas por pagar apagado lanza `ModuloNoDisponible`. */
export class PagosPorCompensacionEnMediador implements PagosPorCompensacion {
  cargos(operador: Operador, proveedorId: string) {
    return mediador.enviar(operador, 'cuentas-por-pagar.cargos_para_compensar', { proveedorId });
  }

  pagar(operador: Operador, pago: PagoDeCompensacion) {
    return mediador.enviar(operador, 'cuentas-por-pagar.pagar_con_compensacion', pago);
  }

  anular(operador: Operador, pago: { pagoId: string; contrasenaCreadaId: string | null; motivo: string }) {
    return mediador.enviar(operador, 'cuentas-por-pagar.anular_pago_de_compensacion', pago);
  }
}
