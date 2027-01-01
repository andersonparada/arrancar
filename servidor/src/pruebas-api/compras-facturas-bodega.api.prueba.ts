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

/** La línea del libro, lo que de ella va por la orden y lo que se recibió directo en «Por recibir». */
interface Caso {
  ejemplo: string;
  total: string;
  ordenada: string;
  porOrden: string;
  precio: string;
  directos?: { cantidad: string; monto: string };
  escrita: string;
  recibido: string;
  facturado: string;
}

// 40 sacos facturados en Q11,424.00 con IVA: Q10,200.00 de costo, Q255.00 por saco.
const SACOS = { total: '11424.00', ordenada: '40', precio: '280' };
const A = { ...SACOS, porOrden: '24', directos: { cantidad: '16', monto: '4080.00' } };
const B = { ...SACOS, porOrden: '20', directos: { cantidad: '20', monto: '5100.00' } };
const D = { ...SACOS, porOrden: '24', directos: { cantidad: '16', monto: '4200.00' } };
// 300 lb en Q1,200.00 con IVA: Q1,071.43 de costo.
const E = { total: '1200.00', ordenada: '100', porOrden: '100', precio: '4' };

const CASOS: Caso[] = [
  { ejemplo: 'a', ...A, escrita: '40', recibido: '6000.00', facturado: '6120.00' },
  { ejemplo: 'a', ...A, escrita: '24', recibido: '6000.00', facturado: '6120.00' },
  { ejemplo: 'b', ...B, escrita: '40', recibido: '5000.00', facturado: '5100.00' },
  { ejemplo: 'b', ...B, escrita: '20', recibido: '5000.00', facturado: '5100.00' },
  { ejemplo: 'd', ...D, escrita: '40', recibido: '6000.00', facturado: '6000.00' },
  { ejemplo: 'd', ...D, escrita: '24', recibido: '6000.00', facturado: '6000.00' },
  ...['300', '100'].map((escrita) => ({
    ...{ ejemplo: 'e', ...E, escrita, directos: { cantidad: '200', monto: '714.29' } },
    ...{ recibido: '357.14', facturado: '357.14' },
  })),
];

/** La situación de las entradas a bodega que quedaron ligadas a esa línea de la factura. */
async function situaciones(lineaId: string): Promise<string[]> {
  const entradas = await consultar<{ id: string }>(
    `select distinct m.documento_id as id from inventarios.renglones_de_facturas_de_entradas r
       join inventarios.movimientos m on m.id = r.movimiento_id
     where r.linea_de_documento_id = $1 and r.vigente`,
    [lineaId],
  );
  const detalles = entradas.map(({ id }) => bien(propietario().get(`/api/inventarios/entradas-por-facturar/${id}`)));
  return (await Promise.all(detalles)).map((detalle) => detalle.situacion as string);
}

async function facturaDe(total: string) {
  const factura = await registrarDocumento(e, { nitEmisor: c.nit, lineas: [lineaDeInventario(e, total)] });
  return { ...factura, lineaId: factura.lineaIds[0]! };
}

describe('una línea de la factura de la que algo se recibió directo en «Por recibir»', () => {
  it.each(CASOS)('ejemplo $ejemplo, escribiendo $escrita: la entrada queda facturada entera', async (caso) => {
    const antes = [await c.deuda(), await c.h.saldo('puente')];
    const orden = await ordenRecibida(caso.ordenada, caso.precio, { recibida: caso.porOrden });
    const factura = await facturaDe(caso.total);
    const renglon = renglonDeRecepcion(e, factura.lineaId, caso.directos!);
    const directa = await recibirDeLaFactura(e, [renglon], { motivoDeOtraEntrega: 'Es otra entrega' });
    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBe(201);
    const porLigar = await bien(propietario().get(`${FACTURAS}/por-ligar?ordenId=${orden.id}`));
    const { lineas } = porLigar.find((d: { documentoId: string }) => d.documentoId === factura.documentoId);

    await ligar(factura.documentoId, orden, { lineaDeDocumentoId: factura.lineaId, cantidad: caso.escrita });

    expect(lineas[0].recibidoDirecto).toEqual({ [orden.lineas[0].id]: `${caso.directos!.cantidad}.0000` });

    expect(await facturadoEnBodega(factura.lineaId)).toEqual([
      { cantidad: caso.porOrden, recibido: caso.recibido, facturado: caso.facturado },
    ]);
    expect(await situaciones(factura.lineaId)).toEqual(['facturada']);
    expect(await c.h.hechosConError()).toEqual([]);
    expect([await c.deuda(), await c.h.saldo('puente')]).toEqual(antes);
  });

  it('ejemplo c: en mitades entre dos órdenes, la segunda toma hasta donde alcanza la línea', async () => {
    const antes = [await c.deuda(), await c.h.saldo('puente')];
    const ordenes = [await ordenRecibida('10', '5'), await ordenRecibida('10', '5')];
    // 20 unidades en Q100.00 con IVA: Q89.29 de costo.
    const factura = await facturaDe('100.00');

    for (const orden of ordenes) {
      const datos = { lineaDeDocumentoId: factura.lineaId, cantidad: '10', total: '50.00' };
      await ligar(factura.documentoId, orden, datos);
    }

    expect(await facturadoEnBodega(factura.lineaId)).toEqual([
      { cantidad: '10', recibido: '44.64', facturado: '44.65' },
      { cantidad: '10', recibido: '44.64', facturado: '44.64' },
    ]);
    expect(await situaciones(factura.lineaId)).toEqual(['facturada', 'facturada']);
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

    const parte = { ordenId: orden.id, lineaDeOrdenId: orden.lineas[0].id, cantidad: '20', total: '760.00' };
    const envio = {
      claveDeIdempotencia: crypto.randomUUID(),
      motivoDeLaDiferencia: null,
      partes: [{ ...parte, lineaDeDocumentoId: factura.lineaIds[0]! }],
    };
    const ruta = `${FACTURAS}/${factura.documentoId}/ligas`;
    const hecha = await bien(propietario().post(ruta, envio));
    const repetida = await bien(propietario().post(ruta, envio));
    const resto = await bien(propietario().get(`${FACTURAS}/por-ligar?ordenId=${orden.id}`));
    const [guardada] = await consultar<{ total: string; total_en_moneda: string }>(
      'select total::text, total_en_moneda::text from compras.facturas_de_ordenes where orden_id = $1 and vigente',
      [orden.id],
    );
    const { cotejo } = await bien(propietario().get(`${ORDENES}/${orden.id}/facturas`));

    expect(hecha.avisos).toHaveLength(1);
    expect(repetida).toEqual(hecha);
    expect(porLigar[0].lineas[0]).toMatchObject({ total: '1520.00', libre: '1520.00' });
    expect(resto[0].lineas[0]).toMatchObject({ total: '1520.00', libre: '760.00' });
    expect(guardada).toEqual({ total: '5852.00', total_en_moneda: '760.00' });
    // 20 sacos a US$38.00 contra US$36.00 pactados: US$40.00 de más.
    expect(cotejo.diferencias).toEqual([{ clase: 'precio', monto: '40.00', aceptada: false }]);
  });
});
