import type { DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';
import { PERMISO_DE_VER_ESPERADO } from './dominio/reglas-de-arqueos.js';

/** El cierre, la reapertura y la anulación de un arqueo guardan lo esperado: con el arqueo ciego no lo ve cualquiera. */
export const RECURSOS_SENSIBLES_DE_VENTAS: readonly DefinicionRecursoSensible[] = [
  { recurso: 'cuentas-por-cobrar.turnos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
  { recurso: 'cuentas-por-cobrar.arqueos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
];
