import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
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

const ORDENES = '/api/compras/ordenes';
const FACTURAS = '/api/compras/facturas';
const POR_PAGAR = '/api/cuentas-por-pagar/documentos';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

const propietario = () => e.cuenta.propietario;

const lineaDeBodega = (cambios: Record<string, unknown> = {}) => ({
  tipo: 'bien',
  destinoDelCosto: 'inventario',
  conceptoId: e.conceptoDeInventarioId,
  articuloId: e.articuloId,
  unidadId: e.referencias.unidadBaseId,
  descripcion: 'Concentrado',
  cantidad: '40',
  precioUnitario: '280',
  ...cambios,
});

const lineaDeServicio = () => ({
  tipo: 'servicio',
  destinoDelCosto: 'gasto',
  conceptoId: e.conceptoId,
  descripcion: 'Flete',
  cantidad: '1',
  precioUnitario: '500',
});

const leer = async (id: string) => (await propietario().get(`${ORDENES}/${id}`)).cuerpo as Record<string, any>;

async function ordenEnviada(linea: Record<string, unknown>, cambios: Record<string, unknown> = {}) {
  const cuerpo = { proveedorId: e.proveedorId, fecha: HOY, lineas: [linea], ...cambios };
  const creada = await bien(propietario().post(ORDENES, cuerpo));
  return (await bien(propietario().post(`${ORDENES}/${creada.id}/enviar`, { revision: 1 }))) as Record<string, any>;
}

async function recibido(orden: Record<string, any>, cantidad: string) {
  const respuesta = await bien(
    propietario().post(`${ORDENES}/${orden.id}/recepciones`, {
      revision: (await leer(orden.id)).revision,
      fecha: HOY,
      bodegaId: e.bodegaId,
      claveDeIdempotencia: crypto.randomUUID(),
      lineas: [{ lineaDeOrdenId: orden.lineas[0].id, cantidad }],
    }),
  );
  return respuesta.recepcion as Record<string, any>;
}

const facturaDeBodega = (total: string) => registrarDocumento(e, { lineas: [lineaDeInventario(e, total)] });

const facturaDeServicio = () => registrarDocumento(e, { lineas: [{ conceptoId: e.conceptoId, total: '500.00' }] });

const parte = (orden: Record<string, any>, lineaDeDocumentoId: string, cambios: Record<string, unknown>) => ({
  ordenId: orden.id,
  lineaDeOrdenId: orden.lineas[0].id,
  lineaDeDocumentoId,
  ...cambios,
});

const cuerpoDe = (partes: unknown[]) => ({
  claveDeIdempotencia: crypto.randomUUID(),
  motivoDeLaDiferencia: 'El precio subió',
  partes,
});

const ligar = (documentoId: string, cuerpo: unknown, quien = propietario()) =>
  quien.post(`${FACTURAS}/${documentoId}/ligas`, cuerpo);

const desligar = (ligaId: string) => propietario().post(`${FACTURAS}/ligas/${ligaId}/anular`, { motivo: 'Era otra' });

const deLaOrden = async (id: string, quien = propietario()) =>
  (await quien.get(`${ORDENES}/${id}/facturas`)).cuerpo as Record<string, any>;

const anularDocumento = (id: string) =>
  propietario().post(`${RUTA_DOCUMENTOS}/${id}/anular`, { causa: 'error_de_captura', motivo: 'Mal' });

const ligasVigentes = async (documentoId: string) =>
  (
    await consultar<{ n: number }>(
      'select count(*)::int as n from compras.facturas_de_ordenes where documento_de_compra_id = $1 and vigente',
      [documentoId],
    )
  )[0]!.n;

async function autorizar(documentoId: string) {
  const [porPagar] = await consultar<{ id: string }>(
    'select id from cuentas_por_pagar.documentos where documento_id = $1',
    [documentoId],
  );
  await bien(propietario().post(`${POR_PAGAR}/registrar`, { documentos: [{ id: porPagar!.id }] }));
  await bien(propietario().post(`${POR_PAGAR}/autorizar`, { ids: [porPagar!.id] }));
}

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

describe('lo que protege la liga', () => {
  it('una línea del libro ligada a dos órdenes a la vez nunca pasa de su total, ni con un insert directo', async () => {
    const una = await ordenEnviada(lineaDeServicio());
    const otra = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();

    const respuestas = await Promise.all(
      [una, otra].map((orden) =>
        ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])),
      ),
    );
    const directo = await rechazoDe(
      { cuentaId: e.cuenta.cuentaId },
      `insert into compras.facturas_de_ordenes (empresa_id, liga_id, orden_id, linea_de_orden_id,
         documento_de_compra_id, linea_de_documento_id, cantidad, total, costo, signo, clave_de_idempotencia,
         hash_del_contenido)
       select empresa_id, gen_random_uuid(), $1, $2, documento_de_compra_id, linea_de_documento_id, 1, 1, 0, 1,
         gen_random_uuid(), 'x' from compras.facturas_de_ordenes where documento_de_compra_id = $3`,
      { parametros: [otra.id, otra.lineas[0].id, factura.documentoId], comoDueno: true },
    );

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(await ligasVigentes(factura.documentoId)).toBe(1);
    expect(directo?.codigo).toBe('AR010');
  });

  it('ligar y anular la factura a la vez nunca deja una liga de una anulada; anular suelta, eliminar no', async () => {
    const orden = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();

    const [, anulada] = await Promise.all([
      ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])),
      anularDocumento(factura.documentoId),
    ]);
    const otra = await facturaDeServicio();
    await bien(ligar(otra.documentoId, cuerpoDe([parte(orden, otra.lineaIds[0]!, { cantidad: '1' })])));
    const eliminada = await propietario().delete(`${RUTA_DOCUMENTOS}/${otra.documentoId}`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await ligasVigentes(factura.documentoId)).toBe(0);
    expect(eliminada.cuerpo.error.codigo).toBe('orden_no_editable');
  });

  it('con la factura autorizada no se desliga ni se cambia la orden', async () => {
    const orden = await ordenEnviada(lineaDeServicio());
    const factura = await facturaDeServicio();
    const liga = await bien(
      ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '1' })])),
    );
    await autorizar(factura.documentoId);
    const { revision } = await leer(orden.id);

    const intentos = [
      await desligar(liga.ligaId),
      await propietario().post(`${ORDENES}/${orden.id}/cerrar`, { motivo: 'Ya no', revision }),
    ];

    for (const intento of intentos) expect(intento.cuerpo.error.codigo).toContain('autorizado');
    expect(await ligasVigentes(factura.documentoId)).toBe(1);
  });
});
