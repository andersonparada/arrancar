import type { DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';
import { RECURSO_DE_DEPOSITOS } from './aplicacion/apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { PERMISO_DE_VER_SALDOS } from './aplicacion/apoyo/depositos-de-efectivo/recorte-de-saldos.js';
import { RECURSO_DE_ENTRADAS } from './aplicacion/apoyo/compras/dependencias-de-entradas.js';
import { RECURSO_DE_SALIDAS } from './aplicacion/apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { PERMISO_DE_VER_ESPERADO } from './dominio/reglas-de-arqueos.js';

/**
 * El cierre, la reapertura y la anulación de un arqueo guardan lo esperado: con el arqueo ciego no lo ve cualquiera. El
 * depósito guarda lo que había sin recibo y cuánto se pasó de lo guardado: son saldos. El conteo
 * del dinero guardado y su ajuste dicen lo que se esperaba. La salida dice cuánto, a quién se entregó y a qué cuenta.
 */
export const RECURSOS_SENSIBLES_DE_VENTAS: readonly DefinicionRecursoSensible[] = [
  { recurso: 'cuentas-por-cobrar.turnos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
  { recurso: 'cuentas-por-cobrar.arqueos', permisoParaVer: PERMISO_DE_VER_ESPERADO },
  { recurso: RECURSO_DE_DEPOSITOS, permisoParaVer: PERMISO_DE_VER_SALDOS },
  { recurso: 'cuentas-por-cobrar.conteos-de-valores', permisoParaVer: PERMISO_DE_VER_SALDOS },
  { recurso: 'cuentas-por-cobrar.ajustes-de-conteo', permisoParaVer: PERMISO_DE_VER_SALDOS },
  { recurso: RECURSO_DE_SALIDAS, permisoParaVer: 'cuentas-por-cobrar.salidas-de-valores.ver' },
  { recurso: RECURSO_DE_ENTRADAS, permisoParaVer: 'cuentas-por-cobrar.salidas-de-valores.ver' },
];
