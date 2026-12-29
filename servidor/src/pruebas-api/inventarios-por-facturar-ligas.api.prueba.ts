/**
 * «Me llegó» (ME-LLEGO, B3): ligar la factura a lo que llegó antes, con la diferencia de precio en ambos sentidos,
 * capacidad de la línea, desligar, los avisos de «Recibir» y el orden de candados (B0).
 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import '../modulos/core/contratos/inventarios-por-facturar.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { entrada as entradaDeKardex, salida } from './soporte/escenario-de-kardex.js';
import { bien, cuerpoDeLiga, EscenarioDeLigas, mal, RUTA_LIGAS } from './soporte/escenario-de-ligas.js';
import { anotar, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { porRecibir, recibir, renglonDeRecepcion } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let l: EscenarioDeLigas;
const eventos: Array<Record<string, any>> = [];

beforeAll(async () => {
  busEventos.suscribir('inventarios.entrada_facturada', (datos) => void eventos.push(datos));
  busEventos.suscribir('inventarios.entrada_desligada', (datos) => void eventos.push(datos));
  l = await EscenarioDeLigas.preparar(entorno, 'ligas');
});

afterAll(async () => {
  expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
});

/** El mismo pedido como un envío nuevo, con su propia clave. */
const otroEnvio = <T extends object>(cuerpo: T) => ({ ...cuerpo, claveDeIdempotencia: randomUUID() });
const desligar = (ligaId: string) => l.propietario.post(`${RUTA_LIGAS}/${ligaId}/anular`, { motivo: 'Era otra' });

describe('ligar la factura a lo que ya llegó', () => {
  it('la diferencia que pasa del margen pide motivo, el ensayo no guarda y al confirmar sube el costo', async () => {
    const { e, articuloId, entrada, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11760.00']);
    const datos = { movimientoId, cantidad: '40' };
    const sinMotivo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos);
    const conMotivo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { ...datos, motivo: 'Subió' });

    await mal(l.ligar(sinMotivo), 'diferencia_pide_motivo');
    const ensayo = await bien(l.ligar(conMotivo, true));
    expect(ensayo).toMatchObject({ ligaId: null, ajuste: { enBodega: '500.00', yaSalido: '0.00' } });
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });

    const liga = await bien(l.ligar(conMotivo));
    expect(liga.renglones).toMatchObject([{ costoRecibido: '10000.00', costoFacturado: '10500.00' }]);
    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '40.0000', saldoValor: '10500.00' });
    expect(await l.detalle(entrada.id)).toMatchObject({ situacion: 'facturada' });
    expect((await porRecibir(e)).filter((x) => x.lineaId === factura.lineaIds[0])).toEqual([]);
    expect(eventos.at(-1)).toMatchObject({ documentoId: liga.ligaId, proveedorId: e.proveedorId });
    await mal(l.ligar(otroEnvio(conMotivo)), 'nada_por_ligar');
    await mal(l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'No' }), 'entrada_ligada');

    await bien(desligar(liga.ligaId));
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    expect(await l.detalle(entrada.id)).toMatchObject({ situacion: 'por_facturar' });
    await mal(desligar(liga.ligaId), 'liga_ya_deshecha');
    await bien(l.ligar(otroEnvio(conMotivo)));
  });

  it('con parte ya salida, la rebaja se reparte entre la bodega y lo que salió', async () => {
    const { e, articuloId, movimientoId } = await l.entrada();
    const renglones = [{ articuloId, cantidad: '10' }];
    await bien(salida(l.propietario, l.base, { bodegaId: e.bodegaId, fecha: HOY, renglones }));
    const factura = await l.factura(e, ['10080.00']);
    const datos = { movimientoId, cantidad: '40', motivo: 'Descuento' };

    const liga = await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));

    expect(liga.ajuste).toEqual({ enBodega: '-750.00', yaSalido: '-250.00' });
    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '30.0000', saldoValor: '6750.00' });
    const [linea] = liga.renglones;
    expect(linea).toMatchObject({ costoRecibido: '10000.00', costoFacturado: '9000.00' });
  });

  it('una factura por parte de la entrada deja lo demás por facturar', async () => {
    const { e, entrada, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['2800.00']);

    await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '10' })));

    expect(await l.detalle(entrada.id)).toMatchObject({
      situacion: 'por_facturar',
      porFacturar: [{ porFacturar: '30.0000' }],
    });
  });

  it('no liga la factura de otro proveedor ni una línea ya recibida', async () => {
    const { movimientoId } = await l.entrada();
    const otro = await l.proveedor();
    const ajena = await l.factura(otro, ['11200.00']);
    const datos = { movimientoId, cantidad: '40' };
    await mal(l.ligar(cuerpoDeLiga(ajena.documentoId, ajena.lineaIds[0]!, datos)), 'proveedor_distinto');

    const propia = await l.entrada();
    const factura = await l.factura(propia.e, ['1120.00']);
    const recibido = renglonDeRecepcion(propia.e, factura.lineaIds[0]!, { cantidad: '4', monto: '1000.00' });
    await bien(recibir(propia.e, [recibido], { motivoDeOtraEntrega: 'Segundo viaje' }));
    const otraVez = { movimientoId: propia.movimientoId, cantidad: '4' };
    await mal(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, otraVez)), 'nada_por_ligar');
  });

  it('dos ligas a la vez de la misma línea: entra una sola', async () => {
    const { e, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '40' });

    const respuestas = await Promise.all([l.ligar(cuerpo), l.ligar(otroEnvio(cuerpo))]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
  });
});

describe('«Recibir» y la entrada manual, con mercadería sin factura', () => {
  it('pide confirmar que es otra entrega antes de recibir el mismo artículo', async () => {
    const { e, articuloId } = await l.entrada();
    const factura = await l.factura(e, ['1120.00']);
    const renglon = renglonDeRecepcion(e, factura.lineaIds[0]!, { articuloId, cantidad: '4', monto: '1000.00' });

    await mal(recibir(e, [renglon]), 'hay_entradas_sin_factura');
    const documentos = await bien(recibir(e, [renglon], { motivoDeOtraEntrega: 'Segundo viaje' }));

    expect(documentos.documentos[0].observaciones).toBe('Es otra entrega: Segundo viaje');
  });
});

describe('a quien no usa «Me llegó» no le cambia nada', () => {
  const entradaManual = (empresa: EscenarioDeLigas, articuloId: string) =>
    entradaDeKardex(empresa.propietario, {
      bodegaId: empresa.base.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId, cantidad: '1', costoTotal: '10.00' }],
    });

  it('recibe y anota entradas manuales igual que siempre; quien sí lo usa ve el aviso', async () => {
    const sinUso = await EscenarioDeLigas.preparar(entorno, 'ligasnada');
    const e = await sinUso.proveedor();
    const factura = await sinUso.factura(e, ['1120.00']);
    const renglon = renglonDeRecepcion(e, factura.lineaIds[0]!, { cantidad: '4', monto: '1000.00' });

    const recibido = await bien(recibir(e, [renglon]));
    const manual = await bien(entradaManual(sinUso, e.articuloId));

    expect(recibido.documentos[0].observaciones).toBeNull();
    expect(JSON.stringify(manual.avisos)).not.toContain('Me llegó');
    const conUso = await l.entrada();
    const otra = await bien(entradaManual(l, conUso.articuloId));
    expect(JSON.stringify(otra.avisos)).toContain('use «Me llegó»');
  });

  it('con «que ligue otra persona» prendida, quien anotó no liga', async () => {
    const { e, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '40' });
    const clave = 'inventarios.entradas_por_facturar.liga_otra_persona';

    await fijarVariable(entorno, l.base, { clave, valor: true });
    await mal(l.ligar(cuerpo), 'liga_de_otra_persona');
    await fijarVariable(entorno, l.base, { clave, valor: null });
    await bien(l.ligar(cuerpo));
  });
});

describe('B0: recibir toma el documento del libro antes que la línea', () => {
  it('mientras otro tiene el documento, la línea sigue libre', async () => {
    const e = await l.proveedor();
    const factura = await l.factura(e, ['1120.00']);
    const lineaId = factura.lineaIds[0]!;
    const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await conexion.connect();
    try {
      await conexion.query('begin');
      await conexion.query('select id from libro_de_compras.documentos where id = $1 for update', [
        factura.documentoId,
      ]);
      const pendiente = recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '1', monto: '1000.00' })]);
      await esperarBloqueo();

      const { rows } = await conexion.query<{ libre: boolean }>(
        "select pg_try_advisory_xact_lock(hashtextextended('inventarios.linea:' || $1, 0)) as libre",
        [lineaId],
      );
      expect(rows[0]!.libre).toBe(true);
      await conexion.query('commit');
      expect((await pendiente).estado).toBe(201);
    } finally {
      await conexion.end();
    }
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

it('nadie ve ni deshace una liga de otra cuenta', async () => {
  const otra = await EscenarioDeLigas.preparar(entorno, 'ligasotra');
  const { e, movimientoId } = await l.entrada();
  const factura = await l.factura(e, ['11200.00']);
  const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, { movimientoId, cantidad: '40' });
  const liga = await bien(l.ligar(cuerpo));

  expect((await otra.ligar(cuerpo)).estado).toBe(404);
  expect((await otra.propietario.post(`${RUTA_LIGAS}/${liga.ligaId}/anular`, { motivo: 'No' })).estado).toBe(404);
  expect(await anotar(e, [{ cantidad: '1', monto: '112.00' }])).toBeDefined();
});
