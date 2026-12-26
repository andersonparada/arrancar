import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de El día de la cuadrilla (`diseno-dia-de-la-cuadrilla.md` §12.3). */
const deLosDias: DefinicionPermiso[] = [
  { clave: 'planilla.dias-de-cuadrilla.ver', descripcion: 'Ver los días anotados de las cuadrillas' },
  {
    clave: 'planilla.dias-de-cuadrilla.crear',
    descripcion: 'Anotar el día de una cuadrilla (crea la labor y lo que se paga a cada persona)',
  },
  { clave: 'planilla.dias-de-cuadrilla.editar', descripcion: 'Corregir días anotados y atender lo pendiente' },
  { clave: 'planilla.dias-de-cuadrilla.anular', descripcion: 'Anular días anotados' },
];

/** El horario corto de la empresa y de cada cuadrilla: quien lo fija es «la oficina». */
const permisosDeHorarios: DefinicionPermiso[] = [
  { clave: 'planilla.horarios-cortos.ver', descripcion: 'Ver los horarios cortos (p. ej. el sábado de medio día)' },
  { clave: 'planilla.horarios-cortos.crear', descripcion: 'Fijar el horario corto de la empresa o de una cuadrilla' },
  { clave: 'planilla.horarios-cortos.anular', descripcion: 'Anular horarios cortos' },
];

export const permisosDeDias: DefinicionPermiso[] = [...deLosDias, ...permisosDeHorarios];
