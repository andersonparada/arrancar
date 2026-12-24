import { AccesoDenegado, SuperaccesoNoOpera } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';

/** Quién registra o edita el concepto, para lo que solo decide quien aprueba. */
export interface OpcionesDeConcepto {
  /** El operador tiene `bancos.solicitudes.aprobar`: quien controla las excepciones es quien aprueba (Q-A9). */
  puedeAprobar?: boolean;
}

/**
 * @throws SuperaccesoNoOpera si es soporte quien cambia si el concepto pide aprobación (SOP-1).
 * @throws AccesoDenegado si lo cambia alguien que no puede aprobar solicitudes.
 */
export function exigirQuienAprueba(
  cambia: boolean,
  { esSuperacceso }: Pick<Operador, 'esSuperacceso'>,
  { puedeAprobar = false }: OpcionesDeConcepto,
): void {
  if (!cambia) return;
  if (esSuperacceso) {
    throw new SuperaccesoNoOpera('Decidir si un concepto pide aprobación le toca a un usuario de la empresa.');
  }
  if (!puedeAprobar) {
    throw new AccesoDenegado('Decidir si un concepto pide aprobación exige el permiso de aprobar solicitudes.');
  }
}
