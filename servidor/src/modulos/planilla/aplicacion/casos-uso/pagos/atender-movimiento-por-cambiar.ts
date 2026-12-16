import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MovimientoDeAnticipo } from '../../../dominio/errores-de-descuento.js';
import { MovimientoDePlanilla } from '../../../dominio/pagos/errores-de-pago.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { RepositorioDePagos, RepositorioDeRetiros } from '../../puertos/puertos-de-pagos.js';

/** Lo que trae el aviso `bancos.movimiento_por_cambiar` y a Planilla le interesa. */
export interface AvisoDeMovimientoPorCambiar {
  movimientoId: string;
  cambio: CambioDeMovimiento;
}

/**
 * Responde al aviso `bancos.movimiento_por_cambiar`, que llega dentro de la transacción de Bancos antes de que cambie
 * nada. Si el movimiento respalda un pago vigente o un retiro (o el depósito de su sobrante) no anulado, o el pago de un anticipo no anulado, lo rechaza:
 * se anula desde Planilla, que ordena a Bancos la anulación sin volver a avisar. Sin pagos ni retiros no hace nada.
 */
export class AtenderMovimientoPorCambiar {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      pagos: Pick<RepositorioDePagos, 'delMovimiento'>;
      retiros: Pick<RepositorioDeRetiros, 'delMovimiento'>;
      descuentos: Pick<ConsultasDeDescuentos, 'delMovimiento'>;
    },
  ) {}

  /** @throws MovimientoDePlanilla */
  ejecutar(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { unidadDeTrabajo, pagos, retiros, descuentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const delPago = (await pagos.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado === 'vigente');
      const delRetiro = (await retiros.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado !== 'anulado');
      if (delPago || delRetiro) throw new MovimientoDePlanilla();
      const delAnticipo = (await descuentos.delMovimiento(aviso.movimientoId)).some(
        ({ estado }) => estado !== 'anulado',
      );
      if (delAnticipo) throw new MovimientoDeAnticipo();
    });
  }
}
