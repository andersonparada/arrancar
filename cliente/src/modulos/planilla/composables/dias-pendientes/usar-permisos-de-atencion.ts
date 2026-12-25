import { usarSesion } from '@/modulos/core/almacenes/sesion';

export const QUIEN_LO_RESUELVE =
  'Usted puede verlo, pero lo resuelve quien tenga permiso de corregir días anotados y ver montos (por lo general, la administración). Avísele.';

export const OTRA_PERSONA_APRUEBA =
  'Si usted lo atiende, otra persona tendrá que aprobar esta planilla. Si usted es el dueño y la lleva solo, pida a soporte que le permita aprobar lo que usted mismo prepara.';

/** Atender mueve importes: pide, además de editar el día, ver montos. */
export function usarPermisosDeAtencion() {
  const { puede } = usarSesion();
  return {
    atiende: puede('planilla.dias-de-cuadrilla.editar') && puede('planilla.montos.ver'),
    aprueba: puede('planilla.planillas.aprobar'),
  };
}
