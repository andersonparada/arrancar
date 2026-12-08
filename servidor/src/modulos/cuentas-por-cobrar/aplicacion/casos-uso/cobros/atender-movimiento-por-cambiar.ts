import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MovimientoDeUnCobro } from '../../../dominio/cobros/errores-de-cobros.js';
import type { RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que trae el aviso `bancos.movimiento_por_cambiar`. */
export interface AvisoDeMovimientoPorCambiar {
  movimientoId: string;
  cambio: CambioDeMovimiento;
}

export interface DependenciasDeAtenderMovimiento {
  guardia: GuardiaDeFunciones;
  cobros: RepositorioDeCobros;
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
 * rechaza únicamente eliminarlo, porque el cobro lo sigue citando. Sin cobro no hace nada (idempotente).
 */
export class AtenderMovimientoPorCambiar extends CasoDeUsoConFuncion<AvisoDeMovimientoPorCambiar, void> {
  readonly requisito = exento(
    'Responde a una orden de Bancos sobre un movimiento ya existente: no depende de una función',
  );

  constructor(private readonly dependencias: DependenciasDeAtenderMovimiento) {
    super(dependencias.guardia);
  }

  /** @throws MovimientoDeUnCobro */
  protected async correr(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { cobros } = this.dependencias;
    const delMovimiento = await cobros.delMovimiento(aviso.movimientoId);
    const enEfecto = delMovimiento.find(({ estado }) => estado !== 'anulado');
    const citado = enEfecto ?? (aviso.cambio === 'eliminar' ? delMovimiento[0] : undefined);
    if (citado) throw new MovimientoDeUnCobro(citado.numeroImpreso, VERBO_DEL_CAMBIO[aviso.cambio]);
  }
}
