/**
 * D2 y los conteos (`PRO-PESO.md` §7, O1 a O4): abierto, cerrado antes y después, anulado, en otra bodega y cruzado. Sin
 * reloj falso: las horas de anotar, cerrar y anular se comparan entre sí; las fechas quedan siempre en el pasado y el mes
 * del lote nunca se cierra.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { abrirConteo, anularConteo, cerrarConteo, contar } from './soporte/escenario-de-conteos.js';
import {
  aprobarCorreccion,
  aprobarConHuella,
  correccionPedida,
  cortadorDe,
  fichaDeCorreccion,
  intentarAprobar,
  pedirCorreccion,
  sacarAGasto,
} from './soporte/escenario-de-correcciones-de-peso.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { anotar, anular, saldoDe, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { comprar, prepararProduccion, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';
import { trasladar } from './soporte/escenario-de-traslados.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';

const entorno = usarEntornoApi();

let e: EscenarioDeProduccion;
let d: Despiece;
let cortador: ClienteApi;
let vitrina: string;

const dueno = () => e.cuenta.propietario;

async function lote() {
  await comprarBase(e, d);
  return (await anotar(cortador, loteDeVarios(e, d))).orden as { id: string };
}

/** Un lote con cinco libras de lomo ya sacadas y su corrección de 45 a 40 pedida. */
async function usadoYPedido() {
  const orden = await lote();
  await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });
  return { orden, id: await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: '40' }) };
}

async function conteoAbierto(bodegaId = e.bodegaId, fecha = '2026-12-29') {
  const abierto = await abrirConteo(dueno(), bodegaId, { fecha });
  expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
  return abierto.cuerpo.id as string;
}

const cerrado = async (conteoId: string) => {
  const respuesta = await cerrarConteo(dueno(), conteoId, { confirmarNoContados: true });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

async function rechazadaPorElConteo(id: string) {
  const antes = await saldoDe(d.ids.lomos!);
  const vista = await fichaDeCorreccion(dueno(), id);
  expect(vista.huella).toBeUndefined();
  expect(vista.impedimento).toContain('conteo');
  const respuesta = await intentarAprobar(dueno(), id);
  expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([422, 'articulo_ya_contado']);
  expect(await saldoDe(d.ids.lomos!)).toEqual(antes);
}

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'pesoconteos');
  d = await prepararDespiece(e, { salen: CANAL, normal: null });
  cortador = await cortadorDe(entorno, e);
  vitrina = await crearBodega(dueno());
}, 120_000);

describe('conteos y corrección de peso', () => {
  it('cerrado antes de anotar el lote no impide', async () => {
    await cerrado(await conteoAbierto(e.bodegaId, '2026-12-20'));
    const { id } = await usadoYPedido();

    expect((await aprobarCorreccion(dueno(), id)).estado).toBe('aprobada');
  });

  it('abierto impide; anulado sin nada contado deja aprobar y no avisa', async () => {
    const { id } = await usadoYPedido();
    const conteo = await conteoAbierto();
    await rechazadaPorElConteo(id);

    expect((await anularConteo(dueno(), conteo)).estado).toBe(200);

    const { avisos } = await fichaDeCorreccion(dueno(), id);
    expect(avisos.map((a: { codigo: string }) => a.codigo)).not.toContain('conteo_anulado');
    expect((await aprobarCorreccion(dueno(), id)).estado).toBe('aprobada');
  });

  it('anulado con el artículo ya contado: pide confirmarlo y queda guardado', async () => {
    const { id } = await usadoYPedido();
    const conteo = await conteoAbierto();
    expect((await contar(dueno(), conteo, { articuloId: d.ids.lomos, contado: '3' })).estado).toBe(200);
    expect((await anularConteo(dueno(), conteo)).estado).toBe(200);

    const { huella, avisos } = await fichaDeCorreccion(dueno(), id);
    expect(avisos).toContainEqual(
      expect.objectContaining({ codigo: 'conteo_anulado', confirma: 'vioElConteoAnulado' }),
    );
    const ruta = `/api/produccion/correcciones/${id}/aprobar`;
    const sinVerlo = await dueno().post(ruta, { huella, confirmaciones: { errorDePeso: true } });
    expect(sinVerlo.cuerpo.error.codigo).toBe('falta_confirmar_aviso');

    expect((await aprobarConHuella(dueno(), id, huella)).estado).toBe(200);
  });

  it('en otra bodega que tiene el artículo: impide abierto, y no al anularse', async () => {
    const { id } = await usadoYPedido();
    const enviado = await trasladar(dueno(), {
      ...{ origen: e.bodegaId, destino: vitrina, fecha: '2026-12-29' },
      renglones: [{ articuloId: d.ids.lomos!, cantidad: '2' }],
    });
    expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(201);
    const conteo = await conteoAbierto(vitrina);

    await rechazadaPorElConteo(id);

    expect((await anularConteo(dueno(), conteo)).estado).toBe(200);
    expect((await aprobarCorreccion(dueno(), id)).estado).toBe('aprobada');
  });

  it('abrir un conteo mientras se aprueba: o se corrige antes de contar, o no se corrige', async () => {
    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      const { id } = await usadoYPedido();
      const antes = await saldoDe(d.ids.lomos!);
      const { huella } = await fichaDeCorreccion(dueno(), id);

      const [aprobada, abierto] = await Promise.all([
        aprobarConHuella(dueno(), id, huella),
        abrirConteo(dueno(), e.bodegaId, { fecha: '2026-12-29' }),
      ]);

      expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
      const despues = await saldoDe(d.ids.lomos!);
      if (aprobada.estado === 200) {
        expect(Number(despues!.cantidad)).toBe(Number(antes!.cantidad) - 5);
      } else {
        expect(aprobada.cuerpo.error.codigo, JSON.stringify(aprobada.cuerpo)).toBe('articulo_ya_contado');
        expect(despues).toEqual(antes);
        await dueno().post(`/api/produccion/correcciones/${id}/rechazar`, { motivo: 'Se contó' });
      }
      expect((await anularConteo(dueno(), abierto.cuerpo.id)).estado).toBe(200);
    }
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('cerrado después del lote impide corregir y también anular, a quien ve la otra bodega y a quien no', async () => {
    await comprar(e, { articuloId: d.ids.hueso!, cantidad: '1', costoTotal: '4.00' });
    await trasladar(dueno(), {
      ...{ origen: e.bodegaId, destino: vitrina, fecha: '2026-12-29' },
      renglones: [{ articuloId: d.ids.hueso!, cantidad: '1' }],
    });
    const orden = await lote();
    const permisos = ['produccion.ordenes.ver', 'produccion.ordenes.anular'];
    const quienAnula = await usuarioConBodegas(entorno, e, { nombres: 'Daniel', permisos, bodegaIds: [e.bodegaId] });
    await cerrado(await conteoAbierto(vitrina));

    for (const cliente of [dueno(), quienAnula]) {
      const respuesta = await anular(cliente, orden.id);
      expect([respuesta.estado, respuesta.cuerpo.error?.codigo]).toEqual([422, 'articulo_ya_contado']);
    }
    // A quien no ve la otra bodega no se le dice qué conteo es.
    expect((await anular(quienAnula, orden.id)).cuerpo.error.mensaje).not.toMatch(/n\.º/);
  });

  it('cerrado después del lote: la pide quien no ve esa bodega, sin enterarse, y no se aprueba', async () => {
    const orden = await lote();
    await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });
    await cerrado(await conteoAbierto(vitrina));

    const pedida = await pedirCorreccion(cortador, orden.id, { [d.ids.hueso!]: '80' });

    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    expect(JSON.stringify(pedida.cuerpo)).not.toMatch(/conteo/i);
    const respuesta = await intentarAprobar(dueno(), pedida.cuerpo.id);
    expect(respuesta.cuerpo.error.codigo).toBe('articulo_ya_contado');
  });
});
