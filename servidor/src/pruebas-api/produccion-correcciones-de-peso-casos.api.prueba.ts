/** Casos de la revisión de D2: facturas, bodegas que no se ven, traslados, todo dañado, un producto y lotes anulados. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { crearBodega, salida } from './soporte/escenario-de-kardex.js';
import { ORDENES, anotar, anular, lote as loteDeUno, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  PESOS,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import { trasladar } from './soporte/escenario-de-traslados.js';

const CORRECCIONES = '/api/produccion/correcciones';
const entorno = usarEntornoApi();

let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let d: Despiece;
let cortador: ClienteApi;

const dueno = () => h.e.cuenta.propietario;
const ficha = async (cliente: ClienteApi, id: string) => (await cliente.get(`${CORRECCIONES}/${id}`)).cuerpo;
const codigos = (cuerpo: { avisos: { codigo: string }[] }) => cuerpo.avisos.map((a) => a.codigo);

async function sacar(articuloId: string, cantidad: string, { bodegaId = h.e.bodegaId, loteId = '' } = {}) {
  const renglones = [{ articuloId, cantidad, ...(loteId ? { loteId } : {}) }];
  const respuesta = await salida(dueno(), h.e, { bodegaId, fecha: '2026-12-29', renglones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

const pedir = (ordenId: string, articuloId: string, cantidadCorrecta: string) =>
  cortador.post(`${ORDENES}/${ordenId}/correcciones`, {
    ...{ claveDeCaptura: randomUUID(), motivo: 'La báscula se leyó mal', comprobacion: 'Se volvió a pesar' },
    productos: [{ articuloId, cantidadCorrecta }],
  });

async function pedida(ordenId: string, articuloId: string, cantidadCorrecta: string): Promise<string> {
  const respuesta = await pedir(ordenId, articuloId, cantidadCorrecta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id;
}

/** Un faltante de `cantidad` aprobado; al llamar lo que devuelve, se anota su factura. */
async function faltante(articuloId: string, cantidad: string, loteId?: string) {
  const lineas = [{ articuloId, cantidad: `-${cantidad}`, loteId }];
  const registrado = await registrarAjuste(dueno(), { bodegaId: h.e.bodegaId, fecha: '2026-12-29', lineas });
  const aprobado = await aprobarAjuste(h.aprobador, registrado.cuerpo.id);
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
  return async () => {
    const facturado = await dueno().put(`${AJUSTES}/${registrado.cuerpo.id}/factura`, {
      ...{ serieFel: 'A', numeroFel: '123', autorizacionFel: randomUUID(), motivo: null },
      lineas: aprobado.cuerpo.lineas.map((l: { id: string }) => l.id),
    });
    expect(facturado.estado, JSON.stringify(facturado.cuerpo)).toBe(200);
  };
}

async function aprobar(id: string) {
  const { huella } = await ficha(dueno(), id);
  const confirmaciones = { errorDePeso: true, noEsLaMismaDiferencia: true };
  const respuesta = await dueno().post(`${CORRECCIONES}/${id}/aprobar`, { huella, confirmaciones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

/** Un lote de la canal con cinco libras de lomo ya vendidas. */
async function loteUsado() {
  await comprarBase(h.e, d);
  const orden = (await anotar(cortador, loteDeVarios(h.e, d))).orden;
  await sacar(d.ids.lomos!, '5');
  return orden as { id: string };
}

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'casosdepeso');
  d = await prepararDespiece(h.e, { salen: CANAL, normal: null });
  const permisos = ['ver', 'crear'].map((a) => `produccion.correcciones-de-peso.${a}`);
  cortador = await usuarioConBodegas(entorno, h.e, {
    ...{ nombres: 'Carlos', bodegaIds: [h.e.bodegaId] },
    permisos: [...permisos, 'produccion.ordenes.crear', 'produccion.ordenes.ver'],
  });
}, 120_000);

describe('lo que ve quien aprueba', () => {
  let id: string;
  let orden: { id: string };

  it('un faltante pendiente de factura no avisa; ya facturado, sí (J7)', async () => {
    orden = await loteUsado();
    const facturar = await faltante(d.ids.lomos!, '2');
    id = await pedida(orden.id, d.ids.lomos!, '40');
    expect(codigos(await ficha(dueno(), id))).not.toContain('salida_facturada');

    await facturar();
    const { avisos } = await ficha(dueno(), id);

    expect(avisos.find((a: { codigo: string }) => a.codigo === 'salida_facturada')?.texto).toContain(
      'Consulte a su contador',
    );
  });

  it('con una sola bodega no se revelan conteos, ajustes ni facturas, tampoco ya aprobada', async () => {
    const aprobada = await aprobar(id);
    expect(codigos(aprobada)).toEqual(expect.arrayContaining(['ajustes_posteriores', 'salida_facturada']));

    const suya = await ficha(cortador, id);
    const lista = (await cortador.get(`${CORRECCIONES}?ordenId=${orden.id}`)).cuerpo;

    for (const vista of [suya, lista[0]]) {
      expect(codigos(vista)).toContain('baja_el_peso');
      expect(codigos(vista)).not.toContain('ajustes_posteriores');
      expect(codigos(vista)).not.toContain('salida_facturada');
    }
  });

  it('la ficha dice el peso original, las correcciones anteriores y los días del lote (O7)', async () => {
    const segunda = await pedida(orden.id, d.ids.lomos!, '38');

    const cuerpo = await ficha(dueno(), segunda);

    expect(cuerpo).toMatchObject({ fechaDelLote: '2026-12-28', correccionesAnteriores: 1 });
    expect(cuerpo.diasDesdeElLote).toBeGreaterThanOrEqual(0);
    expect(cuerpo.renglones[0]).toMatchObject({
      ...{ cantidadOriginal: `${PESOS.lomos}.0000`, cantidadAnterior: '40.0000', cantidadCorrecta: '38.0000' },
    });
    expect((await ficha(dueno(), id)).correccionesAnteriores).toBe(0);
  });
});

describe('un lote de un solo producto', () => {
  it('con un faltante ya facturado avisa, aunque el costo total del lote no cambie (J7)', async () => {
    const m = await prepararMermelada(h.e);
    const orden = (await anotar(cortador, loteDeUno(h.e, m))).orden;
    const [delLote] = await comoPropietario<{ id: string }>('select id from inventarios.lotes where articulo_id = $1', [
      m.producto,
    ]);
    const facturar = await faltante(m.producto, '10', delLote!.id);
    await facturar();

    const id = await pedida(orden.id, m.producto, '90');

    expect(codigos(await ficha(dueno(), id))).toContain('salida_facturada');
  });
});

describe('lotes que antes no se podían corregir', () => {
  it('trasladado a otra bodega ya cuenta como usado', async () => {
    await comprarBase(h.e, d);
    const orden = (await anotar(cortador, loteDeVarios(h.e, d))).orden;
    const vitrina = await crearBodega(dueno());
    const enviado = await trasladar(dueno(), {
      ...{ origen: h.e.bodegaId, destino: vitrina, fecha: '2026-12-29' },
      renglones: [{ articuloId: d.ids.primera!, cantidad: '100' }],
    });
    expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(201);
    await sacar(d.ids.primera!, '10', { bodegaId: vitrina });

    expect((await pedir(orden.id, d.ids.lomos!, '40')).estado).toBe(201);
  });

  it('con un corte todo dañado se aprueba la corrección de otro', async () => {
    await comprarBase(h.e, d);
    const { hueso, ...salieron } = PESOS;
    const datos = loteDeVarios(h.e, d, { salieron, danado: { hueso: hueso! } });
    const orden = (await anotar(cortador, datos)).orden;
    await sacar(d.ids.lomos!, '5');

    const aprobada = await aprobar(await pedida(orden.id, d.ids.lomos!, '40'));

    expect(aprobada.estado).toBe('aprobada');
  });
});

describe('después de corregir', () => {
  it('un lote de un solo producto muestra lo corregido en la ficha, la lista y su costo por unidad', async () => {
    const m = await prepararMermelada(h.e);
    const orden = (await anotar(cortador, loteDeUno(h.e, m))).orden;
    const [delLote] = await comoPropietario<{ id: string }>('select id from inventarios.lotes where articulo_id = $1', [
      m.producto,
    ]);
    await sacar(m.producto, '10', { loteId: delLote!.id });

    await aprobar(await pedida(orden.id, m.producto, '90'));

    const { cuerpo } = await dueno().get(`${ORDENES}/${orden.id}`);
    const enLista = (await dueno().get(ORDENES)).cuerpo.find((o: { id: string }) => o.id === orden.id);
    expect([cuerpo.cantidadProducida, enLista.cantidadProducida]).toEqual(['90.0000', '90.0000']);
    const porUnidad = (Number(cuerpo.costos.costoTotal) / 90).toFixed(2);
    expect(Number(cuerpo.costos.costoPorUnidad).toFixed(2)).toBe(porUnidad);
  });

  it('anulado el lote, su corrección sigue en el reporte como anulada y sin efecto en costo', async () => {
    const orden = await loteUsado();
    const id = await pedida(orden.id, d.ids.lomos!, '40');
    await aprobar(id);
    const anulado = await anular(dueno(), orden.id);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);

    const ruta = '/api/inventarios/reportes/ajustes-y-faltantes?desde=2026-01-01&hasta=2027-12-31';
    const { cuerpo } = await dueno().get(ruta);

    const filas = cuerpo.filas
      .map((f: { celdas: Record<string, string> }) => f.celdas)
      .filter((celdas: Record<string, string>) => celdas.estado?.includes('corrección anulada'));
    expect(filas).toHaveLength(1);
    expect(filas[0].autorizo).toContain('aprobó');
    expect(filas[0].autorizo).toContain('Anulada el');
    expect(filas[0].autorizo).toContain('Se anuló el lote');
    expect(filas[0].efectoEnCosto ?? null).toBeNull();
  });
});
