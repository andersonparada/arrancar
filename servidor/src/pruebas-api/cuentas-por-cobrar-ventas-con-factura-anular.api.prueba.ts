/**
 * VCJ-9 corta: anular la venta con factura. Por error de captura la factura queda libre y se vuelve a registrar; anulada
 * en la SAT sigue ocupada. Se anula solo desde la venta.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { filaDeEmitidos, subirEmitidos, xlsDeEmitidos } from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  anularConFactura,
  conFactura,
  estadoDe,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'anularconfactura');
});

async function vender(cambios: Record<string, unknown> = {}) {
  const solicitud = conFactura(e, cambios);
  const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { venta: respuesta.cuerpo, solicitud };
}

const certificacionDe = async (autorizacion: string) =>
  comoPropietario<{ descartada: boolean; estadoSat: string; fecha: string | null }>(
    `select descartada_en is not null as descartada, estado_sat as "estadoSat",
       fecha_de_anulacion_sat::text as fecha
     from cuentas_por_cobrar.certificaciones_fel where autorizacion::text = lower($1) order by creado_en`,
    [autorizacion],
  );

const bandeja = async (autorizacion: string, cambios: Record<string, string> = {}) => {
  const fila = filaDeEmitidos({ 'Número de Autorización': autorizacion, ...cambios });
  const subida = await subirEmitidos(e.dueno, xlsDeEmitidos([fila]));
  expect(subida.estado, JSON.stringify(subida.cuerpo)).toBeLessThan(300);
};
const ANULADA = { Estado: 'Anulado', 'Marca de anulado': 'Si' };

describe('anular por error de captura', () => {
  it('lo quita todo y deja registrar la misma factura bien escrita', async () => {
    const antes = await existenciaDe(e.articuloId);
    const contado = { condicion: 'contado', pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }] };
    const { venta, solicitud } = await vender(contado);

    const anulada = await anularConFactura(e, venta, { causa: 'error_de_captura' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await estadoDe(solicitud.autorizacion)).toMatchObject({
      documentos: [{ estado: 'anulado' }],
      cargos: [],
      recibos: [],
    });
    const { autorizacion, serie, numero } = solicitud;
    const lineas = [{ productoId: e.productoId, cantidad: '90', precioUnitario: '112.00' }];
    await vender({ autorizacion, serie, numero, lineas, total: '10080.00' });
    expect(antes - (await existenciaDe(e.articuloId))).toBe(90);
    expect((await certificacionDe(autorizacion)).map((c) => c.descartada)).toEqual([true, false]);
  });
});

describe('anular porque la SAT la anuló', () => {
  it('la factura sigue ocupada, con la fecha que dio la SAT', async () => {
    const { venta, solicitud } = await vender();

    const anulada = await anularConFactura(e, venta, { causa: 'fel_anulada_en_la_sat' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await certificacionDe(solicitud.autorizacion)).toEqual([
      { descartada: false, estadoSat: 'anulado', fecha: HOY },
    ]);
    const otraVez = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { autorizacion: solicitud.autorizacion }));
    expect(otraVez.estado).toBeGreaterThanOrEqual(400);
  });

  it('con la bandeja anulada no admite «error de captura»', async () => {
    const autorizacion = randomUUID().toUpperCase();
    await bandeja(autorizacion);
    const { venta } = await vender({ autorizacion });
    await bandeja(autorizacion, ANULADA);

    const respuesta = await anularConFactura(e, venta, { causa: 'error_de_captura' });

    expect(respuesta.cuerpo.error.codigo).toBe('factura_anulada_en_la_sat');
    expect((await e.dueno.get(`/api/cuentas-por-cobrar/ventas/${venta.id}`)).cuerpo.estado).toBe('vigente');
  });

  it('si el libro ya la reflejó con Ventas apagado, anular la venta quita el cargo', async () => {
    const autorizacion = randomUUID().toUpperCase();
    await bandeja(autorizacion);
    const { venta } = await vender({ autorizacion });
    await bandeja(autorizacion, ANULADA);
    const modulo = [e.cuenta.cuentaId, 'cuentas-por-cobrar'];
    await comoPropietario('delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = $2', modulo);
    const [documento] = await comoPropietario<{ id: string }>(
      'select id from libro_de_ventas.documentos where lower(autorizacion_fel::text) = lower($1)',
      [autorizacion],
    );
    const reflejo = await e.dueno.post(`/api/libro-de-ventas/documentos/${documento!.id}/reflejar-anulacion-sat`, {});
    await comoPropietario('insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, $2)', modulo);
    expect(reflejo.estado, JSON.stringify(reflejo.cuerpo)).toBe(200);

    const anulada = await anularConFactura(e, venta, { causa: 'fel_anulada_en_la_sat' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await estadoDe(autorizacion)).cargos).toEqual([]);
    const pendientes = await comoPropietario<{ pendiente: boolean }>(
      `select anulacion_pendiente_en_destino_en is not null as pendiente from libro_de_ventas.documentos where id = $1`,
      [documento!.id],
    );
    expect(pendientes).toEqual([{ pendiente: false }]);
  });
});

describe('lo que rechaza sin cambiar nada', () => {
  it('otra causa que la autorizada, un motivo largo con la SAT y anular desde el libro', async () => {
    const { venta, solicitud } = await vender();

    const otraCausa = await anularConFactura(e, venta, {
      causa: 'fel_anulada_en_la_sat',
      causaAutorizada: 'error_de_captura',
    });
    const largo = await anularConFactura(e, venta, { causa: 'fel_anulada_en_la_sat', motivo: 'a'.repeat(256) });
    const [documento] = await comoPropietario<{ id: string }>(
      'select id from libro_de_ventas.documentos where lower(autorizacion_fel::text) = lower($1)',
      [solicitud.autorizacion],
    );
    const delLibro = await e.dueno.post(`/api/libro-de-ventas/documentos/${documento!.id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'x',
    });

    expect(otraCausa.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(largo.cuerpo.error.codigo).toBe('venta_invalida');
    expect(delLibro.cuerpo.error.codigo).toBe('documento_de_una_venta');
    expect((await estadoDe(solicitud.autorizacion)).cargos).toHaveLength(1);
  });

  it('con una nota de crédito vigente: ni la venta, ni la certificación, ni la existencia cambian', async () => {
    const { venta, solicitud } = await vender();
    const antes = await existenciaDe(e.articuloId);
    const [linea] = await comoPropietario<{ documento: string; concepto: string }>(
      `select d.id as documento, l.concepto_de_ingreso_id as concepto from libro_de_ventas.documentos d
       join libro_de_ventas.lineas_de_documento l on l.documento_id = d.id
       where lower(d.autorizacion_fel::text) = lower($1)`,
      [solicitud.autorizacion],
    );
    const nota = await e.dueno.post('/api/libro-de-ventas/documentos', {
      ...{ tipo: 'nota_de_credito', documentoAfectadoId: linea!.documento, clienteId: e.clienteId },
      ...{ serie: 'NC', numero: '1', fechaEmision: HOY, destino: 'cuentas-por-cobrar' },
      lineas: [{ conceptoDeIngresoId: linea!.concepto, total: '112.00' }],
    });
    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);

    const respuesta = await anularConFactura(e, venta, { causa: 'error_de_captura' });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(respuesta.estado).toBeLessThan(500);
    expect((await certificacionDe(solicitud.autorizacion))[0]!.descartada).toBe(false);
    expect(await existenciaDe(e.articuloId)).toBe(antes);
  });

  it('dos anulaciones a la vez: pasa una sola', async () => {
    const { venta } = await vender();

    const respuestas = await Promise.all([
      anularConFactura(e, venta, { causa: 'error_de_captura' }),
      anularConFactura(e, venta, { causa: 'fel_anulada_en_la_sat' }),
    ]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 422]);
  });
});
