/**
 * MM-C2: los documentos de Cuentas por pagar en moneda extranjera. Se recibe la factura en dólares (deuda en dólares y su
 * equivalente fiscal en quetzales), la nota de la misma moneda la rebaja con su tipo, el saldo inicial toma el tipo del
 * corte, la contraseña lleva una sola moneda y el ajuste guarda su tipo y equivalente.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/cuentas-por-pagar.contratos.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { EscenarioDeContrasenas, cuerpoDeContrasena } from './soporte/cuentas-por-pagar-contrasenas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/cuentas-por-pagar';
const MOTIVO = 'Prueba de Cuentas por pagar en dólares';
const entorno = usarEntornoApi();
let con: EscenarioDeContrasenas;
let sin: EscenarioDeContrasenas;

const propietario = () => con.propietario();
const enDolares = (cambios: Record<string, unknown> = {}) => ({ moneda: 'USD', ...cambios });

async function cargarTipo(fecha: string, referencia: string): Promise<void> {
  const respuesta = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha,
    referencia,
    motivo: MOTIVO,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

beforeAll(async () => {
  con = await EscenarioDeContrasenas.preparar(entorno, 'cxpmmdocs', [...MODULOS_DE_CUENTAS_POR_PAGAR, 'multimoneda']);
  sin = await EscenarioDeContrasenas.preparar(entorno, 'cxpmmsin');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: con.escenario.cuenta.empresaId });
  for (const fecha of [haceDias(31), haceDias(3), HOY]) await cargarTipo(fecha, '7.5');
});

afterAll(async () => {
  await consultar('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

/** La factura retiene 100 (en su moneda y en quetzales): una nota por todo el total deja 100 de saldo libre. */
const retenerCien = (libroId: string) =>
  consultar(
    `update cuentas_por_pagar.documentos set retenciones = 100, retenciones_en_quetzales = 750 where documento_id = $1`,
    [libroId],
  );

const filaDe = async (libroId: string) => {
  const [fila] = await consultar<Record<string, string> & { id: string }>(
    `select id, moneda, tipo_de_cambio::text, fecha_del_tipo_de_cambio::text, total::text, retenciones::text,
            total_en_quetzales::text, retenciones_en_quetzales::text
       from cuentas_por_pagar.documentos where documento_id = $1`,
    [libroId],
  );
  return fila!;
};

describe('recibir una factura en dólares', () => {
  it('la deuda queda en dólares y al lado su equivalente fiscal en quetzales', async () => {
    const libroId = await con.documentos.registrar(enDolares());

    const fila = await filaDe(libroId);

    expect(fila).toMatchObject({
      moneda: 'USD',
      total: '1120.00',
      total_en_quetzales: '8400.00',
      retenciones: '0.00',
      retenciones_en_quetzales: '0.00',
      fecha_del_tipo_de_cambio: haceDias(3),
    });
    expect(Number(fila.tipo_de_cambio)).toBe(7.5);
  });

  it('en quetzales todo sigue igual: tipo 1 y equivalentes iguales', async () => {
    const fila = await filaDe(await con.documentos.registrar());

    expect(fila).toMatchObject({ moneda: 'GTQ', total: '1120.00', total_en_quetzales: '1120.00' });
    expect(Number(fila.tipo_de_cambio)).toBe(1);
  });

  it('la ficha en Cuentas por pagar trae la moneda del documento', async () => {
    const libroId = await con.documentos.registrar(enDolares());
    const { id } = await filaDe(libroId);

    const ficha = await propietario().get(`${RUTA}/documentos/${id}`);

    expect(ficha.cuerpo).toMatchObject({ moneda: 'USD', total: '1120.00' });
  });
});

describe('una nota en dólares', () => {
  it('rebaja la factura en dólares y guarda su moneda, el tipo de su fecha y el equivalente', async () => {
    const facturaId = await con.documentos.registrar(
      enDolares({ lineas: [{ conceptoId: con.escenario.conceptoId, total: '600.00' }] }),
    );
    const notaId = await con.documentos.registrarNota('NCRE', facturaId, { total: '500.00', moneda: 'USD' });

    const [aplicacion] = await consultar<Record<string, string>>(
      `select a.moneda, a.monto::text, a.tipo_de_cambio::text, a.monto_en_quetzales::text
         from cuentas_por_pagar.aplicaciones_de_notas a join cuentas_por_pagar.documentos n on n.id = a.nota_id
        where n.documento_id = $1`,
      [notaId],
    );

    expect(aplicacion).toMatchObject({ moneda: 'USD', monto: '500.00', monto_en_quetzales: '3750.00' });
    expect(Number(aplicacion!.tipo_de_cambio)).toBe(7.5);
  });

  it('el ajuste del saldo libre de una nota en dólares guarda su moneda, tipo y equivalente', async () => {
    const facturaId = await con.documentos.registrar(enDolares());
    await retenerCien(facturaId);
    const notaId = await con.documentos.registrarNota('NCRE', facturaId, { total: '1120.00', moneda: 'USD' });
    const { id: notaPropia } = await filaDe(notaId);
    const registrada = await propietario().post(`${RUTA}/documentos/registrar`, { documentos: [{ id: notaPropia }] });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(200);

    const respuesta = await propietario().post(`${RUTA}/documentos/${notaPropia}/ajustes`, {
      causa: 'no_recuperable',
      motivo: 'El proveedor cerró',
      monto: '100.00',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [ajuste] = await consultar<Record<string, string>>(
      'select moneda, monto::text, tipo_de_cambio::text, monto_en_quetzales::text from cuentas_por_pagar.ajustes_de_saldo where documento_id = $1',
      [notaPropia],
    );
    expect(ajuste).toMatchObject({ moneda: 'USD', monto: '100.00', monto_en_quetzales: '750.00' });
  });

  it('la ficha da el tope de «Diferencia menor» en dólares y los mensajes nombran la moneda', async () => {
    const facturaId = await con.documentos.registrar(enDolares());
    await retenerCien(facturaId);
    const notaId = await con.documentos.registrarNota('NCRE', facturaId, { total: '1120.00', moneda: 'USD' });
    const { id: notaPropia } = await filaDe(notaId);
    await propietario().post(`${RUTA}/documentos/registrar`, { documentos: [{ id: notaPropia }] });

    const ficha = await propietario().get(`${RUTA}/documentos/${notaPropia}`);
    const sobre = await propietario().post(`${RUTA}/documentos/${notaPropia}/ajustes`, {
      causa: 'diferencia_menor',
      motivo: 'Redondeo',
      monto: '100.00',
    });

    expect(ficha.cuerpo.moneda).toBe('USD');
    expect(ficha.cuerpo.topeDiferenciaMenor).toBe('3.33');
    expect(sobre.cuerpo.error.codigo).toBe('diferencia_menor_sobre_el_tope');
    expect(sobre.cuerpo.error.mensaje).toContain('USD 3.33');
  });

  it('una nota en quetzales no se aplica a mano a una factura en dólares', async () => {
    const proveedor = await con.unProveedor();
    const facturaUsd = await filaDe(await con.documentos.registrar({ ...proveedor, ...enDolares() }));
    const facturaGtq = await con.documentos.registrar({ ...proveedor });
    await consultar('update cuentas_por_pagar.documentos set retenciones = 100 where documento_id = $1', [facturaGtq]);
    const notaGtq = await filaDe(
      await con.documentos.registrarNota('NCRE', facturaGtq, { total: '1120.00', ...proveedor }),
    );
    await propietario().post(`${RUTA}/documentos/registrar`, { documentos: [{ id: notaGtq.id }] });

    const respuesta = await propietario().post(`${RUTA}/documentos/${notaGtq.id}/aplicaciones`, {
      aplicaciones: [{ cargoId: facturaUsd.id, monto: '10.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('moneda_distinta_en_la_aplicacion');
  });
});

describe('contraseñas de una moneda', () => {
  it('una contraseña de dólares guarda su moneda y la de sus documentos', async () => {
    const proveedor = await con.unProveedor();
    const libroId = await con.documentos.registrar({ ...proveedor, ...enDolares() });
    const { id } = await filaDe(libroId);

    const respuesta = await con.crear(cuerpoDeContrasena(proveedor.proveedorId, [id]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [fila] = await consultar<{ moneda: string; en_documentos: string }>(
      `select c.moneda, (select string_agg(distinct d.moneda, ',') from cuentas_por_pagar.contrasena_documentos d
                          where d.contrasena_id = c.id) as en_documentos
         from cuentas_por_pagar.contrasenas c where c.id = $1`,
      [respuesta.cuerpo.id],
    );
    expect(fila).toEqual({ moneda: 'USD', en_documentos: 'USD' });
  });

  it('rechaza mezclar dólares y quetzales en la misma contraseña', async () => {
    const proveedor = await con.unProveedor();
    const enUsd = (await filaDe(await con.documentos.registrar({ ...proveedor, ...enDolares() }))).id;
    const enGtq = await con.unCargo(proveedor);

    const respuesta = await con.crear(cuerpoDeContrasena(proveedor.proveedorId, [enUsd, enGtq]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('moneda_distinta_en_la_contrasena');
  });
});

describe('saldos iniciales en dólares', () => {
  const solicitud = (cambios: Record<string, unknown> = {}) => ({
    proveedorId: con.escenario.proveedorId,
    tipo: 'factura',
    serie: 'USD',
    numero: String(Math.floor(Math.random() * 1_000_000)),
    fechaEmision: haceDias(60),
    vencimiento: haceDias(20),
    total: '1000.00',
    retenciones: '0.00',
    retencionesPorPracticar: '0.00',
    saldoPendiente: '1000.00',
    referencia: null,
    tieneActivoFijo: false,
    ...cambios,
  });

  it('toma el tipo de la fecha de corte (el día anterior al inicio) y guarda los equivalentes', async () => {
    const respuesta = await propietario().post(`${RUTA}/saldos-iniciales`, solicitud({ moneda: 'USD' }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      moneda: 'USD',
      total: '1000.00',
      totalEnQuetzales: '7500.00',
      saldoPendiente: '1000.00',
    });
    const [fila] = await consultar<Record<string, string>>(
      'select fecha_del_tipo_de_cambio::text as corte, tipo_de_cambio::text from cuentas_por_pagar.documentos where id = $1',
      [respuesta.cuerpo.id],
    );
    expect(fila!.corte).toBe(haceDias(31));
  });

  it('corregir a quetzales vuelve el tipo a uno', async () => {
    const creado = await propietario().post(`${RUTA}/saldos-iniciales`, solicitud({ moneda: 'USD' }));

    const corregido = await propietario().put(
      `${RUTA}/saldos-iniciales/${creado.cuerpo.id}`,
      solicitud({ serie: 'USD', moneda: 'GTQ' }),
    );

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(corregido.cuerpo).toMatchObject({ moneda: 'GTQ', totalEnQuetzales: '1000.00' });
  });

  it('corregir sin moneda conserva la moneda guardada', async () => {
    const creado = await propietario().post(`${RUTA}/saldos-iniciales`, solicitud({ moneda: 'USD' }));

    const corregido = await propietario().put(
      `${RUTA}/saldos-iniciales/${creado.cuerpo.id}`,
      solicitud({ serie: 'USD' }),
    );

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(corregido.cuerpo).toMatchObject({ moneda: 'USD', totalEnQuetzales: creado.cuerpo.totalEnQuetzales });
  });

  it('con Multimoneda apagado solo se admite el quetzal', async () => {
    await sin.propietario().put(`/api/empresas/${sin.escenario.cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: haceDias(30),
    });

    const respuesta = await sin.propietario().post(`${RUTA}/saldos-iniciales`, {
      ...solicitud({ moneda: 'USD' }),
      proveedorId: sin.escenario.proveedorId,
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('moneda_no_disponible');
  });
});
