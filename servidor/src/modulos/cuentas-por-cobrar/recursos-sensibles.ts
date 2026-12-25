import type { DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';
import { RECURSO_DE_DEPOSITOS } from './aplicacion/apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { PERMISO_DE_VER_SALDOS } from './aplicacion/apoyo/depositos-de-efectivo/recorte-de-saldos.js';
import { PERMISO_DE_VER_ESPERADO } from './dominio/reglas-de-arqueos.js';

/**
 * El cierre, la reapertura y la anulación de un arqueo guardan lo esperado: con el arqueo ciego no lo ve cualquiera. El
 * depósito guarda lo que había sin recibo y cuánto se pasó de lo guardado: son saldos.
 */
export const RECURSOS_SENSIBLES_DE_VENTAS: readonly DefinicionRecursoSensible[] = [
  { recurso: 'cuentas-por-cobrar.turnos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
  { recurso: 'cuentas-por-cobrar.arqueos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
  { recurso: RECURSO_DE_DEPOSITOS, permisoParaVer: PERMISO_DE_VER_SALDOS },
];
