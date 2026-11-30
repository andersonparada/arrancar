import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PagoSustitutoLigadoADecision } from '../../../dominio/errores-de-cheques-anulados.js';
import type { AvisoDeMovimientoPorCambiar } from '../pagos/atender-movimiento-por-cambiar.js';
import type { DependenciasDeLaBandeja } from './dependencias-de-la-bandeja.js';

/**
 * Responde al aviso `bancos.movimiento_por_cambiar` cuando el movimiento es el pago sustituto de una decisión vigente de la
 * bandeja (diseño CP-AP §2.5): Bancos no lo anula, corrige ni elimina mientras la decisión exista; primero se deshace. Cualquier
 * otro movimiento pasa sin tocarse (el de los pagos lo atiende `AtenderMovimientoPorCambiar`).
 */
export class AtenderCambioDelPagoSustituto {
  constructor(private readonly dependencias: Pick<DependenciasDeLaBandeja, 'unidadDeTrabajo' | 'decisiones'>) {}

  /** @throws PagoSustitutoLigadoADecision */
  ejecutar(operador: Operador, aviso: AvisoDeMovimientoPorCambiar): Promise<void> {
    const { unidadDeTrabajo, decisiones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (await decisiones.vigenteDelPagoSustituto(aviso.movimientoId)) throw new PagoSustitutoLigadoADecision();
    });
  }
}
