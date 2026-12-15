import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AvisosDeVenta } from '../aplicacion/puertos/puertos-de-ventas.js';

/** El aviso a los demás módulos va por el mediador, dentro de la transacción de quien anula. */
export class AvisosDeVentaEnMediador implements AvisosDeVenta {
  avisarPorAnular(operador: Operador, ventaId: string): Promise<void> {
    return mediador.avisar(operador, 'cuentas-por-cobrar.venta_por_anular', { ventaId });
  }
}
