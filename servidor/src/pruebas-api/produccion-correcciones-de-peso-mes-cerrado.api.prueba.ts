/**
 * D2 con el mes del lote cerrado, de punta a punta: pedir, aprobar, kardex, costo de lo vendido y partida, con las
 * cifras del dictamen del contador (`PRO-PESO.md` §1 y §6).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { exigirCuadrePorTipo } from './soporte/cuadre-por-tipo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { aprobarCorreccion, correccionPedida, cortadorDe } from './soporte/escenario-de-correcciones-de-peso.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { ORDENES, anotar, saldoDe } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { comprar } from './soporte/escenario-de-produccion.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T18:00:00Z') });

const DEL_LOTE = '2026-11-10';
const DESPUES = '2026-11-12';
const entorno = usarEntornoApi();

let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let cortador: ClienteApi;

interface Caso {
  d: Despiece;
  orden: { id: string };
}
const casos = {} as Record<'deMas' | 'deMenos' | 'canal' | 'hijo' | 'danado', Caso> & { chicharron: Caso };

const dueno = () => h.e.cuenta.propietario;

/** Saca por venta, con el costo a «costo de ventas». */
async function vender(articuloId: string, cantidad: string) {
  await mediador.enviar(await operadorDeLaCuenta(h.e.cuenta), 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
    ...{ bodegaId: h.e.bodegaId, fecha: DESPUES, renglones: [{ articuloId, cantidad }] },
  });
}

async function lote(
  d: Despiece,
  salieron: Record<string, string>,
  { usada = '100', danado = {}, fecha = DEL_LOTE } = {},
) {
  const datos = loteDeVarios(h.e, d, { usada, salieron, danado, cambios: { fecha } });
  return { d, orden: (await anotar(cortador, datos)).orden as { id: string } };
}

async function despieceDeUno(costoTotal = '1000.00') {
  const d = await prepararDespiece(h.e, { salen: [{ nombre: 'lomos', precio: '45' }], tanda: '100', normal: null });
  await comprarBase(h.e, d, { cantidad: '100', costoTotal });
  return d;
}

/** Lote de un producto con 50 libras previas a Q10.00 y 20 vendidas. */
async function conExistenciaPrevia(anotado: string) {
  const d = await despieceDeUno();
  await comprar(h.e, { articuloId: d.ids.lomos!, cantidad: '50', costoTotal: '500.00' });
  const hecho = await lote(d, { lomos: anotado });
  await vender(d.ids.lomos!, '20');
  return hecho;
}

async function canal() {
  const d = await prepararDespiece(h.e, { salen: CANAL, normal: null });
  await comprarBase(h.e, d);
  const hecho = { d, orden: (await anotar(cortador, loteDeVarios(h.e, d, { cambios: { fecha: DEL_LOTE } }))).orden };
  await vender(d.ids.lomos!, '20');
  await vender(d.ids.primera!, '50');
  return hecho;
}

/** Tocino y lomos por mitades (Q400.00 cada uno); seis libras del tocino van a chicharrón. */
async function tocinoYChicharron() {
  const salen = [
    { nombre: 'tocino', precio: '1' },
    { nombre: 'lomos', precio: '1' },
  ];
  const d = await prepararDespiece(h.e, { salen, tanda: '100', normal: null });
  await comprarBase(h.e, d, { cantidad: '100', costoTotal: '800.00' });
  casos.hijo = await lote(d, { tocino: '10', lomos: '10' });
  const hijo = await prepararDespiece(h.e, {
    ...{ salen: [{ nombre: 'chicharron', precio: '30' }], tanda: '6', normal: null, base: d.ids.tocino },
  });
  casos.chicharron = await lote(hijo, { chicharron: '4' }, { usada: '6', fecha: DESPUES });
}

async function conDanado() {
  const d = await despieceDeUno();
  const hecho = await lote(d, { lomos: '50' }, { danado: { lomos: '2' } });
  const [perdida] = await comoPropietario<{ id: string }>(
    'select ajuste_id as id from produccion.perdidas_de_orden where orden_id = $1',
    [hecho.orden.id],
  );
  expect((await aprobarAjuste(h.aprobador, perdida!.id)).estado).toBe(200);
  return hecho;
}

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'pesocerrado');
  cortador = await cortadorDe(entorno, h.e);
  casos.deMas = await conExistenciaPrevia('50');
  casos.deMenos = await conExistenciaPrevia('45');
  casos.canal = await canal();
  await tocinoYChicharron();
  casos.danado = await conDanado();
  for (const mes of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11']) {
    const cerrado = await cerrarMes(dueno(), `2026-${mes}-01`, { confirmarAvisos: true });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
  }
}, 300_000);

const totalDe = async ({ orden }: Caso) => (await dueno().get(`${ORDENES}/${orden.id}`)).cuerpo.costos.costoTotal;

/** Aprueba la corrección del caso y devuelve lo que cambió cada cuenta (Debe menos Haber, en centavos). */
async function corregir(caso: Caso, correctas: Record<string, string>) {
  const cuentas = {
    ...{ costo: h.base.cuentas.costo, producto: await cuentaDe('1.8'), variacion: await cuentaDe('6.9') },
    ...{ noDeducible: h.base.cuentas.noDeducible, faltantes: h.base.cuentas.faltantes, gasto: h.base.cuentas.gasto },
  };
  const saldos = async () => {
    const pares = Object.entries(cuentas).map(async ([nombre, id]) => [nombre, await saldoDeLaCuenta(id)] as const);
    return Object.fromEntries(await Promise.all(pares));
  };
  const total = await totalDe(caso);
  const id = await correccionPedida(cortador, caso.orden.id, correctas);
  const antes = await saldos();
  const aprobada = await aprobarCorreccion(dueno(), id);
  expect(aprobada.fechaDeAplicacion).toBe('2026-12-15');
  expect(await totalDe(caso)).toBe(total);
  const despues = await saldos();
  return Object.fromEntries(Object.keys(cuentas).map((n) => [n, despues[n]! - antes[n]!]));
}

async function cuentaDe(codigo: string): Promise<string> {
  const [fila] = await comoPropietario<{ id: string }>(
    'select id from contabilidad.cuentas where empresa_id = $1 and codigo = $2',
    [h.e.cuenta.empresaId, codigo],
  );
  return fila!.id;
}

/** Ningún hecho con error, el kardex cuadra consigo mismo y con el inventario contable. */
async function todoCuadra() {
  expect(await h.hechosSinContabilizar()).toEqual([]);
  expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  await exigirCuadrePorTipo(h.e.cuenta.empresaId, { producto_terminado: await cuentaDe('1.8') });
}

describe('corrección de peso con el mes del lote cerrado', () => {
  it('de más, con existencia previa: a costo de ventas van 15.79 y no 22.22', async () => {
    const cambios = await corregir(casos.deMas, { [casos.deMas.d.ids.lomos!]: '45' });

    expect(cambios).toMatchObject({ costo: 1579, producto: -1579, variacion: 0 });
    expect(await saldoDe(casos.deMas.d.ids.lomos!)).toMatchObject({ cantidad: '75.0000', valor: '1184.21' });
    await todoCuadra();
  });

  it('de menos, con existencia previa: el costo de ventas baja 15.79', async () => {
    const cambios = await corregir(casos.deMenos, { [casos.deMenos.d.ids.lomos!]: '50' });

    expect(cambios).toMatchObject({ costo: -1579, producto: 1579, variacion: 0 });
    expect(await saldoDe(casos.deMenos.d.ids.lomos!)).toMatchObject({ cantidad: '80.0000', valor: '1200.00' });
    await todoCuadra();
  });

  // El dictamen escribe 44.72 porque su tabla reparte la diferencia (34.84 x 20/45 = 15.48). Con su ajuste J1 (el
  // costo «como si el peso correcto hubiera estado desde el día del lote») la venta de lomo queda en 1,444.21 x 20/40 =
  // 722.105, que se redondea a 722.11 como con el mes abierto: 15.49 de lomo más 29.24 de primera.
  it('la canal con lomos y primera vendidos: la partida es de 44.73 (J1)', async () => {
    const cambios = await corregir(casos.canal, { [casos.canal.d.ids.lomos!]: '40' });

    expect(cambios).toMatchObject({ costo: 4473, producto: -4473, variacion: 0 });
    await todoCuadra();
  });

  it('lote hijo: 26.66 esperan en variación y quedan en cero al ponerlo al día', async () => {
    const cambios = await corregir(casos.hijo, { [casos.hijo.d.ids.lomos!]: '8' });

    expect(cambios).toMatchObject({ variacion: 2666, producto: -2666, costo: 0 });
    const variacion = await cuentaDe('6.9');
    const producto = await cuentaDe('1.8');
    const antes = [await saldoDeLaCuenta(variacion), await saldoDeLaCuenta(producto)];
    const puesta = await dueno().post('/api/produccion/costos/poner-al-dia');
    expect(puesta.estado, JSON.stringify(puesta.cuerpo)).toBe(200);

    expect((await saldoDeLaCuenta(variacion)) - antes[0]!).toBe(-2666);
    expect((await saldoDeLaCuenta(producto)) - antes[1]!).toBe(2666);
    await todoCuadra();
  });

  it('con una parte dañada, la pérdida pasa de 38.46 a 42.55', async () => {
    const cambios = await corregir(casos.danado, { [casos.danado.d.ids.lomos!]: '45' });

    expect(cambios.noDeducible! + cambios.faltantes! + cambios.gasto!).toBe(409);
    expect(cambios.producto).toBe(-409);
    await todoCuadra();
  });
});
