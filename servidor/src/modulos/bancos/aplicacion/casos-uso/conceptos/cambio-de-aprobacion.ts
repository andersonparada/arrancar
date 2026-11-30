import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';

/** Quién registra o edita el concepto, para lo que solo decide quien aprueba. */
export interface OpcionesDeConcepto {
  /** El operador tiene `bancos.solicitudes.aprobar`: quien controla las excepciones es quien aprueba (Q-A9). */
  puedeAprobar?: boolean;
}

/** @throws AccesoDenegado si cambia si el concepto pide aprobación sin poder aprobar solicitudes. */
export function exigirQuienAprueba(cambia: boolean, { puedeAprobar = false }: OpcionesDeConcepto): void {
  if (cambia && !puedeAprobar) {
    throw new AccesoDenegado('Decidir si un concepto pide aprobación exige el permiso de aprobar solicitudes.');
  }
}
