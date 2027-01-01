import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { facturasDeOrdenes, FACTURAS } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien, cuerpoDeLiga, mal, RUTA_LIGAS } from './soporte/escenario-de-ligas.js';
import { RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import {
  lineaDeInventario,
  prepararRecepciones,
  registrarDocumento,
  renglonDeRecepcion,
  recibir as recibirDeLaFactura,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
const {
  propietario,
  lineaDeBodega,
  leer,
  ordenEnviada,
  recibido,
  facturaDeBodega,
  parte,
  cuerpoDe,
  ligar,
  desligar,
  deLaOrden,
  anularDocumento,
  ligasVigentes,
} = facturasDeOrdenes(() => e);

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesfactura', ['compras', 'bancos', 'cuentas-por-pagar']);
});

describe('ligar la factura y cotejarla', () => {
  it('el ejemplo del diseño: liga también la bodega, separa lo de más y la nota por precio lo baja', async () => {
    const orden = await ordenEnviada(lineaDeBodega());
    await recibido(orden, '38');
    const factura = await facturaDeBodega('11800.00');
    const cuerpo = cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '40' })]);

    const primera = await bien(ligar(factura.documentoId, cuerpo));
    const repetida = await bien(ligar(factura.documentoId, cuerpo));
    await mal(ligar(factura.documentoId, { ...cuerpo, motivoDeLaDiferencia: 'Otro' }), 'recepcion_ya_guardada');
    const antes = (await deLaOrden(orden.id)).cotejo;

    expect(repetida.ligaId).toBe(primera.ligaId);
    expect(antes.estado).toBe('con_diferencias');
    expect(antes.porPedir).toBe('1160.00');
    expect(antes.diferencias).toEqual([
      { clase: 'cantidad', monto: '590.00', aceptada: false },
      { clase: 'precio', monto: '570.00', aceptada: false },
    ]);
    expect((await leer(orden.id)).lineas[0]).toMatchObject({ recibida: '38.0000', facturada: '40.0000' });
    const deInventarios = await consultar<{ modulo_de_origen: string; estado: string; id: string }>(
      'select id, modulo_de_origen, estado from inventarios.facturas_de_entradas where documento_de_compra_id = $1',
      [factura.documentoId],
    );
    expect(deInventarios).toMatchObject([{ modulo_de_origen: 'compras', estado: 'vigente' }]);
    await mal(
      propietario().post(`${RUTA_LIGAS}/${deInventarios[0]!.id}/anular`, { motivo: 'Por fuera' }),
      'liga_de_otro_modulo',
    );
    expect((await anularDocumento(factura.documentoId)).estado).toBeGreaterThanOrEqual(400);

    const nota = await registrarDocumento(e, {
      tipo: 'nota_de_credito',
      serie: 'N',
      documentoAfectadoId: factura.documentoId,
      lineas: [lineaDeInventario(e, '570.00', { esInventario: false })],
    });
    const deLaNota = await bien(
      ligar(nota.documentoId, cuerpoDe([parte(orden, nota.lineaIds[0]!, { cantidad: '0' })])),
    );
    const conNota = (await deLaOrden(orden.id)).cotejo;
    await mal(desligar(primera.ligaId), 'orden_no_editable');
    await bien(
      propietario().post(`${FACTURAS}/${factura.documentoId}/aceptar-diferencias`, {
        ordenId: orden.id,
        motivo: 'Se pagará así',
      }),
    );
    const aceptada = (await deLaOrden(orden.id)).cotejo;

    expect(conNota.diferencias).toEqual([{ clase: 'cantidad', monto: '590.00', aceptada: false }]);
    expect(aceptada.diferencias).toEqual([{ clase: 'cantidad', monto: '590.00', aceptada: true }]);
    expect((await desligar(deLaNota.ligaId)).estado).toBe(204);
    expect((await desligar(primera.ligaId)).estado).toBe(204);
    expect(await ligasVigentes(factura.documentoId)).toBe(0);
    expect((await deLaOrden(orden.id)).cotejo).toBeNull();
    await bien(anularDocumento(nota.documentoId));
    await bien(anularDocumento(factura.documentoId));
  });

  it('lo de Inventarios que nació de una orden no se liga desde allá', async () => {
    const orden = await ordenEnviada(lineaDeBodega());
    const recibo = await recibido(orden, '40');
    const factura = await facturaDeBodega('11200.00');
    const entrada = (await propietario().get(`${RUTA_POR_FACTURAR}/${recibo.documentoDeInventarioId}`)).cuerpo;
    const datos = { movimientoId: entrada.porFacturar[0].movimientoId, cantidad: '40' };

    await mal(
      propietario().post(RUTA_LIGAS, cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)),
      'liga_de_otro_modulo',
    );
    const ofrecidas = await bien(
      propietario().get(`${RUTA_POR_FACTURAR}/para-ligar?documentoDeCompraId=${factura.documentoId}`),
    );

    expect(ofrecidas.entradas.map((x: { id: string }) => x.id)).not.toContain(recibo.documentoDeInventarioId);
  });

  it('lo recibido directo de la factura cuenta para la orden', async () => {
    const orden = await ordenEnviada(lineaDeBodega({ precioUnitario: '112' }));
    const factura = await facturaDeBodega('4480.00');
    await bien(ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '40' })])));
    const sinRecibir = (await deLaOrden(orden.id)).cotejo;

    const directa = await recibirDeLaFactura(
      e,
      [renglonDeRecepcion(e, factura.lineaIds[0]!, { cantidad: '40', monto: '4000.00' })],
      { motivoDeOtraEntrega: 'Es otra entrega' },
    );
    const despues = (await deLaOrden(orden.id)).cotejo;

    expect(sinRecibir.diferencias).toMatchObject([{ clase: 'sin_recibir' }]);
    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBe(201);
    expect(despues.estado).toBe('coincide');
    expect((await leer(orden.id)).lineas[0]).toMatchObject({ recibida: '40.0000', pendiente: '0.0000' });
  });
});

describe('una factura consolidada de varias entregas iguales', () => {
  /** Lo que quedó ligado de la línea y su costo en el Libro, sin el IVA acreditable. */
  const costos = async (lineaId: string) =>
    (
      await consultar<{ ligado: string; de_la_linea: string }>(
        `select (select sum(costo)::text from compras.facturas_de_ordenes
             where linea_de_documento_id = l.id and vigente) as ligado,
           (l.total - l.iva + l.iva_no_acreditable)::text as de_la_linea
         from libro_de_compras.lineas_de_documento l where l.id = $1`,
        [lineaId],
      )
    )[0]!;

  async function entregas(total: string, cuantas: number) {
    const deCadaUna = String(Number(total) / cuantas);
    const ordenes = [];
    for (let i = 0; i < cuantas; i++)
      ordenes.push(await ordenEnviada(lineaDeBodega({ cantidad: '1', precioUnitario: deCadaUna })));
    const factura = await facturaDeBodega(total);
    const partes = ordenes.map((o) => parte(o, factura.lineaIds[0]!, { cantidad: '1', total: `${deCadaUna}.00` }));
    return { ...factura, lineaId: factura.lineaIds[0]!, partes };
  }

  it('Q1,000 entre 4 órdenes en una sola liga: el disparador la acepta y el costo cuadra', async () => {
    const { documentoId, lineaId, partes } = await entregas('1000.00', 4);

    await bien(ligar(documentoId, cuerpoDe(partes)));

    expect(await costos(lineaId)).toEqual({ ligado: '892.86', de_la_linea: '892.86' });
  });

  it.each([
    { total: '500.00', cuantas: 5, costo: '446.43' },
    { total: '200.00', cuantas: 4, costo: '178.57' },
  ])('Q$total en $cuantas ligas sucesivas suma el costo de la línea', async ({ total, cuantas, costo }) => {
    const { documentoId, lineaId, partes } = await entregas(total, cuantas);

    for (const una of partes) await bien(ligar(documentoId, cuerpoDe([una])));

    expect(await costos(lineaId)).toEqual({ ligado: costo, de_la_linea: costo });
  });
});
