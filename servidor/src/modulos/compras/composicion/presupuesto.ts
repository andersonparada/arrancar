import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AvisarDelPresupuesto } from '../aplicacion/casos-uso/presupuesto/avisar-del-presupuesto.js';
import { loPedido } from '../dominio/lo-pedido.js';
import { rutasDelPresupuestoDeLaOrden } from '../http/presupuesto.rutas.js';
import { ConsultasOrdenesDrizzle } from '../infraestructura/persistencia/consultas-ordenes.drizzle.js';
import { lineasPedidas } from '../infraestructura/persistencia/pedido-para-presupuesto.consulta.js';
import { PresupuestoDeLaOrdenEnMediador } from '../infraestructura/presupuesto-en-mediador.js';

/** Raíz de composición de lo que Órdenes de compra y Presupuestos se dicen. */
export function rutasDeComprasYPresupuesto() {
  mediador.responder('compras', 'compras.pedido_por_rubro', async () => loPedido(await lineasPedidas()));
  return rutasDelPresupuestoDeLaOrden(
    new AvisarDelPresupuesto({
      unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
      consultas: new ConsultasOrdenesDrizzle(),
      presupuesto: new PresupuestoDeLaOrdenEnMediador(),
    }),
  );
}
