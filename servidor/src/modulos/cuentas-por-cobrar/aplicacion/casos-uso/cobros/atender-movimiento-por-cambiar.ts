import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MovimientoDeUnCobro } from '../../../dominio/cobros/errores-de-cobros.js';
import { MovimientoDeUnDeposito, MovimientoDeUnDepositoDeCaja } from '../../../dominio/cobros/errores-de-depositos.js';
import type { RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { LecturaDeNotasParaLigar } from '../../puertos/puertos-de-deposito-de-caja.js';
import type { RepositorioDeDepositosDeEfectivo } from '../../puertos/puertos-de-depositos.js';

/** Lo que trae el aviso `bancos.movimiento_por_cambiar`. */
export interface AvisoDeMovimientoPorCambiar {
  movimientoId: string;
  cambio: CambioDeMovimiento;
}

export interface DependenciasDeAtenderMovimiento {
  unidadDeTrabajo: UnidadDeTrabajo;
  cobros: RepositorioDeCobros;
  depositos: RepositorioDeDepositosDeEfectivo;
  /** Los depósitos de caja confirmados con una nota de Bancos. */
  depositosDeCaja: Pick<LecturaDeNotasParaLigar, 'depositosQueLoUsan'>;
}

const VERBO_DEL_CAMBIO: Record<CambioDeMovimiento, string> = {
  anular: 'anular',
  eliminar: 'eliminar',
  blanquear: 'blanquear',
  corregir: 'corregir',
  reclasificar: 'reclasificar',
  desmarcar: 'desmarcar',
};

/**
 * Responde al aviso `bancos.movimiento_por_cambiar`, que llega dentro de la transacción de Bancos antes de que cambie
 * nada. Si el movimiento es el depósito o la nota de un cobro vigente o rechazado, rechaza todo cambio (corregir,
 * eliminar, reclasificar, desmarcar y también anular, mientras no exista anular cobros); si solo hay cobros anulados,
 * rechaza únicamente eliminarlo, porque el cobro lo sigue citando. Lo mismo vale para la nota de un depósito de efectivo
 * (se anula desde Ventas y cobros). La nota que confirmó el depósito de un turno no cambia nunca. Sin cobro ni depósito no hace nada (idempotente).
 */
export class AtenderMovimientoPorCambiar {
  constructor(private readonly dependencias: DependenciasDeAtenderMovimiento) {}

  /** @throws MovimientoDeUnCobro */
  ejecutar(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { unidadDeTrabajo, cobros, depositos, depositosDeCaja } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [deCaja] = await depositosDeCaja.depositosQueLoUsan(aviso.movimientoId);
      if (deCaja !== undefined) throw new MovimientoDeUnDepositoDeCaja(deCaja, VERBO_DEL_CAMBIO[aviso.cambio]);
      const deDepositos = await depositos.delMovimiento(aviso.movimientoId);
      const depositoCitado = deDepositos.find(({ estado }) => estado === 'vigente' || aviso.cambio === 'eliminar');
      if (depositoCitado) throw new MovimientoDeUnDeposito(VERBO_DEL_CAMBIO[aviso.cambio]);
      const delMovimiento = await cobros.delMovimiento(aviso.movimientoId);
      const enEfecto = delMovimiento.find(({ estado }) => estado !== 'anulado');
      const citado = enEfecto ?? (aviso.cambio === 'eliminar' ? delMovimiento[0] : undefined);
      if (citado) throw new MovimientoDeUnCobro(citado.numeroImpreso, VERBO_DEL_CAMBIO[aviso.cambio]);
    });
  }
}
