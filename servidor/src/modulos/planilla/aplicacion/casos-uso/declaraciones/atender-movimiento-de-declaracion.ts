import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { MovimientoDePlanilla } from '../../../dominio/pagos/errores-de-pago.js';
import type { AvisoDeMovimientoPorCambiar } from '../pagos/atender-movimiento-por-cambiar.js';
import type { RepositorioDeDeclaraciones, RepositorioDePagosDeIsr } from '../../puertos/puertos-de-declaraciones.js';

/**
 * Responde al aviso `bancos.movimiento_por_cambiar` de la declaración del IGSS y del ISR retenido: si el movimiento
 * respalda una declaración pagada o un pago de ISR vigente, lo rechaza (se anulan desde Planilla). Con una declaración
 * anulada o sin ninguna, no hace nada.
 */
export class AtenderMovimientoDeDeclaracion {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      declaraciones: Pick<RepositorioDeDeclaraciones, 'delMovimiento'>;
      pagosDeIsr: Pick<RepositorioDePagosDeIsr, 'delMovimiento'>;
    },
  ) {}

  /** @throws MovimientoDePlanilla */
  ejecutar(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { unidadDeTrabajo, declaraciones, pagosDeIsr } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const delIgss = (await declaraciones.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado === 'pagada');
      const delIsr = (await pagosDeIsr.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado === 'vigente');
      if (delIgss || delIsr) throw new MovimientoDePlanilla();
    });
  }
}
