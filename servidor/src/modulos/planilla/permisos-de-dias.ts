import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de El día de la cuadrilla (`diseno-dia-de-la-cuadrilla.md` §12.3). */
export const permisosDeDias: DefinicionPermiso[] = [
  { clave: 'planilla.dias-de-cuadrilla.ver', descripcion: 'Ver los días anotados de las cuadrillas' },
  {
    clave: 'planilla.dias-de-cuadrilla.crear',
    descripcion: 'Anotar el día de una cuadrilla (crea la labor y lo que se paga a cada persona)',
  },
  { clave: 'planilla.dias-de-cuadrilla.editar', descripcion: 'Corregir días anotados y atender lo pendiente' },
  { clave: 'planilla.dias-de-cuadrilla.anular', descripcion: 'Anular días anotados' },
];
