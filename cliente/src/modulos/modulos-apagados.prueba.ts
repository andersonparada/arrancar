import { describe, expect, it } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';
import { resolverAcceso, type SesionParaAcceso } from './core/acceso/reglas-de-acceso';
import { cumpleModulos } from './core/acceso/requisito-de-modulos';
import { construirMenu } from './core/menu/construir-menu';
import type { DefinicionModuloCliente, EntradaMenu } from './core/tipos';
import { modulosCliente } from './indice';

/**
 * Prueba A de MOD-VIS: el menú y las rutas con los módulos de cada perfil, y con cada módulo solo con sus
 * dependencias. Lo que un requisito de módulos esconde está escrito aquí.
 */

const DEL_SERVIDOR = import.meta.glob<string>('../../../servidor/src/modulos/*/modulo.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const DEPENDENCIAS = new Map(
  Object.entries(DEL_SERVIDOR).map(([ruta, fuente]) => {
    const lista = /^ {2}dependeDe: \[([^\]]*)\]/m.exec(fuente)?.[1] ?? '';
    return [ruta.split('/').at(-2) ?? '', [...lista.matchAll(/'([^']+)'/g)].map((h) => h[1] ?? '')];
  }),
);

function activosCon(...claves: string[]): Set<string> {
  const activos = new Set(['core', 'empresas', ...claves]);
  for (const clave of activos) (DEPENDENCIAS.get(clave) ?? []).forEach((dependencia) => activos.add(dependencia));
  return activos;
}

const PERFILES: Record<string, Set<string>> = {
  'finca sin ganado': activosCon(
    'parcelas',
    'inventarios',
    'cultivos',
    'planilla',
    'bancos',
    'libro-de-compras',
    'cuentas-por-pagar',
    'cuentas-por-cobrar',
  ),
  comercio: activosCon('inventarios', 'libro-de-ventas', 'cuentas-por-cobrar', 'cuentas-por-pagar', 'bancos'),
  'oficina contable': activosCon('contabilidad', 'libro-de-ventas', 'cuentas-por-pagar', 'bancos', 'planilla'),
};

for (const { clave } of modulosCliente) PERFILES[`solo ${clave}`] = activosCon(clave);

/** Las opciones de módulos activos que un requisito esconde. */
const escondidas = (activos: Set<string>): string[] =>
  modulosCliente
    .filter((modulo) => activos.has(modulo.clave))
    .flatMap((modulo) => modulo.menu.flatMap((grupo) => grupo.entradas))
    .filter((entrada) => !cumpleModulos(entrada, (clave) => activos.has(clave)))
    .map((entrada) => entrada.ruta)
    .sort();

const menuDe = (activos: Set<string>): EntradaMenu[] =>
  construirMenu(modulosCliente, {
    moduloActivo: (clave) => activos.has(clave),
    puede: () => true,
    funcionEncendida: () => true,
    esSuperacceso: false,
  }).flatMap((grupo) => grupo.secciones.flatMap((seccion) => seccion.entradas));

const sesionDe = (activos: Set<string>): SesionParaAcceso => ({
  autenticado: true,
  esSuperacceso: false,
  empresa: {},
  puede: () => true,
  moduloActivo: (clave) => activos.has(clave),
  funcionEncendida: () => true,
});

const REGISTRADOS = new Set(modulosCliente.map((modulo) => modulo.clave));
const RUTAS = modulosCliente.flatMap((modulo: DefinicionModuloCliente) => modulo.rutas);

function abre(path: string, activos: Set<string>): boolean {
  const meta = RUTAS.find((ruta) => ruta.path === path)?.meta ?? {};
  const destino = { meta, name: path, fullPath: path } as unknown as RouteLocationNormalized;
  return resolverAcceso(destino, sesionDe(activos), REGISTRADOS) === true;
}

describe('menú y rutas con módulos apagados', () => {
  it.each([
    [
      'finca sin ganado',
      [
        '/cuentas-por-cobrar/sin-cartera',
        '/cultivos/depreciacion',
        '/ventas-y-cobros/venta-con-factura',
        '/ventas-y-cobros/ventas-sin-factura',
      ],
    ],
    // Sin Factura electrónica no hay ventas pendientes de certificar que ajustar.
    ['comercio', ['/ventas-y-cobros/ventas-sin-factura']],
    ['oficina contable', []],
  ])('%s: lo que esconden los requisitos', (perfil, esperadas) => {
    expect(escondidas(PERFILES[perfil] ?? new Set())).toEqual(esperadas);
  });

  it('cada módulo solo con sus dependencias esconde exactamente esto', () => {
    // «Correos enviados» falta en casi todos: se prueba aparte.
    const aparte = ['/correos'];
    const porModulo = Object.fromEntries(
      modulosCliente
        .map(({ clave }) => [clave, escondidas(activosCon(clave)).filter((ruta) => !aparte.includes(ruta))] as const)
        .filter(([, rutas]) => rutas.length > 0),
    );
    const deInventarios = [
      '/inventarios/autorizaciones-del-libro',
      '/inventarios/me-llego',
      '/inventarios/por-recibir',
      '/inventarios/reportes/consumido-sin-factura',
      '/inventarios/reportes/recibido-sin-factura',
    ];

    expect(porModulo).toEqual({
      'cuentas-por-cobrar': [
        '/cuentas-por-cobrar/caja',
        '/cuentas-por-cobrar/cobro-en-caja',
        '/cuentas-por-cobrar/depositos-de-efectivo',
        '/cuentas-por-cobrar/por-descargar',
        '/cuentas-por-cobrar/sin-cartera',
        '/cuentas-por-cobrar/turnos',
        '/ventas-y-cobros/venta-con-factura',
        '/ventas-y-cobros/ventas-sin-factura',
      ],
      cultivos: ['/cultivos/asignar-costos', '/cultivos/depreciacion', ...deInventarios, '/planilla/dia'],
      ganaderia: ['/ganaderia/alimento'],
      inventarios: deInventarios,
      multimoneda: ['/multimoneda/diferencial', '/multimoneda/por-revisar'],
      // Sin Bancos se ofrece la misma pantalla con el nombre «Pagos» (la prueba de abajo).
      planilla: ['/planilla/pagos', '/planilla/recibos-para-firmar'],
      produccion: deInventarios,
    });
  });

  it.each(Object.entries(PERFILES))('%s: ninguna opción del menú lleva a «sin permiso»', (_perfil, activos) => {
    expect(menuDe(activos).filter((entrada) => !abre(entrada.ruta, activos))).toEqual([]);
  });

  it('«DTE de la SAT» de compras sigue en el menú sin destino: se consulta, concilia y descarta', () => {
    const rutas = menuDe(activosCon('libro-de-ventas', 'activos-fijos')).map((entrada) => entrada.ruta);

    expect(rutas).toContain('/libro-de-compras/dte-recibidos');
  });

  it('el alimento del ganado pide Inventarios y los correos, Cuentas por pagar', () => {
    const rutasDe = (...claves: string[]) => menuDe(activosCon(...claves)).map((entrada) => entrada.ruta);

    expect(rutasDe('ganaderia')).not.toContain('/ganaderia/alimento');
    expect(rutasDe('ganaderia', 'inventarios')).toContain('/ganaderia/alimento');
    expect(rutasDe('bancos')).not.toContain('/correos');
    expect(rutasDe('cuentas-por-pagar')).toContain('/correos');
  });

  it('Planilla ofrece «Pagos y retiros» con Bancos y «Pagos» sin él, una sola vez', () => {
    const titulos = (...claves: string[]) =>
      menuDe(activosCon(...claves))
        .filter((entrada) => entrada.ruta === '/planilla/pagos')
        .map((entrada) => entrada.titulo);

    expect(titulos('planilla')).toEqual(['Pagos']);
    expect(titulos('planilla', 'bancos')).toEqual(['Pagos y retiros']);
  });

  it('sin Bancos no se ofrece «Recibos para firmar», pero su ruta abre para un retiro que quedó abierto', () => {
    const ruta = '/planilla/recibos-para-firmar';
    const rutasDe = (...claves: string[]) => menuDe(activosCon(...claves)).map((entrada) => entrada.ruta);

    expect(rutasDe('planilla')).not.toContain(ruta);
    expect(rutasDe('planilla', 'bancos')).toContain(ruta);
    expect(abre(ruta, activosCon('planilla'))).toBe(true);
  });

  it('sin Libro de compras no se abre el costo adicional de la bodega', () => {
    const ruta = '/inventarios/movimientos/costo-adicional';

    expect(abre(ruta, activosCon('inventarios'))).toBe(false);
    expect(abre(ruta, activosCon('inventarios', 'libro-de-compras'))).toBe(true);
  });
});
