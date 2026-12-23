import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  OrdenesDeReclasificacion,
  PedidoDeReclasificacion,
  ResultadoDeReclasificacion,
} from '../aplicacion/puertos/puertos-de-reclasificacion.js';
import { RequiereInventarios } from '../dominio/errores-de-descarga.js';

/** La reclasificación de la salida de una venta anulada, por el mediador y en la transacción de quien la pide. */
export class OrdenesDeReclasificacionEnMediador implements OrdenesDeReclasificacion {
  /** Con Inventarios desactivado se falla cerrado: no se anula dejando el costo como venta. */
  async reclasificar(operador: Operador, pedido: PedidoDeReclasificacion): Promise<ResultadoDeReclasificacion> {
    try {
      return await mediador.enviar(operador, 'inventarios.reclasificar_salida_por_venta', {
        modulo: 'cuentas-por-cobrar',
        ...pedido,
      });
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new RequiereInventarios();
      throw error;
    }
  }
}
