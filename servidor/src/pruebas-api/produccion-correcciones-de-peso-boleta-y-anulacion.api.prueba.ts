/** D2: la boleta obligatoria o que falta, y anular un lote ya corregido: queda como si el lote no existiera. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import {
  CORRECCIONES,
  aprobarCorreccion,
  correccionPedida,
  cortadorDe,
  fichaDeCorreccion,
  intentarAprobar,
  sacarAGasto,
} from './soporte/escenario-de-correcciones-de-peso.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { anotar, anular, saldoDe } from './soporte/escenario-de-lotes.js';
import { comprarBase, loteDeVarios, prepararDespiece } from './soporte/escenario-de-lotes-de-varios.js';
import { comprar } from './soporte/escenario-de-produccion.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();

let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let cortador: ClienteApi;

const dueno = () => h.e.cuenta.propietario;

/** Un lote de 50 lb de un solo producto, con 50 lb previas a Q10.00 y cinco sacadas a gasto. */
async function preparar() {
  const salen = [{ nombre: 'lomos', precio: '45' }];
  const d = await prepararDespiece(h.e, { salen, tanda: '100', normal: null });
  await comprarBase(h.e, d, { cantidad: '100', costoTotal: '1000.00' });
  await comprar(h.e, { articuloId: d.ids.lomos!, cantidad: '50', costoTotal: '500.00' });
  return d;
}

async function loteUsado(d: Awaited<ReturnType<typeof preparar>>) {
  const datos = loteDeVarios(h.e, d, { usada: '100', salieron: { lomos: '50' } });
  const orden = (await anotar(cortador, datos)).orden as { id: string };
  await sacarAGasto(h.e, { articuloId: d.ids.lomos!, cantidad: '5' });
  return orden;
}

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'pesoboleta');
  cortador = await cortadorDe(entorno, h.e);
}, 120_000);

describe('la boleta', () => {
  it('que falta, de fábrica, se avisa y se puede aprobar', async () => {
    const d = await preparar();
    const id = await correccionPedida(cortador, (await loteUsado(d)).id, { [d.ids.lomos!]: '45' });

    const aprobada = await aprobarCorreccion(dueno(), id);

    expect(aprobada.tieneBoleta).toBe(false);
    expect(aprobada.avisos).toContainEqual(expect.objectContaining({ codigo: 'sin_boleta' }));
  });

  it('obligatoria: sin ella no se aprueba, y con la de quien pidió sí', async () => {
    await fijarVariable(entorno, h.e, { clave: 'produccion.correcciones.foto_de_boleta', valor: 'obligatoria' });
    const d = await preparar();
    const id = await correccionPedida(cortador, (await loteUsado(d)).id, { [d.ids.lomos!]: '45' });
    expect(await fichaDeCorreccion(dueno(), id)).toMatchObject({ boletaObligatoria: true });
    const sinBoleta = await intentarAprobar(dueno(), id);
    expect([sinBoleta.estado, sinBoleta.cuerpo.error.codigo]).toEqual([422, 'falta_la_boleta']);

    const subida = await cortador.subirImagen('POST', `${CORRECCIONES}/${id}/boleta`, await crearImagenPng());
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);

    expect((await aprobarCorreccion(dueno(), id)).tieneBoleta).toBe(true);
    expect((await dueno().get(`${CORRECCIONES}/${id}/boleta`)).estado).toBe(200);
    await fijarVariable(entorno, h.e, { clave: 'produccion.correcciones.foto_de_boleta', valor: null });
  });
});

describe('corregir y después anular el lote', () => {
  it('kardex y Contabilidad quedan como si el lote no existiera', async () => {
    const d = await preparar();
    const cuentas = await comoPropietario<{ id: string }>(
      `select id from contabilidad.cuentas where empresa_id = $1 and es_de_detalle order by codigo`,
      [h.e.cuenta.empresaId],
    );
    const saldos = () => Promise.all(cuentas.map(({ id }) => saldoDeLaCuenta(id)));
    const antes = await saldos();
    const orden = await loteUsado(d);
    for (const correcta of ['45', '47']) {
      await aprobarCorreccion(dueno(), await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: correcta }));
    }

    const anulado = await anular(dueno(), orden.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    // Queda solo la salida de 5 lb, ya al costo de antes del lote (Q10.00): Q50.00 del inventario al gasto.
    expect(await saldoDe(d.ids.lomos!)).toMatchObject({ cantidad: '45.0000', valor: '450.00' });
    expect(await saldoDe(d.base)).toMatchObject({ cantidad: '100.0000', valor: '1000.00' });
    const cambios = (await saldos()).map((saldo, i) => saldo - antes[i]!);
    expect(cambios.filter((c) => c !== 0).sort((a, b) => a - b)).toEqual([-5000, 5000]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  });
});
