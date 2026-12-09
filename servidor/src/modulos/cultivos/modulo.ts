import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeRubros } from './composicion/rubros.js';
import { rutasDeTiposDeLabor } from './composicion/tipos-de-labor.js';
import { rutasDeDestinos } from './composicion/destinos.js';
import { rutasDeJornaleros } from './composicion/jornaleros.js';
import { rutasDeCultivos } from './composicion/cultivos.js';
import { rutasDeDatosDeInsumos } from './composicion/datos-de-insumos.js';
import { rutasDeProductosDeCultivo } from './composicion/productos-de-cultivo.js';
import { rutasDeVariedades } from './composicion/variedades.js';
import { configuracionDeCultivos } from './configuracion.js';
// generador: importaciones

/** Siembras, ciclos, labores, cosechas y costos por cultivo Ver `docs/modulos/cultivos.md`. */
export const moduloCultivos: DefinicionModulo = {
  clave: 'cultivos',
  nombre: 'Cultivos',
  descripcion: 'Siembras, ciclos, labores, cosechas y costos por cultivo',
  dependeDe: ['parcelas', 'inventarios'],
  usaTablasDe: ['libro-de-compras', 'bancos', 'activos-fijos', 'cuentas-por-cobrar'],
  permisos: [
    { clave: 'cultivos.rubros.ver', descripcion: 'Ver rubros' },
    { clave: 'cultivos.rubros.crear', descripcion: 'Registrar rubros' },
    { clave: 'cultivos.rubros.editar', descripcion: 'Editar, inactivar y reactivar rubros' },
    { clave: 'cultivos.rubros.importar', descripcion: 'Importar rubros desde Excel' },
    { clave: 'cultivos.rubros.exportar', descripcion: 'Exportar rubros a Excel' },
    { clave: 'cultivos.tipos-de-labor.ver', descripcion: 'Ver tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.crear', descripcion: 'Registrar tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.editar', descripcion: 'Editar, inactivar y reactivar tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.importar', descripcion: 'Importar tipos de labor desde Excel' },
    { clave: 'cultivos.tipos-de-labor.exportar', descripcion: 'Exportar tipos de labor a Excel' },
    { clave: 'cultivos.destinos.ver', descripcion: 'Ver destinos' },
    { clave: 'cultivos.destinos.crear', descripcion: 'Registrar destinos' },
    { clave: 'cultivos.destinos.editar', descripcion: 'Editar, inactivar y reactivar destinos' },
    { clave: 'cultivos.destinos.importar', descripcion: 'Importar destinos desde Excel' },
    { clave: 'cultivos.destinos.exportar', descripcion: 'Exportar destinos a Excel' },
    { clave: 'cultivos.jornaleros.ver', descripcion: 'Ver jornaleros' },
    { clave: 'cultivos.jornaleros.crear', descripcion: 'Registrar jornaleros' },
    { clave: 'cultivos.jornaleros.editar', descripcion: 'Editar, inactivar y reactivar jornaleros' },
    { clave: 'cultivos.jornaleros.importar', descripcion: 'Importar jornaleros desde Excel' },
    { clave: 'cultivos.jornaleros.exportar', descripcion: 'Exportar jornaleros a Excel' },
    { clave: 'cultivos.cultivos.ver', descripcion: 'Ver cultivos' },
    { clave: 'cultivos.cultivos.crear', descripcion: 'Registrar cultivos' },
    { clave: 'cultivos.cultivos.editar', descripcion: 'Editar, inactivar y reactivar cultivos' },
    { clave: 'cultivos.cultivos.importar', descripcion: 'Importar cultivos desde Excel' },
    { clave: 'cultivos.cultivos.exportar', descripcion: 'Exportar cultivos a Excel' },
    { clave: 'cultivos.datos-de-insumos.ver', descripcion: 'Ver los datos de insumos (carencia, registro y dosis)' },
    { clave: 'cultivos.datos-de-insumos.editar', descripcion: 'Registrar y corregir los datos de insumos' },
    { clave: 'cultivos.datos-de-insumos.importar', descripcion: 'Importar datos de insumos desde Excel' },
    { clave: 'cultivos.datos-de-insumos.exportar', descripcion: 'Exportar datos de insumos a Excel' },
    // generador: permisos
  ],
  configuracion: configuracionDeCultivos,
  rutas: rutasDelModulo([
    rutasDeRubros(),
    rutasDeTiposDeLabor(),
    rutasDeDestinos(),
    rutasDeJornaleros(),
    rutasDeCultivos(),
    rutasDeVariedades(),
    rutasDeProductosDeCultivo(),
    rutasDeDatosDeInsumos(),
    // generador: rutas
  ]),
};
