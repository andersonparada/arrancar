/**
 * VCJ-9 (D1): ligar la factura con la venta ya anotada sin factura, desde el Libro de ventas y desde «Venta con
 * factura», contra PostgreSQL real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { existenciaDe } from './ventas-con-descarga.soporte.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { vender } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;
let consecutivo = 0;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligaconventas');
  const [producto] = await comoPropietario<{ id: string }>(
    'select concepto_de_ingreso_id as id from cuentas_por_cobrar.productos where id = $1',
    [e.productoId],
  );
  conceptoId = producto!.id;
});

const unQuintal = (fiado: boolean) =>
  vender(e, {
    clienteId: e.clienteId,
    motivoDeControl: 'contingencia',
    lineas: [{ productoId: e.productoId, cantidad: '1' }],
    pagos: fiado ? [] : [{ medioId: e.medios.efectivo, monto: '112.00' }],
    condicion: fiado ? 'credito' : 'contado',
  });

function factura(cambios: Record<string, unknown> = {}) {
  consecutivo += 1;
  return {
    ...{ tipo: 'factura', clienteId: e.clienteId, serie: 'LG', numero: String(consecutivo), fechaEmision: HOY },
    lineas: [{ conceptoDeIngresoId: conceptoId, total: '112.00' }],
    ...cambios,
  };
}

const registrar = (cambios: Record<string, unknown> = {}) => e.dueno.post(LIBRO, factura(cambios));

const anular = (documentoId: string) =>
  e.dueno.post(`${LIBRO}/${documentoId}/anular`, {
    causa: 'fel_anulada_en_la_sat',
    motivo: 'Anulada en la SAT',
    fechaDeAnulacion: HOY,
  });

const cargosDe = (ventaId: string) =>
  comoPropietario<{ estado: string }>(
    `select c.estado from cuentas_por_cobrar.documentos c where c.venta_id = $1 and c.origen = 'venta_de_control'`,
    [ventaId],
  );

const regularizacionesDe = (ventaId: string) =>
  comoPropietario<{ vigente: boolean }>(
    'select vigente from cuentas_por_cobrar.regularizacion_ventas where venta_id = $1 order by vigente',
    [ventaId],
  );

describe('ligar la factura con la venta de contado ya anotada', () => {
  it('pregunta sin guardar nada y, con «sí», la liga sin cartera ni otra venta', async () => {
    const venta = await unQuintal(false);
    const existencia = await existenciaDe(e.articuloId);

    const pregunta = await registrar({ numero: 'C1' });
    expect(pregunta.cuerpo.error.codigo, JSON.stringify(pregunta.cuerpo)).toBe('factura_de_venta_anotada');
    expect(pregunta.cuerpo.error.detalles.ventas).toEqual([expect.objectContaining({ ventaId: venta.id })]);

    const ligada = await registrar({ numero: 'C1', ventasAnotadas: [venta.id] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(ligada.cuerpo.documento).toMatchObject({ destino: null, puedeEliminar: false, puedeAnular: true });
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
    expect(await existenciaDe(e.articuloId)).toBe(existencia);

    const anulada = await anular(ligada.cuerpo.documento.id);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: false }]);

    const otraVez = await registrar({ numero: 'C2', ventasAnotadas: [venta.id] });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
  });

  it('con «es otra venta» la registra y lo deja en la auditoría', async () => {
    const venta = await unQuintal(false);

    const otra = await registrar({ numero: 'O1', esOtraVenta: true });

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    expect(await regularizacionesDe(venta.id)).toEqual([]);
    const [rastro] = await comoPropietario<{ motivo: string }>(
      'select motivo from core.auditoria where registro_id = $1',
      [otra.cuerpo.documento.id],
    );
    expect(rastro!.motivo).toMatch(/^es_otra_venta/);
  });
});

describe('ligar la factura con la venta fiada', () => {
  it('traslada la deuda a la factura y, al anularla, el comprobante vuelve', async () => {
    const venta = await unQuintal(true);

    const ligada = await registrar({ numero: 'F1', ventasAnotadas: [venta.id] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(ligada.cuerpo.documento.destino).toBe('cuentas-por-cobrar');
    expect(await cargosDe(venta.id)).toEqual([{ estado: 'sustituido' }]);

    const anulada = await anular(ligada.cuerpo.documento.id);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await cargosDe(venta.id)).toEqual([{ estado: 'vigente' }]);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: false }]);
  });

  it('un total que no es el de la venta no la liga', async () => {
    const venta = await unQuintal(true);

    const rechazada = await registrar({
      numero: 'F2',
      ventasAnotadas: [venta.id],
      lineas: [{ conceptoDeIngresoId: conceptoId, total: '100.00' }],
    });

    expect(rechazada.cuerpo.error.codigo).toBe('liga_no_valida');
    expect(await cargosDe(venta.id)).toEqual([{ estado: 'vigente' }]);
  });
});

describe('«Venta con factura» de una venta ya anotada', () => {
  it('pregunta antes de mover la bodega y, con «sí», no crea otra venta', async () => {
    const venta = await unQuintal(false);
    const existencia = await existenciaDe(e.articuloId);
    const pedido = conFactura(e, {
      total: '112.00',
      condicion: 'contado',
      pagos: [{ medioId: e.medios.efectivo, monto: '112.00' }],
      lineas: [{ productoId: e.productoId, cantidad: '1', precioUnitario: '112.00' }],
    });

    const pregunta = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);
    expect(pregunta.cuerpo.error.codigo, JSON.stringify(pregunta.cuerpo)).toBe('factura_de_venta_anotada');

    const ligada = await e.dueno.post(REGISTRAR_CON_FACTURA, { ...pedido, ventasAnotadas: [venta.id] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(ligada.cuerpo.id).toBe(venta.id);
    expect(await existenciaDe(e.articuloId)).toBe(existencia);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
  });
});
