import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeCifrasDeLaLey } from './composicion/cifras.js';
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
    // generador: permisos
  ],
  rutas: rutasDelModulo([
    rutasDeCifrasDeLaLey(),
    // generador: rutas
  ]),
};
