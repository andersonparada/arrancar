import type { RepositorioDePagosDeRetenciones } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MovimientoDeAbonoOReintegro, MovimientoDeAnticipo } from '../../../dominio/errores-de-entrega.js';
import { MovimientoDePlanilla } from '../../../dominio/pagos/errores-de-pago.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { RepositorioDeAbonos } from '../../puertos/puertos-de-abonos.js';
import type { RepositorioDePagos, RepositorioDeRetiros } from '../../puertos/puertos-de-pagos.js';

/** Lo que trae el aviso `bancos.movimiento_por_cambiar` y a Planilla le interesa. */
export interface AvisoDeMovimientoPorCambiar {
  movimientoId: string;
  cambio: CambioDeMovimiento;
}

/**
 * Responde al aviso `bancos.movimiento_por_cambiar`, que llega dentro de la transacción de Bancos antes de que cambie
 * nada. Si el movimiento respalda un pago vigente o un retiro (o el depósito de su sobrante) no anulado, el pago de un anticipo no anulado, un abono o reintegro vigente o un pago de retenciones vigente, lo rechaza:
 * se anula desde Planilla, que ordena a Bancos la anulación sin volver a avisar. Sin pagos ni retiros no hace nada.
 */
export class AtenderMovimientoPorCambiar {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      pagos: Pick<RepositorioDePagos, 'delMovimiento'>;
      retiros: Pick<RepositorioDeRetiros, 'delMovimiento'>;
      descuentos: Pick<ConsultasDeDescuentos, 'delMovimiento'>;
      abonos: Pick<RepositorioDeAbonos, 'respaldaAlguno'>;
      retenciones: Pick<RepositorioDePagosDeRetenciones, 'respaldaAlguno'>;
    },
  ) {}

  /** @throws MovimientoDePlanilla, MovimientoDeAnticipo o MovimientoDeAbonoOReintegro */
  ejecutar(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { unidadDeTrabajo, pagos, retiros, descuentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const delPago = (await pagos.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado === 'vigente');
      const delRetiro = (await retiros.delMovimiento(aviso.movimientoId)).some(({ estado }) => estado !== 'anulado');
      const deRetencion = await this.dependencias.retenciones.respaldaAlguno(aviso.movimientoId);
      if (delPago || delRetiro || deRetencion) throw new MovimientoDePlanilla();
      const delAnticipo = (await descuentos.delMovimiento(aviso.movimientoId)).some(
        ({ estado }) => estado !== 'anulado',
      );
      if (delAnticipo) throw new MovimientoDeAnticipo();
      if (await this.dependencias.abonos.respaldaAlguno(aviso.movimientoId)) throw new MovimientoDeAbonoOReintegro();
    });
  }
}
