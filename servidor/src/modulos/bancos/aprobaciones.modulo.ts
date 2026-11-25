import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Los permisos de las aprobaciones de cheques, notas de débito y transferencias
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §7). Solicitar y cancelar usan los permisos de la
 * acción (`bancos.cheques.emitir`, `bancos.notas.crear`, `bancos.transferencias.crear`).
 */
export const permisosDeAprobaciones: readonly DefinicionPermiso[] = [
  { clave: 'bancos.solicitudes.ver', descripcion: 'Ver la bandeja, la ficha y el reporte de solicitudes' },
  {
    clave: 'bancos.solicitudes.aprobar',
    descripcion: 'Aprobar y rechazar solicitudes, y decidir qué conceptos de nota de débito piden aprobación',
  },
  {
    clave: 'bancos.solicitudes.registrar-referencia',
    descripcion: 'Registrar la referencia del banco de las notas y transferencias aprobadas',
  },
  { clave: 'bancos.solicitudes.exportar', descripcion: 'Exportar el reporte de solicitudes a Excel' },
];
