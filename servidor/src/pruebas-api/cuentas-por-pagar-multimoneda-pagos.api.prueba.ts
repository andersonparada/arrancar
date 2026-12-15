/**
 * MM-C3: los pagos de Cuentas por pagar con moneda. Misma moneda (dólares con dólares), cruzados en los dos sentidos con
 * quetzales y su tipo acordado, retención, cuenta de apertura, reaplicar, anular y las formas que solo pagan quetzales.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias } from './soporte/escenario-de-documentos.js';
import { movimientoDe } from './soporte/ordenes-de-bancos.js';
import { pagoEnEfectivo, repartirMal, unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { RUTA_DE_RETIROS, retiroConNota } from './soporte/cuentas-por-pagar-retiros.js';

const RUTA = '/api/cuentas-por-pagar';
const entorno = usarEntornoApi();
let d: PagosEnDolares;

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmpagos');
});

afterAll(() => PagosEnDolares.limpiar());

const pagar = (cuerpo: Record<string, unknown>) => d.e.pagar(cuerpo);
const ficha = async (id: string) => (await d.e.propietario().get(`${RUTA}/documentos/${id}`)).cuerpo;

const filaDelPago = async (id: string) => {
  const [fila] = await consultar<Record<string, string>>(
    `select moneda, moneda_de_los_cargos, tipo_de_cambio::text, tipo_de_referencia::text, monto::text,
            monto_en_quetzales::text from cuentas_por_pagar.pagos where id = $1`,
    [id],
  );
  return fila!;
};

const lineasDelPago = (id: string) =>
  consultar<Record<string, string>>(
    `select moneda, monto::text, monto_pagado::text, monto_en_quetzales::text, retencion_descontada::text
       from cuentas_por_pagar.aplicaciones_de_pagos where pago_id = $1 order by monto`,
    [id],
  );

describe('pagar en dólares con una cuenta en dólares', () => {
  it('el cheque sale en dólares y el pago guarda el tipo de referencia y su equivalente en quetzales', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1102.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const pago = respuesta.cuerpo;
    expect(pago).toMatchObject({ monto: '1102.00', moneda: 'USD', monedaDeLosCargos: 'USD', montoPagado: '1102.00' });
    expect(pago).toMatchObject({ tipoDeCambio: '7.5', montoEnQuetzales: '8265.00', estado: 'vigente' });
    expect(pago.aplicaciones[0]).toMatchObject({ moneda: 'USD', montoPagado: '1102.00', montoEnQuetzales: '8265.00' });
    expect(await filaDelPago(pago.id)).toMatchObject({
      moneda: 'USD',
      monto: '1102.00',
      monto_en_quetzales: '8265.00',
    });
    const cheque = await movimientoDe(d.e.propietario(), pago.movimiento.id);
    expect(cheque).toMatchObject({ tipo: 'cheque', monto: '1102.00', moneda: 'USD', montoEnQuetzales: '8265.00' });
    expect(await ficha(cargo)).toMatchObject({ saldo: '0.00', estadoDePago: 'pagado' });
  });

  it('el tipo no se escribe cuando la cuenta y la deuda son de la misma moneda', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(
      d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], { tipoDeCambio: '7.7' }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_cambio_del_pago_no_editable');
  });

  it('descuenta la retención en dólares, la del documento, en el primer pago', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('5600.00');
    const retencion = (await ficha(cargo)).retenciones as string;
    expect(Number(retencion)).toBeGreaterThan(0);

    const primero = await pagar(d.notaEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1000.00' }]));
    const segundo = await pagar(d.notaEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '500.00' }]));

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    expect(primero.cuerpo.aplicaciones[0]).toMatchObject({ retencionDescontada: retencion, monto: '1000.00' });
    expect(segundo.cuerpo.aplicaciones[0]).toMatchObject({ retencionDescontada: '0.00', monto: '500.00' });
  });

  it('no mezcla cargos de dos monedas en un pago', async () => {
    const enDolares = await d.proveedorConCargo();
    const { cargo: enQuetzales } = await d.cargo(enDolares.proveedor, { moneda: 'GTQ' });

    const respuesta = await pagar(
      d.chequeEnDolares(enDolares.proveedor.proveedorId, [
        { cargoId: enDolares.cargo, monto: '100.00' },
        { cargoId: enQuetzales, monto: '100.00' },
      ]),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('monedas_mezcladas_en_el_pago');
  });
});

describe('deuda en dólares y cuenta en quetzales', () => {
  it('con el tipo acordado: la nota sale en quetzales y el pago guarda lo acordado contra la referencia', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(
      d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], { tipoDeCambio: '7.7' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const pago = respuesta.cuerpo;
    expect(pago).toMatchObject({ monto: '100.00', monedaDeLosCargos: 'USD', moneda: 'GTQ', montoPagado: '770.00' });
    expect(pago).toMatchObject({ tipoDeCambio: '7.7', tipoDeReferencia: '7.5', montoEnQuetzales: '770.00' });
    expect(pago.aplicaciones[0]).toMatchObject({ monto: '100.00', montoPagado: '770.00', montoEnQuetzales: '770.00' });
    expect(await movimientoDe(d.e.propietario(), pago.movimiento.id)).toMatchObject({ monto: '770.00', moneda: 'GTQ' });
    expect((await ficha(cargo)).saldo).toBe('1002.00');
  });

  it('sin tipo escrito usa la referencia de la fecha', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]));

    expect(respuesta.cuerpo).toMatchObject({ montoPagado: '750.00', tipoDeCambio: '7.5', montoEnQuetzales: '750.00' });
  });

  it('el tipo escrito debe ser un tipo de cambio válido', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(
      d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], { tipoDeCambio: 'siete' }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_cambio_invalido');
  });
});

describe('deuda en quetzales y cuenta en dólares', () => {
  it('con el tipo acordado: la cuenta en dólares da lo que valen los quetzales y Bancos guarda lo acordado', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('1120.00', 'GTQ');

    const respuesta = await pagar(
      d.notaEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '760.00' }], { tipoDeCambio: '7.6' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const pago = respuesta.cuerpo;
    expect(pago).toMatchObject({ monto: '760.00', monedaDeLosCargos: 'GTQ', moneda: 'USD', montoPagado: '100.00' });
    expect(pago).toMatchObject({ tipoDeCambio: '7.6', tipoDeReferencia: '7.5', montoEnQuetzales: '760.00' });
    const nota = await movimientoDe(d.e.propietario(), pago.movimiento.id);
    expect(nota).toMatchObject({ monto: '100.00', moneda: 'USD', montoEnQuetzales: '760.00' });
    expect((await ficha(cargo)).saldo).toBe('360.00');
  });
});

describe('montos diminutos y comprobante', () => {
  it('un residuo de centavos en quetzales no se paga desde una cuenta en dólares: se rechaza por campo, no es 500', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('1120.00', 'GTQ');

    const respuesta = await pagar(
      d.notaEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '0.03' }], { tipoDeCambio: '7.6' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('monto_sin_equivalente_en_el_pago');
    expect(respuesta.cuerpo.error.detalles).toMatchObject({ campo: 'aplicaciones.0.monto' });
  });

  it('el comprobante dice la moneda de los cargos y la cantidad en letras con el nombre de la moneda del catálogo, no en quetzales', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const pago = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1102.00' }]))).cuerpo;

    const hoja = (await d.e.propietario().get(`${RUTA}/pagos/${pago.id}/comprobante`)).cuerpo;

    expect(hoja).toMatchObject({
      moneda: 'USD',
      totalPagado: '1102.00',
      totalEnLetras: 'Mil ciento dos dólares con 00/100',
    });
  });
});

describe('el tipo anterior por falta de publicación (PU-10)', () => {
  /** El día de entre semana más reciente entre ayer y anteayer: sin tipo publicado pero con uno anterior utilizable. */
  const sinPublicacion = [haceDias(1), haceDias(2)].find(
    (fecha) => ![0, 6].includes(new Date(`${fecha}T12:00:00Z`).getUTCDay()),
  );

  it.skipIf(!sinPublicacion)('pide confirmarlo y, confirmado, paga con el tipo anterior', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const cuerpo = d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], {
      fecha: sinPublicacion,
    });

    const sinConfirmar = await pagar(cuerpo);
    const confirmado = await pagar({ ...cuerpo, confirmarTipoAnterior: true });

    expect(sinConfirmar.estado, JSON.stringify(sinConfirmar.cuerpo)).toBe(422);
    expect(sinConfirmar.cuerpo.error.codigo).toBe('tipo_de_cambio_anterior_sin_confirmar');
    expect(confirmado.estado, JSON.stringify(confirmado.cuerpo)).toBe(201);
    expect(confirmado.cuerpo).toMatchObject({ moneda: 'USD', tipoDeCambio: '7.5' });
  });
});

describe('reaplicar y anular un pago en dólares', () => {
  it('reaplicar conserva lo que salió de la cuenta y lo liquidado, y solo acepta cargos de la misma moneda', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const { cargo: otro } = await d.cargo(proveedor);
    const { cargo: enQuetzales } = await d.cargo(proveedor, { moneda: 'GTQ' });
    const pago = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]))).cuerpo;

    const rechazada = await d.e.propietario().post(`${RUTA}/pagos/${pago.id}/reaplicar`, {
      motivo: 'Cargo equivocado',
      aplicaciones: [{ cargoId: enQuetzales, monto: '300.00' }],
    });
    const reaplicada = await d.e.propietario().post(`${RUTA}/pagos/${pago.id}/reaplicar`, {
      motivo: 'Cargo equivocado',
      aplicaciones: [{ cargoId: otro, monto: '300.00' }],
    });

    expect(rechazada.cuerpo.error.codigo).toBe('moneda_distinta_en_la_reaplicacion');
    expect(reaplicada.estado, JSON.stringify(reaplicada.cuerpo)).toBe(200);
    expect(await lineasDelPago(pago.id)).toEqual([
      {
        moneda: 'USD',
        monto: '300.00',
        monto_pagado: '300.00',
        monto_en_quetzales: '2250.00',
        retencion_descontada: '18.00',
      },
    ]);
  });

  it('anular deja el pago anulado y libera el saldo del cargo', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const pago = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1102.00' }]))).cuerpo;

    const anulado = await d.e.propietario().post(`${RUTA}/pagos/${pago.id}/anular`, { motivo: 'Error de prueba' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', moneda: 'USD', montoEnQuetzales: '8265.00' });
    expect((await ficha(cargo)).saldo).toBe('1102.00');
  });
});

describe('las formas que solo pagan quetzales', () => {
  it('un retiro de efectivo no sale de una cuenta en dólares', async () => {
    const retiro = await d.e
      .propietario()
      .post(RUTA_DE_RETIROS, retiroConNota(d.e, '100.00', { cuentaBancariaId: d.cuentaEnDolares.id }));

    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(422);
    expect(retiro.cuerpo.error.codigo).toBe('moneda_de_la_cuenta_distinta');
  });

  it('el efectivo no paga una deuda en dólares', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const retiro = await unRetiro(d.e, '500.00');

    await repartirMal(d.e.propietario(), retiro.id, {
      pagos: [pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }])],
      estado: 422,
      codigo: 'forma_de_pago_solo_en_quetzales',
    });
  });
});
