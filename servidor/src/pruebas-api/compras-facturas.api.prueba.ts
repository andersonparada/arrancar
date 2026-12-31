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
