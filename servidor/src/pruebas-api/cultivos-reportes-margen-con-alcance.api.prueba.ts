/**
 * CU-10 (sexta revisión): sin todas las bodegas, los ajustes del cierre y el margen salen vacíos; lo de una caja que no
 * se ve no se suma en ninguna columna; y con PEPS solo cuenta lo consumido de la capa ajustada.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeMargen,
  cerrar,
  consumir,
  cosechar,
  filaDe,
  gastar,
  nuevoCaso,
  otroCiclo,
  rentabilidad,
  vender,
  type CasoDeMargen,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;
let caso: CasoDeMargen;

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Margen con PEPS', 'peps');
  caso = await nuevoCaso(x);
  await gastar(x, caso, { monto: '1000' });
  const [loteA] = await cosechar(x, caso);
  const otro = await otroCiclo(x, caso);
  await gastar(x, otro, { monto: '1000' });
  const [loteB] = await cosechar(x, otro);
  const articuloId = caso.articulos[0]!;
  await vender(x, { articuloId, loteId: loteA!, cantidad: '40', ingreso: '800.00' });
  await consumir(x, { articuloId, loteId: loteB!, cantidad: '80' });
  await gastar(x, caso, { monto: '500', fecha: '2026-09-20' });
  await cerrar(x, caso);
});

describe('con PEPS', () => {
  it('solo cuenta lo consumido de la capa ajustada: 40 de las 100 que salieron de ella son ventas', async () => {
    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '200.00', ajusteOtras: '300.00' });
  });
});

describe('con alcance parcial', () => {
  async function usuario(nombres: string, accesos: { bodegaIds: string[]; cajaIds: string[]; ademas?: string[] }) {
    const base = ['cultivos.reportes.ver', 'cultivos.costos.ver', 'cuentas-por-cobrar.ventas.ver'];
    const permisos = [...base, ...(accesos.ademas ?? [])];
    const cliente = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
      ...{ nombres, apellidos: 'Margen' },
      permisos,
    });
    const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
    const { propietario, siembras } = x;
    const respuestas = [
      await propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [siembras.localidadId] }),
      await propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: accesos.bodegaIds }),
      await propietario.put(`/api/cuentas-por-cobrar/cajas/accesos/${id}`, { cajaIds: accesos.cajaIds }),
    ];
    expect(respuestas.map((r) => r.estado)).toEqual([200, 200, 200]);
    return cliente;
  }

  it('sin todas las bodegas, ajustes, margen y sus totales salen vacíos con su leyenda', async () => {
    const cliente = await usuario('Unabodega', { bodegaIds: [x.bodegaId], cajaIds: [x.ventas.cajaId] });

    const reportado = await rentabilidad(x, { cliente });

    const vacias = { ajusteVendido: null, margen: null, ajusteOtras: null };
    expect(reportado.filas.find((f) => f.ciclo === caso.codigo)).toMatchObject(vacias);
    expect(reportado.totales).toMatchObject(vacias);
    expect(reportado.notas).toContain('No se calcula: usted no ve todas las bodegas donde se recibió la cosecha');
    const seccion = reportado.secciones.find((s) => s.clave === 'por-parcela')!;
    expect(seccion.totales).toMatchObject({ ajusteVendido: null, margen: null });
    expect(seccion.totales!.costoNeto).not.toBeNull();
    const parcelas = seccion.filas;
    expect(parcelas.find((f) => f.ciclo === caso.codigo)).toMatchObject({ ajusteVendido: null, margen: null });
    const sinAjuste = reportado.filas.find((f) => f.ciclo !== caso.codigo)!;
    expect(sinAjuste.margen).not.toBeNull();
  });

  it('la venta de una caja que no ve no se suma en ninguna columna y sale el aviso', async () => {
    const cliente = await usuario('Sincaja', {
      ...{ bodegaIds: [], cajaIds: [], ademas: ['inventarios.bodegas.ver-todas'] },
    });

    const reportado = await rentabilidad(x, { cliente });

    expect(reportado.filas.find((f) => f.ciclo === caso.codigo)).toMatchObject({
      ...{ ingresos: '0.00', costoVendido: '0.00', ajusteVendido: '0.00', ajusteOtras: '300.00' },
    });
    expect(reportado.notas).toContain('Solo incluye las ventas de las cajas que usted ve.');
  });
});
