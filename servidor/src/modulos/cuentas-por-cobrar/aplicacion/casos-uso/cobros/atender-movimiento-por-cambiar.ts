import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MovimientoDeUnCobro } from '../../../dominio/cobros/errores-de-cobros.js';
import { MovimientoDeUnaDevolucion } from '../../../dominio/errores-de-saldos.js';
import { MovimientoDeUnDeposito, MovimientoDeUnDepositoDeCaja } from '../../../dominio/cobros/errores-de-depositos.js';
import type { RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeDevoluciones } from '../../puertos/puertos-de-devoluciones.js';
import type { LecturaDeNotasParaLigar } from '../../puertos/puertos-de-deposito-de-caja.js';
import type { RepositorioDeDepositosDeEfectivo } from '../../puertos/puertos-de-depositos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que trae el aviso `bancos.movimiento_por_cambiar`. */
export interface AvisoDeMovimientoPorCambiar {
  movimientoId: string;
  cambio: CambioDeMovimiento;
}

export interface DependenciasDeAtenderMovimiento {
  guardia: GuardiaDeFunciones;
  cobros: RepositorioDeCobros;
  depositos: RepositorioDeDepositosDeEfectivo;
  devoluciones: Pick<RepositorioDeDevoluciones, 'delMovimiento'>;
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
 * eliminar, reclasificar, desmarcar y también anular, mientras el cobro siga vigente; se anula desde Ventas y cobros); si solo hay cobros anulados,
 * rechaza únicamente eliminarlo, porque el cobro lo sigue citando. Lo mismo vale para la nota de un depósito de efectivo
 * (se anula desde Ventas y cobros). La nota que confirmó el depósito de un turno no cambia nunca. Sin cobro ni depósito no hace nada (idempotente).
 */
export class AtenderMovimientoPorCambiar extends CasoDeUsoConFuncion<AvisoDeMovimientoPorCambiar, void> {
  readonly requisito = exento(
    'Responde a una orden de Bancos sobre un movimiento ya existente: no depende de una función',
  );

  constructor(private readonly dependencias: DependenciasDeAtenderMovimiento) {
    super(dependencias.guardia);
  }

  /** @throws MovimientoDeUnCobro */
  protected async correr(_operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { cobros, depositos, depositosDeCaja } = this.dependencias;
    const [deCaja] = await depositosDeCaja.depositosQueLoUsan(aviso.movimientoId);
    if (deCaja !== undefined) throw new MovimientoDeUnDepositoDeCaja(deCaja, VERBO_DEL_CAMBIO[aviso.cambio]);
    const deDepositos = await depositos.delMovimiento(aviso.movimientoId);
    const depositoCitado = deDepositos.find(({ estado }) => estado === 'vigente' || aviso.cambio === 'eliminar');
    if (depositoCitado) throw new MovimientoDeUnDeposito(VERBO_DEL_CAMBIO[aviso.cambio]);
    await this.exigirSinDevolucion(aviso);
    const delMovimiento = await cobros.delMovimiento(aviso.movimientoId);
    const enEfecto = delMovimiento.find(({ estado }) => estado !== 'anulado');
    const citado = enEfecto ?? (aviso.cambio === 'eliminar' ? delMovimiento[0] : undefined);
    if (citado) throw new MovimientoDeUnCobro(citado.numeroImpreso, VERBO_DEL_CAMBIO[aviso.cambio]);
  }

  private async exigirSinDevolucion({ movimientoId, cambio }: AvisoDeMovimientoPorCambiar): Promise<void> {
    const deDevoluciones = await this.dependencias.devoluciones.delMovimiento(movimientoId);
    const citada = deDevoluciones.find(({ estado }) => estado === 'vigente' || cambio === 'eliminar');
    if (citada) throw new MovimientoDeUnaDevolucion(VERBO_DEL_CAMBIO[cambio]);
  }
}
