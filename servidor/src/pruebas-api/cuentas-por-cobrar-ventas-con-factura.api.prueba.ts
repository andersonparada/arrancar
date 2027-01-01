/**
 * VCJ-9 corta: registrar la venta de una factura hecha en otro sistema. En una sola operación baja la existencia, la
 * factura entra al Libro de ventas con su único cargo y lo pagado deja su recibo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import {
  conFactura,
  estadoDe,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  intentoDeSoporte,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import { eventos } from './ventas-vcj8.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ventasconfactura');
});

const vender = async (cambios: Record<string, unknown> = {}) => {
  const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};

const codigoDe = async (cambios: Record<string, unknown>, cliente = e.dueno) =>
  (await cliente.post(REGISTRAR_CON_FACTURA, conFactura(e, cambios))).cuerpo.error?.codigo;

const contado = () => ({ condicion: 'contado', pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }] });

describe('la venta con factura', () => {
  it('la pantalla recibe las localidades para elegir dónde se emitió', async () => {
    const { cuerpo } = await e.dueno.get(`/api/${P}/mostrador`);

    expect(cuerpo.localidades).toEqual([{ id: e.localidadId, nombre: 'La finca' }]);
  });

  it('la ficha del Libro de ventas dice que nació de una venta', async () => {
    const venta = await vender({ serie: 'LIB' });
    const [documento] = (await estadoDe(venta.factura.autorizacion)).documentos;

    const { cuerpo } = await e.dueno.get(`/api/libro-de-ventas/documentos/${documento!.id}`);

    expect(cuerpo.deUnaVenta).toBe(true);
  });

  it('la ficha de la venta dice que se registró con su mes ya cerrado', async () => {
    const venta = await vender({ serie: 'CER' });
    const [documento] = (await estadoDe(venta.factura.autorizacion)).documentos;
    await comoPropietario(`update libro_de_ventas.documentos set partida_en = '2030-01-01' where id = $1`, [
      documento!.id,
    ]);

    const { cuerpo } = await e.dueno.get(`/api/${P}/ventas/${venta.id}`);

    expect(cuerpo.factura.partidaEn).toBe('2030-01-01');
  });

  it('al crédito deja un documento en el libro, un cargo y la existencia bajada', async () => {
    const antes = await existenciaDe(e.articuloId);

    const venta = await vender({ serie: 'vta' });

    expect(venta).toMatchObject({ clase: 'formal', condicion: 'credito', total: '11200.00', numeroImpreso: null });
    expect(venta.factura).toMatchObject({ tipoDte: 'FACT', serie: 'VTA', verificacion: 'sin_verificar' });
    expect(await estadoDe(venta.factura.autorizacion)).toMatchObject({
      documentos: [{ total: '11200.00', iva: '1200.00', estado: 'vigente' }],
      cargos: [{ total: '11200.00', saldo: '11200.00' }],
      recibos: [],
    });
    expect(antes - (await existenciaDe(e.articuloId))).toBe(100);
    expect((await eventos('venta_registrada', 'ventaId', venta.id))[0]).toMatchObject({ clase: 'formal' });
  });

  it('de contado deja un cargo pagado por un solo recibo de cobro', async () => {
    const venta = await vender(contado());

    expect(venta.recibos).toHaveLength(1);
    expect(await estadoDe(venta.factura.autorizacion)).toMatchObject({
      cargos: [{ saldo: '0.00' }],
      recibos: [{ monto: '11200.00', clase: 'cobro' }],
    });
  });

  it('mixta deja lo que falta por cobrar', async () => {
    const venta = await vender({ condicion: 'mixto', pagos: [{ medioId: e.medios.efectivo, monto: '5000.00' }] });

    expect((await estadoDe(venta.factura.autorizacion)).cargos).toEqual([{ total: '11200.00', saldo: '6200.00' }]);
  });

  it('de pequeño contribuyente en régimen general, ya confirmada, queda sin IVA', async () => {
    const venta = await vender({ tipoDte: 'FPEQ', tipoConfirmado: true });

    expect((await estadoDe(venta.factura.autorizacion)).documentos[0]!.iva).toBe('0.00');
  });

  it('con varias líneas reparte el IVA al centavo', async () => {
    const linea = { productoId: e.productoId, cantidad: '1', precioUnitario: '33.33' };

    const venta = await vender({ lineas: [linea, linea, linea], total: '99.99' });

    expect((await estadoDe(venta.factura.autorizacion)).documentos[0]).toMatchObject({
      total: '99.99',
      iva: '10.71',
    });
  });

  it('el mismo envío dos veces no duplica nada', async () => {
    const solicitud = conFactura(e);
    const antes = await existenciaDe(e.articuloId);

    const [una, otra] = [
      await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud),
      await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud),
    ];

    expect(otra.cuerpo.id).toBe(una.cuerpo.id);
    expect((await estadoDe(solicitud.autorizacion)).documentos).toHaveLength(1);
    expect(antes - (await existenciaDe(e.articuloId))).toBe(100);
  });

  it('los reportes muestran la serie y el número de la factura', async () => {
    const venta = await vender({ serie: 'rep' });

    const reporte = await e.dueno.get(`/api/${P}/reportes/ventas-del-periodo?desde=${HOY}&hasta=${HOY}`);

    expect(JSON.stringify(reporte.cuerpo)).toContain(`REP-${venta.factura.numero}`);
  });
});

describe('lo que rechaza, sin dejar nada', () => {
  it('un total que no suma al centavo, un FCAM de contado, la serie vacía o una fecha futura', async () => {
    const antes = await existenciaDe(e.articuloId);
    const linea = { productoId: e.productoId, cantidad: '23.5', precioUnitario: '87.35' };

    expect(await codigoDe({ lineas: [linea], total: '2052.72' })).toBe('total_de_factura_no_cuadra');
    expect(await codigoDe({ tipoDte: 'FCAM', ...contado() })).toBe('factura_cambiaria_de_contado');
    expect((await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { serie: ' ' }))).estado).toBe(400);
    expect(await codigoDe({ fechaDeEmision: '2099-01-01' })).toBeDefined();
    expect(await existenciaDe(e.articuloId)).toBe(antes);
  });

  it('una autorización ya registrada', async () => {
    const { factura } = await vender();
    const antes = await existenciaDe(e.articuloId);

    expect(await codigoDe({ autorizacion: factura.autorizacion })).toBeDefined();

    expect(await existenciaDe(e.articuloId)).toBe(antes);
    expect((await estadoDe(factura.autorizacion)).cargos).toHaveLength(1);
  });

  it('sin el permiso de transcribir, y a soporte', async () => {
    const solicitud = conFactura(e);

    const sinPermiso = await e.sinTranscribir.post(REGISTRAR_CON_FACTURA, solicitud);
    const soporte = await intentoDeSoporte(entorno, e, solicitud);

    expect(sinPermiso.estado).toBe(403);
    expect(soporte).toBe(403);
    expect((await estadoDe(solicitud.autorizacion)).documentos).toEqual([]);
  });

  it('con un cliente que retiene no se cobra más que el neto; al crédito sí se registra', async () => {
    await hacerAgenteElCliente({ cuenta: e.cuenta, terceroId: e.exportador.terceroId } as never, {
      agenteDeRetencionIva: 'exportador',
      exportaProductosAgropecuarios: true,
    });
    const delExportador = { clienteId: e.exportador.clienteId };

    expect(await codigoDe({ ...delExportador, ...contado() })).toBe('cobro_sobre_el_neto_de_retencion');
    await vender(delExportador);
  });
});
