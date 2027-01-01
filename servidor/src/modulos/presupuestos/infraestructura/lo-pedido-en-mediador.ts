import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import type { RecibidoSinFactura } from '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { LecturaDeLoPedido } from '../aplicacion/puertos/lo-pedido.js';
import type { LoPedido } from '../dominio/pedido/lo-pedido.js';

const NADA_RECIBIDO: RecibidoSinFactura = { entregas: [], ligas: [], sinPrecio: 0, posibleRepetido: false };

/** Pregunta por el mediador a los módulos activos: sin Órdenes de compra nadie responde y no se pregunta lo demás. */
export class LoPedidoEnMediador implements LecturaDeLoPedido {
  async leer(operador: Operador): Promise<LoPedido | null> {
    const [compras] = await mediador.preguntarATodos(operador, 'compras.pedido_por_rubro', {});
    if (!compras) return null;
    const pedido = compras.respuesta;
    const [bodega] = await mediador.preguntarATodos(operador, 'inventarios.recibido_sin_factura', {});
    const recibido = bodega?.respuesta ?? NADA_RECIBIDO;
    const proveedorIds = [...new Set([...pedido.lineas, ...recibido.entregas].map((fila) => fila.proveedorId))];
    const [pagos] = await mediador.preguntarATodos(operador, 'presupuestos.plazos_de_proveedores', { proveedorIds });
    return { pedido, recibido, plazos: pagos?.respuesta.dias ?? {} };
  }
}
