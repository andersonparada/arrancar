import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeCifrasDeLaLey } from './composicion/cifras.js';
import { rutasDeConceptos } from './composicion/conceptos.js';
import { rutasDeDatosPatronalesDeLaEmpresa } from './composicion/datos-patronales.js';
import { rutasDeFiestasLocales } from './composicion/fiestas-locales.js';
import { rutasDePuestos } from './composicion/puestos.js';
// generador: importaciones

/**
 * Sueldos, jornales, IGSS y prestaciones de los trabajadores de la empresa. Ver `docs/modulos/diseno-planilla.md`.
 * `usaTablasDe` suma `cultivos` y `ganaderia` cuando esos módulos existan (PL-11 y PL-GA).
 */
export const moduloPlanilla: DefinicionModulo = {
  clave: 'planilla',
  nombre: 'Planilla',
  descripcion: 'Sueldos, jornales, IGSS y prestaciones de los trabajadores de la empresa',
  dependeDe: ['terceros'],
  usaTablasDe: ['bancos'],
  permisos: [
    { clave: 'planilla.parametros.ver', descripcion: 'Ver las cifras de la ley que usa la planilla' },
    {
      clave: 'planilla.parametros.gestionar',
      descripcion: 'Cargar las cifras de la ley (tasas, salarios mínimos, escala de suspensión y asuetos) (Soporte)',
      soloSuperacceso: true,
    },
    {
      clave: 'planilla.datos-patronales.ver',
      descripcion: 'Ver los datos patronales (IGSS, INTECAP, libro de salarios)',
    },
    { clave: 'planilla.datos-patronales.editar', descripcion: 'Cambiar los datos patronales' },
    { clave: 'planilla.conceptos.ver', descripcion: 'Ver los conceptos de la planilla' },
    { clave: 'planilla.conceptos.crear', descripcion: 'Crear conceptos de la planilla' },
    { clave: 'planilla.conceptos.editar', descripcion: 'Editar, inactivar y reactivar conceptos de la planilla' },
    { clave: 'planilla.conceptos.eliminar', descripcion: 'Eliminar conceptos de la planilla' },
    { clave: 'planilla.conceptos.importar', descripcion: 'Importar conceptos de la planilla desde Excel' },
    { clave: 'planilla.conceptos.exportar', descripcion: 'Exportar conceptos de la planilla a Excel' },
    {
      clave: 'planilla.conceptos.ajustar-afectaciones',
      descripcion: 'Ajustar a mano lo que afecta un concepto (IGSS, ISR, prestaciones), con su motivo',
    },
    { clave: 'planilla.fiestas-locales.ver', descripcion: 'Ver fiestas locales' },
    { clave: 'planilla.fiestas-locales.crear', descripcion: 'Registrar fiestas locales' },
    { clave: 'planilla.fiestas-locales.editar', descripcion: 'Editar, inactivar y reactivar fiestas locales' },
    { clave: 'planilla.fiestas-locales.eliminar', descripcion: 'Eliminar fiestas locales' },
    { clave: 'planilla.fiestas-locales.importar', descripcion: 'Importar fiestas locales desde Excel' },
    { clave: 'planilla.fiestas-locales.exportar', descripcion: 'Exportar fiestas locales a Excel' },
    {
      clave: 'planilla.montos.ver',
      descripcion: 'Ver y escribir salarios, valores y demás montos de la planilla (sin él salen en blanco)',
    },
    { clave: 'planilla.puestos.ver', descripcion: 'Ver los puestos' },
    { clave: 'planilla.puestos.crear', descripcion: 'Registrar puestos' },
    { clave: 'planilla.puestos.editar', descripcion: 'Editar, inactivar y reactivar puestos' },
    { clave: 'planilla.puestos.eliminar', descripcion: 'Eliminar puestos que ninguna condición usa' },
    { clave: 'planilla.puestos.importar', descripcion: 'Importar puestos desde Excel (también pide ver montos)' },
    { clave: 'planilla.puestos.exportar', descripcion: 'Exportar puestos a Excel (también pide ver montos)' },
    // generador: permisos
  ],
  recursosSensibles: [{ recurso: 'planilla.puestos', permisoParaVer: 'planilla.montos.ver' }],
  rutas: rutasDelModulo([
    rutasDeCifrasDeLaLey(),
    rutasDeDatosPatronalesDeLaEmpresa(),
    rutasDeConceptos(),
    rutasDeFiestasLocales(),
    rutasDePuestos(),
    // generador: rutas
  ]),
};
