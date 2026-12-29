import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeOrigenes } from './composicion/origenes.js';
import { rutasDeRenglones } from './composicion/renglones.js';
import { configuracionDePresupuestos } from './configuracion.js';
import { PERMISOS_DE_PRESUPUESTOS } from './permisos.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
import { rutasDeRubros } from './composicion/rubros.js';
import { rutasDePresupuestos } from './composicion/presupuestos.js';
import { rutasDeDinero } from './composicion/dinero.js';
// generador: importaciones

/** Presupuesto por rubro y mes. Ver `docs/modulos/presupuestos.md`. */
export const moduloPresupuestos: DefinicionModulo = {
  clave: 'presupuestos',
  nombre: 'Presupuestos',
  descripcion: 'Presupuesto por rubro y mes, contra lo gastado',
  dependeDe: [],
  usaTablasDe: ['contabilidad', 'libro-de-compras'],
  permisosDeSoporte,
  recursosSensibles: [
    { recurso: 'presupuestos.presupuestos', permisoParaVer: 'presupuestos.presupuestos.ver' },
    { recurso: 'presupuestos.renglones', permisoParaVer: 'presupuestos.presupuestos.ver' },
    { recurso: 'presupuestos.dinero', permisoParaVer: 'presupuestos.dinero.ver' },
  ],
  permisos: [
    ...PERMISOS_DE_PRESUPUESTOS,
    // generador: permisos
  ],
  configuracion: configuracionDePresupuestos,
  rutas: rutasDelModulo([
    rutasDeOrigenes(),
    rutasDeRubros(),
    rutasDeRenglones(),
    rutasDePresupuestos(),
    rutasDeDinero(),
    // generador: rutas
  ]),
};
