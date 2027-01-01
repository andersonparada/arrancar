/**
 * D2, concurrencia y alcance: dos aprobaciones a la vez, aprobar mientras se vende, otra empresa, quien no ve la bodega y
 * lo que guarda la auditoría.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { abrirConteo, anularConteo, contar } from './soporte/escenario-de-conteos.js';
import {
  CORRECCIONES,
  aprobarCorreccion,
  aprobarConHuella,
  correccionPedida,
  cortadorDe,
  fichaDeCorreccion,
  pedirCorreccion,
  sacarAGasto,
} from './soporte/escenario-de-correcciones-de-peso.js';
import { crearBodega, salida } from './soporte/escenario-de-kardex.js';
import { anotar, saldoDe, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { prepararProduccion, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

const entorno = usarEntornoApi();

let e: EscenarioDeProduccion;
let d: Despiece;
let cortador: ClienteApi;

const dueno = () => e.cuenta.propietario;

async function usadoYPedido() {
  await comprarBase(e, d);
  const orden = (await anotar(cortador, loteDeVarios(e, d))).orden as { id: string };
  await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });
  return { orden, id: await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: '40' }) };
}

const documentosDe = async (correccionId: string) => {
  const [fila] = await comoPropietario<{ total: string }>(
    `select count(*)::text as total from inventarios.documentos where documento_de_origen_id = $1`,
    [correccionId],
  );
  return Number(fila!.total);
};

const existencia = async () => Number((await saldoDe(d.ids.lomos!))!.cantidad);

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'pesoseguro');
  d = await prepararDespiece(e, { salen: CANAL, normal: null });
  cortador = await cortadorDe(entorno, e);
}, 120_000);

describe('a la vez', () => {
  it('dos aprobando: una sola corrección', async () => {
    const { id } = await usadoYPedido();
    const antes = await existencia();
    const { huella } = await fichaDeCorreccion(dueno(), id);

    const ambas = await Promise.all([1, 2].map(() => aprobarConHuella(dueno(), id, huella)));

    expect(ambas.map((r) => r.estado).sort()).toEqual([200, 422]);
    expect(ambas.find((r) => r.estado === 422)!.cuerpo.error.codigo).toBe('correccion_no_pendiente');
    expect(await documentosDe(id)).toBe(1);
    expect(await existencia()).toBe(antes - 5);
  });

  it('aprobar mientras se vende lo mismo: entra solo una y nada queda en negativo', async () => {
    for (let vuelta = 0; vuelta < 3; vuelta += 1) {
      const { id } = await usadoYPedido();
      const antes = await existencia();
      const { huella } = await fichaDeCorreccion(dueno(), id);
      const renglones = [{ articuloId: d.ids.lomos!, cantidad: String(antes - 2) }];

      const [aprobada, vendida] = await Promise.all([
        aprobarConHuella(dueno(), id, huella),
        salida(dueno(), e, { bodegaId: e.bodegaId, fecha: '2026-12-29', renglones }),
      ]);

      const entraron = [aprobada.estado === 200, vendida.estado === 201].filter(Boolean);
      expect(entraron, JSON.stringify([aprobada.cuerpo, vendida.cuerpo])).toHaveLength(1);
      expect(await existencia()).toBe(aprobada.estado === 200 ? antes - 5 : 2);
      if (aprobada.estado !== 200) await dueno().post(`${CORRECCIONES}/${id}/rechazar`, { motivo: 'Se vendió' });
    }
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('quien no debe ver ni aprobar', () => {
  it('otra empresa no ve, no pide ni aprueba', async () => {
    const { orden, id } = await usadoYPedido();
    const otra = (await prepararProduccion(entorno, 'pesoajeno')).cuenta.propietario;
    const { huella } = await fichaDeCorreccion(dueno(), id);

    expect((await otra.get(`${CORRECCIONES}/${id}`)).estado).toBe(404);
    expect((await aprobarConHuella(otra, id, huella)).estado).toBe(404);
    expect((await otra.post(`${CORRECCIONES}/${id}/rechazar`, { motivo: 'No' })).estado).toBe(404);
    expect((await pedirCorreccion(otra, orden.id, { [d.ids.lomos!]: '39' })).estado).toBe(404);
    expect((await otra.get(CORRECCIONES)).cuerpo).toEqual([]);
    expect((await otra.get(`${CORRECCIONES}/${id}/boleta`)).estado).toBe(404);
    await dueno().post(`${CORRECCIONES}/${id}/rechazar`, { motivo: 'Fin' });
  });

  it('sin la bodega del lote no se ve; sin todas las bodegas no se aprueba', async () => {
    const vitrina = await crearBodega(dueno());
    const { id } = await usadoYPedido();
    const permisos = ['ver', 'crear', 'aprobar'].map((accion) => `produccion.correcciones-de-peso.${accion}`);
    const deVitrina = await usuarioConBodegas(entorno, e, { nombres: 'Vilma', permisos, bodegaIds: [vitrina] });
    const deCocina = await usuarioConBodegas(entorno, e, { nombres: 'Mario', permisos, bodegaIds: [e.bodegaId] });
    const { huella } = await fichaDeCorreccion(dueno(), id);

    expect((await deVitrina.get(CORRECCIONES)).cuerpo).toEqual([]);
    expect((await deVitrina.get(`${CORRECCIONES}/${id}`)).estado).toBe(404);
    for (const cliente of [deVitrina, deCocina]) {
      const respuesta = await aprobarConHuella(cliente, id, huella);
      expect(respuesta.cuerpo.error.codigo).toBe('hace_falta_ver_todas_las_bodegas');
    }
    const vista = await fichaDeCorreccion(deCocina, id);
    expect(vista.huella).toBeUndefined();
    expect(JSON.stringify(vista.avisos)).not.toMatch(/conteo|ajustes_posteriores|factur/);
    await dueno().post(`${CORRECCIONES}/${id}/rechazar`, { motivo: 'Fin' });
  });

  it('la auditoría no guarda los avisos de conteos: la lee quien no ve todas las bodegas', async () => {
    const { id } = await usadoYPedido();
    const conteo = (await abrirConteo(dueno(), e.bodegaId, { fecha: '2026-12-29' })).cuerpo.id as string;
    await contar(dueno(), conteo, { articuloId: d.ids.lomos, contado: '3' });
    await anularConteo(dueno(), conteo);

    const aprobada = await aprobarCorreccion(dueno(), id);

    expect(JSON.stringify(aprobada.avisos)).toContain('conteo_anulado');
    const filas = await comoPropietario<{ anterior: unknown }>(
      `select anterior from core.auditoria where recurso = 'produccion.correcciones-de-peso' and registro_id = $1`,
      [id],
    );
    expect(filas.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(filas)).not.toMatch(/conteo_anulado|ajustes_posteriores|El conteo n/);
  });
});
