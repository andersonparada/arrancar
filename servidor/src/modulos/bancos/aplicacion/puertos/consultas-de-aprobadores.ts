import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Quiénes pueden aprobar en la empresa (aviso A-9: la solicitud puede quedarse sin quien la apruebe). */
export interface ConsultasDeAprobadores {
  /**
   * Cuántos usuarios activos de la empresa tienen `bancos.solicitudes.aprobar` (por rol, por acceso total o directo),
   * sin contar al operador (el solicitante) ni al superacceso, que nunca aprueba.
   */
  contarQuePuedenAprobar(operador: Operador): Promise<number>;
}
