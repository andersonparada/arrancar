import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';

/** Los roles que usa el cierre del ejercicio: enlazarlos, cambiarlos o quitarlos queda en la auditoría. */
export const ROLES_DEL_CIERRE: readonly RolDeCuenta[] = [
  'resultado_del_ejercicio',
  'resultados_acumulados',
  'ajustes_de_ejercicios_anteriores',
  'retiros_del_propietario',
  'capital_del_propietario',
];
