/**
 * U-4: una deuda en dólares se paga con la tarjeta de crédito en quetzales (el POS local cobra en quetzales) con el tipo
 * acordado del comprobante, como el cheque cruzado. Una deuda en quetzales no se paga con la parte en dólares de una
 * tarjeta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearTarjeta, cuerpoDeTarjeta } from './soporte/cuentas-por-pagar-tarjeta.js';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let d: PagosEnDolares;
let tarjetaId = '';

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmtarjeta');
  tarjetaId = await crearTarjeta(d.e);
});

afterAll(() => PagosEnDolares.limpiar());

const conTarjeta = (
  datos: { proveedorId: string; monto: string; cargoId: string },
  cambios: Record<string, unknown>,
) => {
  const { proveedorId, monto, cargoId } = datos;
  return d.e.pagar(
    cuerpoDeTarjeta({ proveedorId, cuentaBancariaId: tarjetaId, aplicaciones: [{ cargoId, monto }] }, cambios),
  );
};

const filaDelPago = async (id: string) => {
  const [fila] = await consultar<Record<string, string>>(
    `select forma, moneda, moneda_de_los_cargos, monto::text, tipo_de_cambio::text, monto_en_quetzales::text
       from cuentas_por_pagar.pagos where id = $1`,
    [id],
  );
  return fila!;
};

describe('pagar una deuda en dólares con una tarjeta en quetzales', () => {
  it('se paga con el tipo acordado del comprobante y el cargo en la tarjeta es en quetzales', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('1120.00');

    const respuesta = await conTarjeta(
      { proveedorId: proveedor.proveedorId, monto: '900.00', cargoId: cargo },
      { tipoDeCambio: '7.6' },
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await filaDelPago(respuesta.cuerpo.id as string)).toMatchObject({
      forma: 'tarjeta',
      moneda: 'GTQ',
      moneda_de_los_cargos: 'USD',
      tipo_de_cambio: '7.60000000',
      monto_en_quetzales: '6840.00',
    });
    const ficha = (await d.e.propietario().get(`/api/cuentas-por-pagar/documentos/${cargo}`)).cuerpo;
    expect(ficha.saldo).toBe('202.00');
  });

  it('sin tipo acordado usa la referencia del día', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('100.00');

    const respuesta = await conTarjeta({ proveedorId: proveedor.proveedorId, monto: '100.00', cargoId: cargo }, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await filaDelPago(respuesta.cuerpo.id as string)).toMatchObject({
      moneda: 'GTQ',
      moneda_de_los_cargos: 'USD',
      monto_en_quetzales: '750.00',
    });
  });
});
