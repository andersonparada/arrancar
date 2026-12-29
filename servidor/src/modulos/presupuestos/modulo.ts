import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeOrigenes } from './composicion/origenes.js';
import { PERMISOS_DE_PRESUPUESTOS } from './permisos.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { rutasDeRubros } from './composicion/rubros.js';
// generador: importaciones

/** Presupuesto por rubro y mes. Ver `docs/modulos/presupuestos.md`. */
export const moduloPresupuestos: DefinicionModulo = {
  clave: 'presupuestos',
  nombre: 'Presupuestos',
  descripcion: 'Presupuesto por rubro y mes, contra lo gastado',
  dependeDe: [],
  usaTablasDe: ['contabilidad', 'libro-de-compras'],
  permisosDeSoporte,
  permisos: [
    ...PERMISOS_DE_PRESUPUESTOS,
    // generador: permisos
  ],
  rutas: rutasDelModulo([
    rutasDeOrigenes(),
    rutasDeRubros(),
    // generador: rutas
  ]),
};
