/** PRO-2: guardar lotes, con pérdidas y «Se perdió todo» (casos A1, A2, A3 y G). */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { FECHA, ORDENES, anotar, gasto, lote, loteA2, prepararLotes, saldoDe } from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import {
  articulo,
  comprar,
  crearReceta,
  publicarReceta,
  renglon,
  RECETAS,
  type EscenarioDeProduccion,
} from './soporte/escenario-de-produccion.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let aprobador: ClienteApi;

beforeAll(async () => {
  ({ e, aprobador } = await prepararLotes(entorno, 'lotes'));
});

const propietario = () => e.cuenta.propietario;

interface Simple {
  ingrediente: string;
  cantidad: string;
  rendimiento: string;
}

/** Una receta publicada de un solo ingrediente, sin sueldos ni gas. */
async function recetaSimple(producto: string, { ingrediente, cantidad, rendimiento }: Simple) {
  const unidadId = e.unidades.libra;
  const creada = await crearReceta(propietario(), {
    ...{ articuloId: producto, nombre: `Queso ${producto}`, unidadId, rendimiento },
    renglones: [renglon({ articuloId: ingrediente, cantidad, unidadId })],
  });
  expect((await publicarReceta(propietario(), creada.cuerpo.id)).estado).toBe(200);
  const ficha = await propietario().get(`${RECETAS}/${creada.cuerpo.id}`);
  return { recetaId: creada.cuerpo.id as string, renglonId: ficha.cuerpo.versiones[0].renglones[0].id as string };
}

function loteSimple(
  { recetaId, renglonId }: { recetaId: string; renglonId: string },
  { ingrediente, usada, salieron }: { ingrediente: string; usada: string; salieron: string },
) {
  return {
    ...{ claveDeCaptura: randomUUID(), recetaId, fecha: FECHA },
    ...{ bodegaDeInsumosId: e.bodegaId, bodegaDeProductoId: e.bodegaId },
    ...{ cantidadPreparada: salieron, cantidadProducida: salieron },
    consumos: [{ renglonId, articuloId: ingrediente, usada }],
  };
}

describe('guardar un lote', () => {
  it('A1: cuesta 1,340.00, entran 98 frascos a 13.6735 con su lote y vencimiento', async () => {
    const m = await prepararMermelada(e);
    const consumos = gasto(m, { fresaUsada: '80' });

    const { orden } = await anotar(propietario(), lote(e, m, { consumos }));

    expect(orden.costos).toMatchObject({ costoTotal: '1340.00', costoEsperado: '1300.00', costoPorUnidad: '13.67' });
    expect(orden).toMatchObject({ estado: 'terminada', venceEl: '2027-06-26', perdidas: [] });
    // El correlativo de lotes no reinicia por año: no se escribe un año 0.
    expect(orden.loteCodigo).toBe(`L-${orden.numero}`);
    expect(await saldoDe(m.producto)).toMatchObject({ cantidad: '98.0000' });
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '120.0000' });
  });

  it('A2: lo perdido y lo dañado salen por ajuste; aprobados, quedan 98 a 1,274.00', async () => {
    const m = await prepararMermelada(e);

    const { orden } = await anotar(propietario(), loteA2(e, m));
    expect(orden.costos.costoTotal).toBe('1300.00');
    expect(orden.perdidas).toMatchObject([{ estado: 'por_aprobar' }]);
    expect((await aprobarAjuste(aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);

    expect(await saldoDe(m.producto)).toEqual({ cantidad: '98.0000', valor: '1274.00' });
    expect(await saldoDe(m.fresa)).toEqual({ cantidad: '120.0000', valor: '960.00' });
  });

  it('A3 y «Se perdió todo»: nada entra y los sueldos no van al costo', async () => {
    const m = await prepararMermelada(e);
    const consumos = [
      { renglonId: m.renglones.fresa, articuloId: m.fresa, perdida: '80', causa: 'caso_fortuito' },
      { renglonId: m.renglones.azucar, articuloId: m.azucar, perdida: '40', causa: 'caso_fortuito' },
      { renglonId: m.renglones.pectina, articuloId: m.pectina, perdida: '500', causa: 'caso_fortuito' },
    ];

    const { orden } = await anotar(propietario(), lote(e, m, { cantidadProducida: '0', consumos }));

    expect(orden.costos).toMatchObject({ costoTotal: '0.00', manoDeObra: '0.00', costoPorUnidad: null });
    expect(orden.loteId).toBeNull();
    expect((await aprobarAjuste(aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);
    expect(await saldoDe(m.fresa)).toEqual({ cantidad: '120.0000', valor: '960.00' });
  });

  it('G: el queso en maduración es el ingrediente del curado y cada libra sale a 75.00', async () => {
    const { libra } = e.unidades;
    const leche = await articulo(e, libra);
    const tierno = await articulo(e, libra);
    const curado = await articulo(e, libra);
    await comprar(e, { articuloId: leche, cantidad: '100', costoTotal: '600.00' });
    const primero = await recetaSimple(tierno, { ingrediente: leche, cantidad: '100', rendimiento: '10' });
    const segundo = await recetaSimple(curado, { ingrediente: tierno, cantidad: '10', rendimiento: '8' });

    await anotar(propietario(), loteSimple(primero, { ingrediente: leche, usada: '100', salieron: '10' }));
    const datos = loteSimple(segundo, { ingrediente: tierno, usada: '10', salieron: '8' });
    const { orden } = await anotar(propietario(), datos);

    expect(orden.costos).toMatchObject({ costoTotal: '600.00', costoPorUnidad: '75.00' });
    expect(orden.loteId).toBeNull();
  });

  it('pide explicar lo que se aparta y no mueve nada hasta que se explica', async () => {
    const m = await prepararMermelada(e);
    const datos = lote(e, m, { cantidadProducida: '80', consumos: gasto(m, { fresaUsada: '90' }) });

    const rechazado = await propietario().post(ORDENES, datos);

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'falta_explicar_la_diferencia',
      detalles: { rendimiento: true, ingredientes: [{ nombre: 'Fresa' }] },
    });
    expect(await saldoDe(m.fresa)).toMatchObject({ cantidad: '200.0000' });
  });
});

describe('la clave de captura', () => {
  it('el doble toque, aun a la vez, anota un solo lote; con otro contenido se rechaza', async () => {
    const m = await prepararMermelada(e);
    const datos = lote(e, m);

    const [uno, otro] = await Promise.all([anotar(propietario(), datos), anotar(propietario(), datos)]);
    const distinto = await propietario().post(ORDENES, { ...datos, cantidadProducida: '99' });

    expect(uno.orden.id).toBe(otro.orden.id);
    expect(distinto.estado).toBe(409);
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_captura_repetida');
    expect(await saldoDe(m.producto)).toMatchObject({ cantidad: '98.0000' });
  });
});

describe('lo que pide «Hice un lote»', () => {
  it('ofrece las recetas por lote y las bodegas, y trae lleno lo que debería salir', async () => {
    const m = await prepararMermelada(e);

    const opciones = await propietario().get(`${ORDENES}/para-anotar`);
    const propuesta = await propietario().get(`${ORDENES}/propuesta?recetaId=${m.recetaId}&fecha=${FECHA}`);

    expect(opciones.cuerpo.recetas.map((r: { id: string }) => r.id)).toContain(m.recetaId);
    expect(opciones.cuerpo.bodegas.map((b: { id: string }) => b.id)).toContain(e.bodegaId);
    expect(propuesta.estado).toBe(200);
    expect(propuesta.cuerpo).toMatchObject({ preparada: '100.0000', venceEl: '2027-06-26' });
    expect(propuesta.cuerpo.ingredientes[0].opciones[0]).toMatchObject({ articuloId: m.fresa, cantidad: '75.0000' });
  });
});
