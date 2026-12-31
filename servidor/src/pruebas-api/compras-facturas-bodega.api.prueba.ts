import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeContabilidadPorFacturar } from './soporte/escenario-de-contabilidad-por-facturar.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { bien } from './soporte/escenario-de-ligas.js';
import {
  lineaDeInventario,
  recibir as recibirDeLaFactura,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const ORDENES = '/api/compras/ordenes';
const FACTURAS = '/api/compras/facturas';
const MOTIVO = 'prueba de ligar facturas en dólares';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let c: EscenarioDeContabilidadPorFacturar;

const propietario = () => e.cuenta.propietario;
const leer = async (id: string) => (await propietario().get(`${ORDENES}/${id}`)).cuerpo as Record<string, any>;

/** Orden de `cantidad` sacos de la que llega todo, o solo `recibida`, con el recibo de la orden. */
async function ordenRecibida(cantidad: string, precioUnitario: string, cambios: Record<string, unknown> = {}) {
  const { recibida = cantidad, ...deLaOrden } = cambios;
  const linea = {
    ...{ tipo: 'bien', destinoDelCosto: 'inventario', descripcion: 'Concentrado', cantidad, precioUnitario },
    ...{ conceptoId: e.conceptoDeInventarioId, articuloId: e.articuloId, unidadId: e.referencias.unidadBaseId },
  };
  const cuerpo = { proveedorId: e.proveedorId, fecha: HOY, lineas: [linea], ...deLaOrden };
  const creada = await bien(propietario().post(ORDENES, cuerpo));
  const orden = await bien(propietario().post(`${ORDENES}/${creada.id}/enviar`, { revision: 1 }));
  await bien(
    propietario().post(`${ORDENES}/${orden.id}/recepciones`, {
      revision: (await leer(orden.id)).revision,
      fecha: HOY,
      bodegaId: e.bodegaId,
      claveDeIdempotencia: crypto.randomUUID(),
      lineas: [{ lineaDeOrdenId: orden.lineas[0].id, cantidad: recibida }],
    }),
  );
  return orden as Record<string, any>;
}

const ligar = (documentoId: string, orden: Record<string, any>, datos: Record<string, unknown>) =>
  bien(
    propietario().post(`${FACTURAS}/${documentoId}/ligas`, {
      claveDeIdempotencia: crypto.randomUUID(),
      motivoDeLaDiferencia: 'El precio subió',
      partes: [{ ordenId: orden.id, lineaDeOrdenId: orden.lineas[0].id, ...datos }],
    }),
  );

/** Lo que en bodega quedó facturado de una línea de la factura, por liga. */
const facturadoEnBodega = (lineaId: string) =>
  consultar<{ cantidad: string; recibido: string; facturado: string }>(
    `select cantidad::float8::text as cantidad, costo_recibido::text as recibido, costo_facturado::text as facturado
     from inventarios.renglones_de_facturas_de_entradas
     where linea_de_documento_id = $1 and vigente order by costo_facturado desc`,
    [lineaId],
  );

beforeAll(async () => {
  const otrosModulos = ['compras', 'multimoneda'];
  c = await EscenarioDeContabilidadPorFacturar.preparar(entorno, { nombre: 'ordenesfacturabodega', otrosModulos });
  e = c.e;
  await c.enlazarPorFacturar();
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await bien(
    entorno.soporte.post('/api/tipos-de-cambio', { moneda: 'USD', fecha: HOY, referencia: '7.7', motivo: MOTIVO }),
  );
});

afterAll(async () => {
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

describe('una línea de la factura repartida entre dos órdenes de bodega', () => {
  it('cada entrada toma solo el costo de su parte y las dos quedan facturadas', async () => {
    // 40 sacos facturados en Q11,424.00 con IVA: Q10,200.00 de costo, Q255.00 por saco.
    const puenteAntes = await c.h.saldo('puente');
    const una = await ordenRecibida('30', '280');
    const otra = await ordenRecibida('10', '280');
    const lineas = [lineaDeInventario(e, '11424.00')];
    const factura = await registrarDocumento(e, { nitEmisor: c.nit, lineas });
    const lineaId = factura.lineaIds[0]!;

    const primera = await ligar(factura.documentoId, una, {
      lineaDeDocumentoId: lineaId,
      cantidad: '30',
      total: '8568.00',
    });
    const trasLaPrimera = await facturadoEnBodega(lineaId);
    const segunda = await ligar(factura.documentoId, otra, { lineaDeDocumentoId: lineaId, cantidad: '10' });
    const alFinal = await facturadoEnBodega(lineaId);

    expect(primera.avisos).toEqual([]);
    expect(trasLaPrimera).toEqual([{ cantidad: '30', recibido: '7500.00', facturado: '7650.00' }]);
    expect(segunda.avisos).toEqual([]);
    expect(alFinal).toEqual([
      { cantidad: '30', recibido: '7500.00', facturado: '7650.00' },
      { cantidad: '10', recibido: '2500.00', facturado: '2550.00' },
    ]);
    expect(await c.h.hechosConError()).toEqual([]);
    expect([await c.deuda(), (await c.h.saldo('puente')) - puenteAntes]).toEqual([0, 0]);
  });
});

describe('una línea de la factura de la que algo se recibió directo en «Por recibir»', () => {
  // 40 sacos facturados en Q11,424.00 con IVA: Q10,200.00 de costo, Q255.00 por saco.
  it.each([
    { porOrden: '24', precio: '280', directos: '16', monto: '4080.00', recibido: '6000.00', facturado: '6120.00' },
    { porOrden: '20', precio: '280', directos: '20', monto: '5100.00', recibido: '5000.00', facturado: '5100.00' },
  ])('con $porOrden por la orden y $directos directos, la entrada toma su costo completo', async (caso) => {
    const antes = [await c.deuda(), await c.h.saldo('puente')];
    const orden = await ordenRecibida('40', caso.precio, { recibida: caso.porOrden });
    const factura = await registrarDocumento(e, { nitEmisor: c.nit, lineas: [lineaDeInventario(e, '11424.00')] });
    const lineaId = factura.lineaIds[0]!;
    const renglon = renglonDeRecepcion(e, lineaId, { cantidad: caso.directos, monto: caso.monto });
    const directa = await recibirDeLaFactura(e, [renglon], { motivoDeOtraEntrega: 'Es otra entrega' });
    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBe(201);

    await ligar(factura.documentoId, orden, { lineaDeDocumentoId: lineaId, cantidad: '40' });

    expect(await facturadoEnBodega(lineaId)).toEqual([
      { cantidad: caso.porOrden, recibido: caso.recibido, facturado: caso.facturado },
    ]);
    expect(await c.h.hechosConError()).toEqual([]);
    expect([await c.deuda(), await c.h.saldo('puente')]).toEqual(antes);
  });
});

describe('una factura en dólares', () => {
  it('ofrece y recibe los montos en dólares y coteja contra lo pactado', async () => {
    const orden = await ordenRecibida('38', '36', { moneda: 'USD', tipoDeCambioPactado: '7.7' });
    const factura = await registrarDocumento(e, {
      nitEmisor: c.nit,
      moneda: 'USD',
      lineas: [lineaDeInventario(e, '1520.00')],
    });
    const porLigar = await bien(propietario().get(`${FACTURAS}/por-ligar?ordenId=${orden.id}`));

    await ligar(factura.documentoId, orden, {
      lineaDeDocumentoId: factura.lineaIds[0]!,
      cantidad: '20',
      total: '760.00',
    });
    const resto = await bien(propietario().get(`${FACTURAS}/por-ligar?ordenId=${orden.id}`));
    const [guardada] = await consultar<{ total: string; total_en_moneda: string }>(
      'select total::text, total_en_moneda::text from compras.facturas_de_ordenes where orden_id = $1 and vigente',
      [orden.id],
    );
    const { cotejo } = await bien(propietario().get(`${ORDENES}/${orden.id}/facturas`));

    expect(porLigar[0].lineas[0]).toMatchObject({ total: '1520.00', libre: '1520.00' });
    expect(resto[0].lineas[0]).toMatchObject({ total: '1520.00', libre: '760.00' });
    expect(guardada).toEqual({ total: '5852.00', total_en_moneda: '760.00' });
    // 20 sacos a US$38.00 contra US$36.00 pactados: US$40.00 de más.
    expect(cotejo.diferencias).toEqual([{ clase: 'precio', monto: '40.00', aceptada: false }]);
  });
});
