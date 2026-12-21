import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos del Excel de pagos de aguinaldo y Bono 14 como novedades (PL-NX, `diseno-planilla.md` §26.7). */
export const permisosDeNovedadesEnExcel: DefinicionPermiso[] = [
  {
    clave: 'planilla.novedades.importar',
    descripcion: 'Importar pagos de aguinaldo y Bono 14 como novedades desde Excel (también pide ver montos)',
  },
  {
    clave: 'planilla.novedades.exportar',
    descripcion: 'Exportar los pagos de aguinaldo y Bono 14 a Excel (también pide ver montos)',
  },
];
