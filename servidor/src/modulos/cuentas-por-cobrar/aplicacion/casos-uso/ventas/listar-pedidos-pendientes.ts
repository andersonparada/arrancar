import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeVentas } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { PedidoPendiente, RepositorioDePedidos } from '../../puertos/puertos-de-pedidos.js';

export class ListarPedidosPendientes extends CasoDeUsoConFuncion<void, PedidoPendiente[]> {
  readonly requisito = exento('Solo lee los pedidos sin entregar; se ven aunque se apague algo');

  constructor(private readonly dependencias: DependenciasDeVentas & { pedidos: RepositorioDePedidos }) {
    super(dependencias.guardia);
  }

  /** Los pedidos por entregar de las cajas del usuario, el más antiguo primero. */
  protected async correr(_operador: Operador): Promise<PedidoPendiente[]> {
    return this.dependencias.pedidos.pendientes();
  }
}
