import { describe, expect, it } from 'vitest';
import { modulosCliente } from '@/modulos/indice';
import type { EntradaMenu } from '../tipos';
import { accesosDeInicio, MAXIMO_DE_TARJETAS } from './accesos-de-inicio';
import { construirMenu, type FiltroMenu } from './construir-menu';

const filtro = (cambios: Partial<FiltroMenu> = {}): FiltroMenu => ({
  moduloActivo: () => true,
  puede: () => true,
  funcionEncendida: () => true,
  esSuperacceso: false,
  ...cambios,
});

const inicio = (f: FiltroMenu) => accesosDeInicio(modulosCliente, f);
const rutas = (f: FiltroMenu) => inicio(f).tarjetas.map((acceso) => acceso.entrada.ruta);

const conModulos = (...claves: string[]) =>
  filtro({ moduloActivo: (clave) => ['core', 'empresas', ...claves].includes(clave) });

describe('tarjetas de Inicio', () => {
  it('con todo encendido son 10, con la primera pantalla de cada módulo en orden de uso diario', () => {
    expect(rutas(filtro())).toEqual([
      '/planilla/dia',
      '/cultivos/ciclos',
      '/ganaderia/hato',
      '/ventas-y-cobros/mostrador',
      '/inventarios/existencias',
      '/libro-de-compras/documentos',
      '/libro-de-ventas/libro',
      '/cuentas-por-pagar/documentos',
      '/bancos/cuentas-bancarias',
      '/contabilidad/partidas',
    ]);
    expect(MAXIMO_DE_TARJETAS).toBe(10);
  });

  it('si sobran lugares entra la segunda de cada módulo, nunca una tercera', () => {
    expect(rutas(conModulos('planilla', 'cuentas-por-cobrar'))).toEqual([
      '/planilla/dia',
      '/planilla/planillas',
      '/ventas-y-cobros/mostrador',
      '/cuentas-por-cobrar/documentos',
      '/empresas',
      '/usuarios',
    ]);
  });

  it('El día de la cuadrilla cuenta para Planilla aunque el menú lo muestre en Cultivos', () => {
    const { tarjetas } = inicio(conModulos('planilla', 'cultivos'));
    expect(tarjetas.find((a) => a.entrada.ruta === '/planilla/dia')?.modulo).toBe('Planilla');
    expect(tarjetas.map((a) => a.entrada.ruta)).toEqual(
      expect.arrayContaining(['/planilla/planillas', '/cultivos/ciclos', '/cultivos/cosechas']),
    );
  });

  it('a quien no ve cartera se le ofrece Caja en vez de Por cobrar', () => {
    const cajera = filtro({ puede: (permiso) => permiso !== 'cuentas-por-cobrar.documentos.ver' });
    const tarjetas = rutas({ ...cajera, moduloActivo: conModulos('cuentas-por-cobrar', 'bancos').moduloActivo });
    expect(tarjetas).toContain('/cuentas-por-cobrar/caja');
    expect(tarjetas).not.toContain('/cuentas-por-cobrar/documentos');
  });

  it('con 10 pantallas o menos salen todas y no hay bloques', () => {
    const caporal = filtro({
      puede: (permiso) => ['planilla.dias-de-cuadrilla.crear', 'planilla.cuadrillas.ver'].includes(permiso),
    });
    const { tarjetas, bloques } = inicio(caporal);
    expect(tarjetas.map((a) => a.entrada.ruta)).toContain('/planilla/cuadrillas');
    expect(bloques).toEqual([]);
  });

  it('lo de un módulo apagado no sale ni en tarjetas ni en bloques', () => {
    const { tarjetas, bloques } = inicio(conModulos('bancos', 'contabilidad'));
    expect(JSON.stringify([tarjetas.map((a) => a.entrada.ruta), bloques.map((b) => b.clave)])).not.toMatch(
      /planilla|cultivos|inventarios/,
    );
  });

  it('los bloques traen todas las pantallas del menú, una vez cada una', () => {
    const menu = construirMenu(modulosCliente, filtro());
    expect(inicio(filtro()).bloques).toEqual(menu);
  });
});

describe('pantallas destacadas y títulos', () => {
  const grupos = construirMenu(modulosCliente, filtro({ esSuperacceso: true }));

  it('cada módulo marca al menos su pantalla principal', () => {
    const sinDestacada = grupos
      .filter((g) => !g.secciones.some((s) => s.entradas.some((e: EntradaMenu) => e.destacada !== undefined)))
      .map((g) => g.clave);
    expect(sinDestacada).toEqual([]);
  });

  it('dentro de un módulo y sección no hay dos pantallas con el mismo nombre', () => {
    const repetidas = grupos.flatMap((grupo) =>
      grupo.secciones.flatMap((seccion) => {
        const titulos = seccion.entradas.map((e) => e.titulo);
        return titulos.filter((t, i) => titulos.indexOf(t) !== i).map((t) => `${seccion.clave}: ${t}`);
      }),
    );
    expect(repetidas).toEqual([]);
  });
});
