import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de los reportes de §13 (PL-12). Ver una lista no da derecho a llevársela entera: exportar es aparte. */
export const PERMISOS_DE_REPORTES: DefinicionPermiso[] = [
  {
    clave: 'planilla.reportes.ver',
    descripcion: 'Ver los reportes de la planilla (también pide ver montos)',
  },
  {
    clave: 'planilla.reportes.exportar',
    descripcion:
      'Exportar los reportes de la planilla a Excel (también pide ver montos; el libro de salarios y el resumen del IGSS piden además ver trabajadores y quedan en el rastro)',
  },
];
