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
import { P } from './ventas-y-cobros.soporte.js';

const CAJAS = `/api/${P}/cajas`;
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

/** El pedido de «Venta con factura» de un quintal pagado de contado. */
const pedidoDeUnQuintal = (cambios: Record<string, unknown> = {}) =>
  conFactura(e, {
    total: '112.00',
    condicion: 'contado',
    pagos: [{ medioId: e.medios.efectivo, monto: '112.00' }],
    lineas: [{ productoId: e.productoId, cantidad: '1', precioUnitario: '112.00' }],
    ...cambios,
  });

/**
 * Pasa a Sofía a otra caja y le deja transcribir. Va por la base porque otro inicio de sesión pasa el límite de diez por
 * minuto del archivo.
 */
async function personaDeOtraCaja() {
  const caja = await e.dueno.post(CAJAS, { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true });
  expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(201);
  const { id } = (await e.sinTranscribir.get('/api/sesion')).cuerpo.usuario;
  await comoPropietario(
    `insert into core.rol_permisos (rol_id, permiso)
     select rol_id, $2 from core.usuario_roles where usuario_id = $1`,
    [id, `${P}.dte.transcribir`],
  );
  await comoPropietario('update cuentas_por_cobrar.accesos_a_cajas set caja_id = $2 where usuario_id = $1', [
    id,
    caja.cuerpo.id,
  ]);
  await comoPropietario(
    'insert into empresas.accesos_a_localidades (empresa_id, usuario_id, localidad_id) values ($1, $2, $3)',
    [e.cuenta.empresaId, id, e.localidadId],
  );
  return { cliente: e.sinTranscribir, cajaId: caja.cuerpo.id as string };
}

describe('«Venta con factura» de una venta ya anotada', () => {
  it('de una caja que quien factura no ve, liga y responde solo número, id y documento', async () => {
    const sofia = await personaDeOtraCaja();
    for (const fiada of [false, true]) {
      const venta = await unQuintal(fiada);
      const pedido = pedidoDeUnQuintal({ cajaId: sofia.cajaId, ventasAnotadas: [venta.id] });

      const ligada = await sofia.cliente.post(REGISTRAR_CON_FACTURA, pedido);

      expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
      expect(ligada.cuerpo).toMatchObject({ id: venta.id, sinAcceso: true, documentoDeLibroId: expect.any(String) });
      expect(ligada.cuerpo.lineas).toBeUndefined();
      expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
    }
  });

  it('con «es otra venta» la registra y lo deja en la auditoría', async () => {
    const anotada = await unQuintal(false);
    const pedido = pedidoDeUnQuintal({ esOtraVenta: true });

    const otra = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    expect(otra.cuerpo.id).not.toBe(anotada.id);
    const motivos = await comoPropietario<{ motivo: string }>(
      `select a.motivo from core.auditoria a join libro_de_ventas.documentos d on d.id::text = a.registro_id::text
       where d.autorizacion_fel = $1`,
      [pedido.autorizacion],
    );
    expect(motivos.map(({ motivo }) => motivo)).toContainEqual(expect.stringMatching(/^es_otra_venta/));
  });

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

describe('lo que leen las pantallas de una venta ligada', () => {
  const VENTAS = `/api/${P}/ventas`;

  it('elige las ventas, las liga sin renglones ni pago y las dos fichas dicen a qué están ligadas', async () => {
    const venta = await unQuintal(false);
    const porLigar = await e.dueno.get(`${VENTAS}/por-ligar?clienteId=${e.clienteId}&fecha=${HOY}`);
    expect(porLigar.cuerpo.ventas.map(({ ventaId }: { ventaId: string }) => ventaId)).toContain(venta.id);

    const pedido = pedidoDeUnQuintal({ ventasAnotadas: [venta.id], lineas: [], pagos: [] });
    const ligada = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido);
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);

    const ficha = await e.dueno.get(`${VENTAS}/${venta.id}`);
    const { documentoId } = ficha.cuerpo.facturaLigada;
    expect(ficha.cuerpo.facturaLigada).toMatchObject({ serie: 'FIN', numero: pedido.numero, fecha: HOY });
    const cubiertas = await e.dueno.get(`${VENTAS}/de-la-factura/${documentoId}`);
    expect(cubiertas.cuerpo).toEqual([expect.objectContaining({ ventaId: venta.id, total: '112.00' })]);

    await anular(documentoId);
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaLigada).toBeNull();
    expect((await e.dueno.get(`${VENTAS}/de-la-factura/${documentoId}`)).cuerpo).toEqual([]);
  });

  it('la venta de mostrador se ofrece, pero no cuenta como venta del cliente', async () => {
    const suya = await unQuintal(false);
    const deMostrador = await vender(e, {
      motivoDeControl: 'contingencia',
      lineas: [{ productoId: e.productoId, cantidad: '1' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '112.00' }],
    });

    const { cuerpo } = await e.dueno.get(`${VENTAS}/por-ligar?clienteId=${e.clienteId}&fecha=${HOY}`);

    const ids = cuerpo.ventas.map(({ ventaId }: { ventaId: string }) => ventaId);
    expect(ids).toEqual(expect.arrayContaining([suya.id, deMostrador.id]));
    expect(ids.indexOf(suya.id)).toBeLessThan(ids.indexOf(deMostrador.id));
    const [delCliente] = await comoPropietario<{ cuantas: number }>(
      `select count(*)::int as cuantas from cuentas_por_cobrar.ventas v where v.id = any ($1) and v.cliente_id = $2`,
      [ids, e.clienteId],
    );
    expect(cuerpo.delCliente).toBe(delCliente!.cuantas);
    expect(delCliente!.cuantas).toBeLessThan(ids.length);
  });

  it('sin ventas anotadas, «Venta con factura» sigue pidiendo los renglones', async () => {
    const sinRenglones = await e.dueno.post(REGISTRAR_CON_FACTURA, pedidoDeUnQuintal({ lineas: [] }));
    expect(sinRenglones.estado).toBe(400);
  });
});
