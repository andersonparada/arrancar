import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';
import '../../../core/contratos/inventarios.contratos.js';

type Orden = OrdenesEntreModulos['inventarios.reclasificar_salida_por_venta'];

/** Lo que Ventas le dice a Inventarios cuando la mercadería de una venta anulada no volvió (§11.2). */
export type PedidoDeReclasificacion = Omit<Orden['datos'], 'modulo'>;

export type ResultadoDeReclasificacion = Orden['respuesta'];

/** La orden a Inventarios, dentro de la transacción de la anulación. Nunca se escriben sus tablas. */
export interface OrdenesDeReclasificacion {
  /** @throws RequiereInventarios si el módulo está apagado, y lo que Inventarios rechace. */
  reclasificar(operador: Operador, pedido: PedidoDeReclasificacion): Promise<ResultadoDeReclasificacion>;
}
