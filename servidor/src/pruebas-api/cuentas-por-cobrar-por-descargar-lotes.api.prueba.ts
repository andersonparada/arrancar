/** VCJ-6, puntos 3 y 6 y prueba 4: la bandeja reparte una línea en varios lotes y no la saca dos veces. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articuloConLotes,
  AYER,
  descargar,
  enElLote,
  lineaPendiente,
  permitirVencidos,
  rastrosDeVencido,
  venderDelLote,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import {
  anular,
  articuloALaVenta,
  autorizarVencido,
  existenciaDe,
  ingresar,
  prepararDescarga,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'PorDescargarLotes');
});

/** Ocho unidades vendidas de un lote que tiene cinco, con otro lote de cinco. */
async function ochoConDosLotesDeCinco() {
  const { articuloId, productoId, lote } = await articuloConLotes(e);
  const [vendido, otro] = [await lote(null, 5), await lote(null, 5)];
  const venta = await venderDelLote(e, { productoId, loteId: vendido, cantidad: 8 });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const { lineaId } = await lineaPendiente(e, venta.cuerpo.id);
  return { articuloId, vendido, otro, venta: venta.cuerpo, lineaId };
}

const reparto = (primero: string, segundo: string, [a, b]: [string, string]) => [
  { loteId: primero, cantidad: a },
  { loteId: segundo, cantidad: b },
];

describe('una línea repartida en varios lotes', () => {
  it('guarda el lote vendido, exige la suma exacta y deja rastro de que salió de otro', async () => {
    const { vendido, otro, venta, lineaId } = await ochoConDosLotesDeCinco();

    const pendiente = await lineaPendiente(e, venta.id);
    const corta = await descargar(e, [{ lineaId, lotes: reparto(vendido, otro, ['5', '2']) }]);
    const hecha = await descargar(e, [{ lineaId, lotes: reparto(vendido, otro, ['5', '3']) }]);

    expect(pendiente).toMatchObject({ lotesVendidos: [{ loteId: vendido }] });
    expect(corta).toMatchObject([{ descargada: false, codigo: 'reparto_de_lotes_incorrecto' }]);
    expect(hecha, JSON.stringify(hecha)).toMatchObject([{ descargada: true }]);
    expect([await enElLote(vendido), await enElLote(otro)]).toEqual([0, 2]);
    expect(await salidasDe(lineaId)).toHaveLength(1);
    const rastro = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where registro_id = $1 and accion = 'corregir'`,
      [venta.id],
    );
    expect(rastro).toMatchObject([{ motivo: 'Salió de un lote distinto al vendido' }]);
  });

  it('un lote vencido que no alcanza no sale ni se audita', async () => {
    await permitirVencidos(entorno, e.cuenta.empresaId);
    const { productoId, lote } = await articuloConLotes(e);
    const loteId = await lote(null, 0);
    const venta = (await venderDelLote(e, { productoId, loteId, cantidad: 2 })).cuerpo;
    const { lineaId } = await lineaPendiente(e, venta.id);
    const vencido = await lote(AYER, 1);
    const lotes = [{ loteId: vencido, cantidad: '2' }];

    const autorizacion = await autorizarVencido(
      e,
      { tipo: 'descarga', lineaId, lotes, motivoDeLoteVencido: 'reciclaje' },
      { quien: e.cuenta.propietario },
    );
    const resultado = await descargar(e, [{ lineaId, lotes, motivoDeLoteVencido: 'reciclaje' }]);

    expect(autorizacion.cuerpo.error.codigo).toBe('lote_vencido_insuficiente');
    expect(resultado).toMatchObject([{ descargada: false, codigo: 'lote_vencido_insuficiente' }]);
    expect(await lineaPendiente(e, venta.id)).toMatchObject({ lineaId });
    expect(await rastrosDeVencido(venta.id)).toEqual([]);
  });
});

describe('a la vez', () => {
  it('dos descargas de la misma línea sacan la mercadería una sola vez', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    const { lineaId } = await lineaPendiente(e, venta.id);
    await ingresar(e, { articuloId, cantidad: 10 });

    const resultados = await Promise.all([descargar(e, [{ lineaId }]), descargar(e, [{ lineaId }])]);

    expect(resultados.map(([r]) => r.descargada).sort()).toEqual([false, true]);
    expect(await existenciaDe(articuloId)).toBe(8);
    expect(await salidasDe(lineaId)).toHaveLength(1);
  });

  it('descargar mientras se anula la venta no deja mercadería fuera', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    const { lineaId } = await lineaPendiente(e, venta.id);
    await ingresar(e, { articuloId, cantidad: 10 });

    const [, anulada] = await Promise.all([
      descargar(e, [{ lineaId }]),
      anular(e, venta, { mercaderia: { volvio: true } }),
    ]);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(10);
    expect((await salidasDe(lineaId)).filter((salida) => salida.estado !== 'anulado')).toEqual([]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
