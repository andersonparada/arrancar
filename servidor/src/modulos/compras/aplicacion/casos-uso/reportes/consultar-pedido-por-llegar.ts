import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { pedidoPorLlegar, type PedidoPorLlegar } from '../../../dominio/pedido-por-llegar.js';
import type { DependenciasDeReportes } from './consultar-reporte.js';

export class ConsultarPedidoPorLlegar {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Lo de las órdenes enviadas que aún no llega, por producto. Es lo que restará «Hay que comprar». */
  ejecutar(operador: Operador): Promise<PedidoPorLlegar[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const { lineas } = await consultas.lineas({ conCerradas: false, desde: null, hasta: null });
      return pedidoPorLlegar(lineas);
    });
  }
}
