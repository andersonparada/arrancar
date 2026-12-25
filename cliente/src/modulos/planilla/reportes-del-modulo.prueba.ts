import { describe, expect, it } from 'vitest';
import { resolverAcceso, type SesionParaAcceso } from '@/modulos/core/acceso/reglas-de-acceso';
import { construirMenu } from '@/modulos/core/menu/construir-menu';
import { moduloPlanilla } from './modulo';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';

const RUTA = '/planilla/reportes/planilla-del-periodo';
const TODOS = ['planilla.planillas.ver', 'planilla.montos.ver', 'planilla.reportes.ver'];

/** Si con esos permisos «Planilla del período» sale en el menú y si la dirección se deja abrir. */
function ofrecida(permisos: string[]) {
  const puede = (permiso: string) => permisos.includes(permiso);
  const modulos = [{ ...moduloPlanilla, menu: [{ ...moduloPlanilla.menu![0]!, entradas: ENTRADAS_DE_REPORTES }] }];
  const menu = construirMenu(modulos, { moduloActivo: () => true, puede, esSuperacceso: false });
  const sesion: SesionParaAcceso = {
    autenticado: true,
    esSuperacceso: false,
    empresa: { id: 'e1' },
    puede,
    moduloActivo: () => true,
  };
  const { meta } = RUTAS_DE_REPORTES.find(({ path }) => path === RUTA)!;
  return {
    menu: JSON.stringify(menu).includes(RUTA),
    ruta: resolverAcceso({ meta: meta!, name: 'reporte', fullPath: RUTA }, sesion) === true,
  };
}

describe('menú de «Planilla del período»', () => {
  it('se ofrece con los tres permisos', () => {
    expect(ofrecida(TODOS)).toEqual({ menu: true, ruta: true });
  });

  it('sin ver reportes o sin ver montos no se ofrece ni se abre', () => {
    for (const falta of ['planilla.reportes.ver', 'planilla.montos.ver'])
      expect(ofrecida(TODOS.filter((permiso) => permiso !== falta))).toEqual({ menu: false, ruta: false });
  });
});
