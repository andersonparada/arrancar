/**
 * MOD-VIS-2: con Ventas y cobros apagado nadie tiene el alcance total de cajas. La rentabilidad avisa que las cifras son
 * parciales y no niega las ventas guardadas a quien no ve ninguna caja.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CAJAS, TURNOS } from './ventas-y-cobros.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeMargen,
  cosechar,
  gastar,
  nuevoCaso,
  rentabilidad,
  vender,
  type CasoDeMargen,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
const DE_CAJAS = 'Solo incluye las ventas de las cajas que usted ve.';
let x: EscenarioDeMargen;
let caso: CasoDeMargen;
let deUnaCaja: ClienteApi;

const asignarCajas = async (usuario: ClienteApi, cajaIds: string[]) => {
  const id = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  expect((await x.propietario.put(`${CAJAS}/accesos/${id}`, { cajaIds })).estado).toBe(200);
  return id;
};

async function otraCaja(): Promise<string> {
  const datos = { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true };
  const cajaId = (await x.propietario.post(CAJAS, datos)).cuerpo.id as string;
  expect((await x.propietario.post(TURNOS, { cajaId, fondoInicial: '100.00' })).estado).toBe(201);
  await asignarCajas(x.ventas.vendedor, [x.ventas.cajaId, cajaId]);
  return cajaId;
}

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Ventas apagadas');
  caso = await nuevoCaso(x);
  await gastar(x, caso, { monto: '1000' });
  const [loteId] = await cosechar(x, caso);
  const venta = { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '20' };
  await vender(x, { ...venta, ingreso: '800.00' });
  const segunda = { ...x, ventas: { ...x.ventas, cajaId: await otraCaja() } };
  await vender(segunda, { ...venta, ingreso: '300.00' });

  const permisos = ['cultivos.reportes.ver', 'cultivos.costos.ver', 'inventarios.bodegas.ver-todas'];
  deUnaCaja = await crearUsuarioConPermisos(entorno, x.siembras.cuenta, {
    ...{ nombres: 'Unacaja', apellidos: 'Margen', permisos },
  });
  const id = await asignarCajas(deUnaCaja, [x.ventas.cajaId]);
  await x.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [x.siembras.localidadId] });
  await asignarCajas(x.propietario, []);
  await comoPropietario(
    "delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'cuentas-por-cobrar'",
    [x.ventas.cuenta.cuentaId],
  );
});

const leer = async (cliente: ClienteApi) => {
  const reporte = await rentabilidad(x, { cliente });
  return {
    fila: reporte.filas.find((f) => f.ciclo === caso.codigo)!,
    notas: reporte.notas.join(' '),
  };
};

describe('la rentabilidad con Ventas y cobros apagado y ventas registradas', () => {
  it('al propietario sin cajas no le niega las ventas y le avisa que no están todas', async () => {
    const { fila, notas } = await leer(x.propietario);

    expect(fila).toHaveProperty('ingresos', '0.00');
    expect(notas).toContain(DE_CAJAS);
    expect(notas).not.toContain('no lleva sus ventas');
  });

  it('a quien ve una sola caja le avisa que las cifras son solo de ella', async () => {
    const { fila, notas } = await leer(deUnaCaja);

    expect(fila).toHaveProperty('ingresos', '800.00');
    expect(notas).toContain('mientras Ventas y cobros estuvo activo');
    expect(notas).toContain(DE_CAJAS);
  });
});
