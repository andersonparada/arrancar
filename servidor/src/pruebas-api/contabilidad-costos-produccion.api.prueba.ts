/** PRO-5: lo que cambia después del lote: diferencias, poner al día, deshacer y anular (casos B y F). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { comprar as comprarConFactura } from './soporte/escenario-de-notas.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { FECHA, anotar, anular, gasto, lote, loteA2, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { articulo, comprar, crearReceta, publicarReceta, renglon } from './soporte/escenario-de-produccion.js';

const COSTOS = '/api/produccion/costos';
const FLETES = '/api/inventarios/costos-adicionales';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'costosdelotes');
});

const propietario = () => h.e.cuenta.propietario;
const CUENTAS = ['variacion', 'producto', 'perdidas'] as const;
const cambios = (trabajo: () => Promise<unknown>) => h.cambios([...CUENTAS], trabajo);

/** La fresa pasa de 8.00 a 8.50 con una compra anterior al lote que se anota tarde. */
const encarecerLaFresa = (m: Mermelada) =>
  comprar(h.e, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });

async function ponerAlDia() {
  const respuesta = await propietario().post(`${COSTOS}/poner-al-dia`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { actualizaciones: number; lotesPendientes: number };
}

const consultar = async () => (await propietario().get(COSTOS)).cuerpo;

const deshacer = async (actualizacionId: string) => {
  const ruta = `${COSTOS}/actualizaciones/${actualizacionId}/deshacer`;
  expect((await propietario().post(ruta, { motivo: 'Me equivoqué' })).estado).toBe(204);
};

describe('cambia el costo de un ingrediente ya usado (caso B)', () => {
  it('A1: 40.00 quedan en la variación y al poner al día pasan al producto; deshacer y anular vuelven a 0.00', async () => {
    const m = await prepararMermelada(h.e);
    let ordenId = '';
    await cambios(async () => {
      const datos = lote(h.e, m, { consumos: gasto(m, { fresaUsada: '80' }) });
      ordenId = (await anotar(propietario(), datos)).orden.id;
    });

    expect(await cambios(() => encarecerLaFresa(m))).toEqual([4_000, 0, 0]);
    expect((await consultar()).pendientes).toMatchObject([{ ordenId, monto: '40.00' }]);
    expect(await cambios(ponerAlDia)).toEqual([-4_000, 4_000, 0]);
    const { pendientes, actualizaciones } = await consultar();
    expect(pendientes).toEqual([]);
    expect(actualizaciones).toMatchObject([{ ordenId, monto: '40.00', estado: 'vigente' }]);

    expect(await cambios(() => deshacer(actualizaciones[0].id))).toEqual([4_000, -4_000, 0]);
    expect((await consultar()).pendientes).toMatchObject([{ monto: '40.00' }]);
    await ponerAlDia();
    // Anular deshace la puesta al día y el lote: la variación y el producto quedan como antes de anotarlo.
    expect(await cambios(async () => expect((await anular(propietario(), ordenId)).estado).toBe(200))).toEqual([
      0, -138_000, 0,
    ]);
    expect((await consultar()).pendientes).toEqual([]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('A2: lo de la fresa dañada va directo a faltantes y lo de los frascos dañados sale al poner al día', async () => {
    const m = await prepararMermelada(h.e);
    const { orden } = await anotar(propietario(), loteA2(h.e, m));
    expect((await aprobarAjuste(h.aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);

    expect(await cambios(() => encarecerLaFresa(m))).toEqual([3_750, 0, 250]);
    expect(await cambios(ponerAlDia)).toEqual([-3_750, 3_675, 75]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('anular un lote sin ponerlo al día, con la pérdida ya aprobada, deja la variación en 0.00', async () => {
    const m = await prepararMermelada(h.e);
    // Quien anotó la pérdida no puede anular su propio ajuste: lo anula otra persona.
    const otro = await usuarioConBodegas(entorno, h.e, {
      ...{ nombres: 'Otto', bodegaIds: [h.e.bodegaId] },
      permisos: ['produccion.ordenes.anular', 'inventarios.ajustes.ver', 'inventarios.ajustes.anular'],
    });
    const [variacion] = await cambios(async () => {
      const { orden } = await anotar(propietario(), loteA2(h.e, m));
      expect((await aprobarAjuste(h.aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);
      await encarecerLaFresa(m);
      const anulado = await anular(otro, orden.id);
      expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    });

    expect(variacion).toBe(0);
    expect((await consultar()).pendientes).toEqual([]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('A3: se quemó todo; no hay lote en bodega y lo que cambia va directo a su pérdida', async () => {
    const m = await prepararMermelada(h.e);
    const consumos = [{ renglonId: m.renglones.fresa, articuloId: m.fresa, perdida: '80', causa: 'caso_fortuito' }];
    const { orden } = await anotar(propietario(), lote(h.e, m, { cantidadProducida: '0', consumos }));
    expect((await aprobarAjuste(h.aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);

    expect(await cambios(() => encarecerLaFresa(m))).toEqual([0, 0, 4_000]);
    expect((await consultar()).pendientes).toEqual([]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });
});

describe('un flete que llega tarde', () => {
  it('su parte ya consumida espera en la variación; anularlo y poner al día la deja en 0.00', async () => {
    const m = await prepararMermelada(h.e);
    // El flete solo se reparte entre entradas de una compra con factura.
    const { entradaId } = await comprarConFactura(h.base.e, m.fresa, { cantidad: '200', costo: 1600 });
    await anotar(propietario(), lote(h.e, m, { consumos: gasto(m, { fresaUsada: '80' }) }));
    let documentoId = '';

    const total = await cambios(async () => {
      const [enEspera] = await cambios(async () => {
        const flete = await propietario().post(FLETES, {
          ...{ fecha: FECHA, soporte: 'Recibo 1', monto: '40.00', base: 'valor', lineaId: null },
          entradas: [{ movimientoDeEntradaId: entradaId, parte: null }],
        });
        expect(flete.estado, JSON.stringify(flete.cuerpo)).toBe(201);
        documentoId = flete.cuerpo.documentoId ?? flete.cuerpo.id;
      });
      expect(enEspera).toBeGreaterThan(0);
      expect(await cambios(ponerAlDia)).toEqual([-enEspera!, enEspera, 0]);
      const anulado = await propietario().post(`${FLETES}/${documentoId}/anular`, { motivo: 'No era de aquí' });
      expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
      expect(await cambios(ponerAlDia)).toEqual([enEspera, -enEspera!, 0]);
    });

    expect(total).toEqual([0, 0, 0]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });
});

describe('lo que cambió en dos meses', () => {
  it('son dos puestas al día, cada una con su fecha, y anular el lote deja la variación en 0.00', async () => {
    const m = await prepararMermelada(h.e);
    const { entradaId } = await comprarConFactura(h.base.e, m.fresa, { cantidad: '200', costo: 1600, dias: 100 });
    let ordenId = '';
    const total = await cambios(async () => {
      ordenId = (await anotar(propietario(), lote(h.e, m, { fecha: '2026-11-28' }))).orden.id;
      await encarecerLaFresa(m);
      const flete = await propietario().post(FLETES, {
        ...{ fecha: FECHA, soporte: 'Recibo 2', monto: '40.00', base: 'valor', lineaId: null },
        entradas: [{ movimientoDeEntradaId: entradaId, parte: null }],
      });
      expect(flete.estado, JSON.stringify(flete.cuerpo)).toBe(201);
      expect(await ponerAlDia()).toEqual({ actualizaciones: 2, lotesPendientes: 0 });
      const { actualizaciones } = await consultar();
      const delLote = actualizaciones.filter((una: { ordenId: string }) => una.ordenId === ordenId);
      expect(delLote.map((una: { fecha: string }) => una.fecha).sort()).toEqual(['2026-11-28', FECHA]);
      expect((await anular(propietario(), ordenId)).estado).toBe(200);
    });

    expect(total[0]).toBe(0);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });
});

/** Otra receta que usa como ingrediente lo que sale del lote de mermelada. */
async function recetaConMermelada(mermeladaId: string) {
  const { unidad } = h.e.unidades;
  const producto = await articulo(h.e, unidad, { manejaLotes: true, tipoDeInventario: 'producto_terminado' });
  const receta = await crearReceta(propietario(), {
    ...{ articuloId: producto, nombre: `Pastel ${producto}`, unidadId: unidad, rendimiento: '10' },
    renglones: [renglon({ articuloId: mermeladaId, cantidad: '20', unidadId: unidad }, 'Mermelada')],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  expect((await publicarReceta(propietario(), receta.cuerpo.id)).estado).toBe(200);
  const version = (await propietario().get(`/api/produccion/recetas/${receta.cuerpo.id}`)).cuerpo.versiones[0];
  return { recetaId: receta.cuerpo.id as string, renglonId: version.renglones[0].id as string };
}

describe('lo producido ya se usó (caso F)', () => {
  it('lo salido va a su cuenta y lo usado en otro lote sigue la cadena hasta su producto', async () => {
    const m = await prepararMermelada(h.e);
    const { orden } = await anotar(propietario(), lote(h.e, m, { cantidadProducida: '100' }));
    const pastel = await recetaConMermelada(m.producto);
    await anotar(propietario(), {
      ...lote(h.e, m),
      ...{ recetaId: pastel.recetaId, cantidadPreparada: '10', cantidadProducida: '10' },
      consumos: [{ renglonId: pastel.renglonId, articuloId: m.producto, usada: '20' }],
    });
    const renglones = [{ articuloId: m.producto, cantidad: '30', loteId: orden.loteId }];
    const sacados = await salida(propietario(), h.e, { bodegaId: h.e.bodegaId, fecha: FECHA, renglones });
    expect(sacados.estado, JSON.stringify(sacados.cuerpo)).toBe(201);
    await encarecerLaFresa(m);

    let resultado = { actualizaciones: 0, lotesPendientes: -1 };
    const [variacion, producto] = await cambios(async () => (resultado = await ponerAlDia()));

    // +37.50 en 100 frascos: 11.25 a la cuenta de lo sacado y 26.25 al producto (7.50 por el pastel, en la segunda ronda).
    expect(resultado).toEqual({ actualizaciones: 2, lotesPendientes: 0 });
    expect([variacion, producto]).toEqual([-3_750, 2_625]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });
});
