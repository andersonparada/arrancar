/**
 * «Me llegó» (ME-LLEGO, B3), correcciones de la revisión: lo devuelto antes de la factura, devolver y rebajar con nota
 * lo ligado, deshacer una liga posterior a la factura del recibo, anular mientras se liga y los envíos repetidos.
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import {
  bien,
  CON_IVA,
  cuerpoDeLiga,
  EscenarioDeLigas,
  FUERA_DEL_LIBRO,
  mal,
  RECIBO,
  RUTA_LIGAS,
} from './soporte/escenario-de-ligas.js';
import { anotar, cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import {
  lineaDeInventario,
  porRecibir,
  RUTA_DEVOLUCIONES,
  RUTA_REBAJAS,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let promedio: EscenarioDeLigas;
let peps: EscenarioDeLigas;

beforeAll(async () => {
  promedio = await EscenarioDeLigas.preparar(entorno, 'arreglos');
  peps = await EscenarioDeLigas.preparar(entorno, 'arreglospeps');
  await bien(peps.propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' }));
  const clave = 'inventarios.ajustes.aprobar_lo_propio';
  for (const l of [promedio, peps]) await fijarVariable(entorno, l.base, { clave, valor: true });
});

afterAll(async () => {
  for (const l of [promedio, peps]) expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
});

const haceDias = (dias: number) =>
  new Date(Date.parse(`${HOY}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

/** Sin crédito de IVA se estima con él: Q11,200.00 son Q280.00 por unidad; la factura con IVA baja a Q250.00. */
const SENTIDOS = [
  { sentido: 'costó más', regimen: 'general', porUnidad: 285.6, cambios: {}, saldo: '8925.00' },
  { sentido: 'costó menos', regimen: 'pequeno_contribuyente', porUnidad: 280, cambios: CON_IVA, saldo: '8750.00' },
];
const total = (porUnidad: number, unidades: number) => (porUnidad * unidades).toFixed(2);

/** Llegan 40 hace nueve días y 5 se devuelven hace cinco, antes de que llegue la factura. */
async function llegadaConDevolucion(l: EscenarioDeLigas, regimen: string) {
  const e = await l.proveedor(regimen);
  const articuloId = await l.articulo();
  const entrada = await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }], { fecha: haceDias(9) });
  const movimientoId = entrada.porFacturar[0].movimientoId as string;
  const cuerpo = { ...cuerpoDeDevolucion(movimientoId, '5'), fecha: haceDias(5) };
  await bien(l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/devoluciones`, cuerpo));
  return { e, articuloId, entrada, movimientoId };
}

async function ligarFacturaDe(
  l: EscenarioDeLigas,
  llegada: { e: EscenarioDeRecepciones; movimientoId: string },
  datos: { total: string; cantidad: string; cambios?: Record<string, unknown> },
) {
  const factura = await l.factura(llegada.e, [datos.total], datos.cambios);
  const liga = { movimientoId: llegada.movimientoId, cantidad: datos.cantidad, motivo: 'Precio' };
  const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, liga);
  return { factura, cuerpo, liga: await bien(l.ligar(cuerpo)) };
}

/** Una nota de crédito de la factura, con su línea de inventario. */
const notaDe = (l: EscenarioDeLigas, e: EscenarioDeRecepciones, datos: { facturaId: string; monto: string }) =>
  l.factura(e, [datos.monto], {
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: datos.facturaId },
    lineas: [lineaDeInventario(e, datos.monto, { esInventario: false })],
  });

describe.each([
  ['promedio', () => promedio],
  ['PEPS', () => peps],
])('lo devuelto antes de la factura no se lleva parte de la diferencia (%s)', (_metodo, escenario) => {
  it.each(SENTIDOS)('caso 15 con fechas distintas: $sentido', async ({ regimen, porUnidad, cambios, saldo }) => {
    const l = escenario();
    const llegada = await llegadaConDevolucion(l, regimen);

    const { liga } = await ligarFacturaDe(l, llegada, { total: total(porUnidad, 35), cantidad: '35', cambios });

    expect(liga.ajuste.yaSalido).toBe('0.00');
    expect(await l.saldo(llegada.articuloId)).toMatchObject({ saldoCantidad: '35.0000', saldoValor: saldo });
  });

  it('la bonificación de 2 después de devolver 5 baja 500 en bodega', async () => {
    const l = escenario();
    const { articuloId, entrada, movimientoId } = await llegadaConDevolucion(l, 'general');

    await bien(
      l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, {
        ...{ claveDeIdempotencia: randomUUID(), fecha: HOY, claseDeBaja: 'bonificacion' },
        ...{ motivo: 'Dos de regalo', soporte: 'Vale 9' },
        renglones: [{ movimientoDeEntradaId: movimientoId, cantidad: '2' }],
      }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '35.0000', saldoValor: '8250.00' });
  });
});

describe.each([
  ['promedio', () => promedio],
  ['PEPS', () => peps],
])('devolver con nota de crédito lo ya ligado (%s)', (_metodo, escenario) => {
  it.each(SENTIDOS)('$sentido: sale a lo que cobró la factura', async ({ regimen, porUnidad, cambios, saldo }) => {
    const l = escenario();
    const llegada = await l.entrada('11200.00', '40', regimen);
    const { factura } = await ligarFacturaDe(l, llegada, { total: total(porUnidad, 40), cantidad: '40', cambios });
    const facturaId = factura.documentoId;
    const nota = await notaDe(l, llegada.e, { facturaId, monto: total(porUnidad, 5) });

    await bien(
      l.propietario.post(RUTA_DEVOLUCIONES, {
        ...{ fecha: HOY, lineaId: nota.lineaIds[0]! },
        renglones: [{ movimientoDeEntradaId: llegada.movimientoId, cantidad: '5' }],
      }),
    );

    expect(await l.saldo(llegada.articuloId)).toMatchObject({ saldoCantidad: '35.0000', saldoValor: saldo });
    expect((await porRecibir(llegada.e)).filter((x) => x.lineaId === nota.lineaIds[0])).toEqual([]);
  });
});

describe('una rebaja con nota sobre una entrada ligada a dos líneas', () => {
  it('rebaja el monto completo una sola vez', async () => {
    const l = promedio;
    const { e, articuloId, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['7140.00', '4116.00']);
    const entradas = [{ movimientoId }];
    await bien(
      l.ligar({
        claveDeIdempotencia: randomUUID(),
        documentoDeCompraId: factura.documentoId,
        motivoDeLaDiferencia: 'Dos precios',
        lineas: [
          { lineaId: factura.lineaIds[0]!, cantidadFacturada: '25', entradas },
          { lineaId: factura.lineaIds[1]!, cantidadFacturada: '15', entradas },
        ],
      }),
    );
    const nota = await notaDe(l, e, { facturaId: factura.documentoId, monto: '112.00' });

    await bien(l.propietario.post(RUTA_REBAJAS, { fecha: HOY, lineaId: nota.lineaIds[0]!, monto: '100.00' }));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '9950.00' });
  });
});

const DOCUMENTOS = '/api/libro-de-compras/documentos';

describe('una liga hecha después de la factura del recibo', () => {
  it('se deshace, y después se puede anular la factura', async () => {
    const l = promedio;
    const { e, articuloId, movimientoId } = await l.entrada();
    const recibo = await l.factura(e, ['11200.00'], {
      ...RECIBO,
      ...FUERA_DEL_LIBRO,
    });
    const { documento } = await bien(
      l.propietario.post(`${DOCUMENTOS}/${recibo.documentoId}/factura?ensayo=false`, {
        ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: '901', autorizacionFel: randomUUID() },
        ...{ nitEmisor: l.nitDe(e), fechaEmision: HOY, fechaRecepcion: HOY, total: '11200.00' },
        datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
      }),
    );
    const datos = { movimientoId, cantidad: '40', motivo: 'Con recibo' };
    const liga = await bien(l.ligar(cuerpoDeLiga(recibo.documentoId, recibo.lineaIds[0]!, datos)));

    await bien(l.propietario.post(`${RUTA_LIGAS}/${liga.ligaId}/anular`, { motivo: 'Era otra' }));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    const anular = { causa: 'error_de_captura', motivo: 'Mal anotada' };
    await bien(l.propietario.post(`${DOCUMENTOS}/${documento.id}/anular`, anular));
  });
});

/** Hasta que alguna conexión de esta base esté esperando un candado. */
async function esperarBloqueo(): Promise<void> {
  for (let intento = 0; intento < 100; intento += 1) {
    const [fila] = await consultar<{ total: string }>(
      "select count(*) as total from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'",
    );
    if (Number(fila!.total) > 0) return;
    await new Promise((seguir) => setTimeout(seguir, 50));
  }
}

describe('ligar mientras anulan la factura', () => {
  it('espera el candado, ve la anulación y no liga', async () => {
    const l = promedio;
    const { e, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '40' });
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query(
        `update libro_de_compras.documentos set estado = 'anulado', anulado_en = now(), anulado_por = $2,
           motivo_de_anulacion = 'Mal anotada', causa_de_anulacion = 'error_de_captura' where id = $1`,
        [factura.documentoId, randomUUID()],
      );
      const pendiente = l.ligar(cuerpo).then((r) => r);
      await esperarBloqueo();
      await conexion.query('commit');
      await mal(pendiente, 'documento_que_no_se_liga');
    } finally {
      await conexion.end();
    }
  });
});

describe('un envío repetido no se aplica dos veces', () => {
  it('una liga parcial devuelve la misma; con otros datos se rechaza', async () => {
    const l = promedio;
    const { e, entrada, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '40' });
    cuerpo.lineas[0]!.entradas = [{ movimientoId, cantidad: '10' } as { movimientoId: string }];

    const [primera, segunda] = await Promise.all([bien(l.ligar(cuerpo)), bien(l.ligar(cuerpo))]);

    expect(segunda).toEqual(primera);
    expect(await l.detalle(entrada.id)).toMatchObject({ porFacturar: [{ porFacturar: '30.0000' }] });
    await mal(l.ligar({ ...cuerpo, motivoDeLaDiferencia: 'Otra cosa' }), 'conflicto');
  });

  it('una baja parcial quita una sola vez; con otros datos se rechaza', async () => {
    const l = promedio;
    const { articuloId, entrada, movimientoId } = await l.entrada();
    const cuerpo = {
      ...{ claveDeIdempotencia: randomUUID(), fecha: HOY, claseDeBaja: 'bonificacion' },
      ...{ motivo: 'Dos de regalo', soporte: 'Vale 9' },
      renglones: [{ movimientoDeEntradaId: movimientoId, cantidad: '2' }],
    };
    const dar = (datos = cuerpo) => l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, datos);

    await Promise.all([bien(dar()), bien(dar())]);

    expect(await l.detalle(entrada.id)).toMatchObject({ porFacturar: [{ porFacturar: '38.0000' }] });
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '9500.00' });
    await mal(dar({ ...cuerpo, motivo: 'Otra' }), 'conflicto');
  });
});
