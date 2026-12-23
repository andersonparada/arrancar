import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeVentas } from '../../apoyo/ventas/dependencias-de-ventas.js';
import type { ReciboDeCobroDto } from '../../dto/cobro.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerRecibosDeVenta extends CasoDeUsoConFuncion<string, ReciboDeCobroDto[]> {
  readonly requisito = exento('Solo lee los recibos de una venta que ya existe; se reimprimen aunque se apague algo');

  constructor(private readonly dependencias: DependenciasDeVentas) {
    super(dependencias.guardia);
  }

  /**
   * Los recibos de pago que nacieron de la venta, para imprimirlos. La venta se lee primero: quien no la ve, no ve sus
   * recibos.
   * @throws RecursoNoEncontrado
   */
  protected async correr(_operador: Operador, ventaId: string): Promise<ReciboDeCobroDto[]> {
    await this.dependencias.consultas.obtener(ventaId);
    return recibosDeLaVenta(this.dependencias.cartera, ventaId);
  }
}
