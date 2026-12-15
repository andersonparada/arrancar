/**
 * MM-C5: lo que el cliente de Cuentas por pagar necesita saber de la moneda en cada lectura de la ventana de pago, las
 * contraseñas y la lista de pagos: la moneda de cada cargo y de cada contraseña, las monedas de un proveedor sin sumar
 * una con otra, las notas por ligar con su moneda y la lista de pagos con la de los cargos y la de la cuenta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const RUTA = '/api/cuentas-por-pagar';
const entorno = usarEntornoApi();
let d: PagosEnDolares;

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmcliente');
});

afterAll(() => PagosEnDolares.limpiar());

const leer = async (ruta: string) => {
  const respuesta = await d.e.propietario().get(`${RUTA}${ruta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

describe('la ventana de pago', () => {
  it('cada cargo trae su moneda y el tipo del documento', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const datos = await leer(`/proveedores/${proveedor.proveedorId}/para-pagar`);

    const fila = datos.cargos.find(({ id }: { id: string }) => id === cargo);
    expect(fila).toMatchObject({ moneda: 'USD', total: '1120.00' });
    expect(Number(fila.tipoDeCambio)).toBe(7.5);
  });

  it('el tope de la diferencia viene en quetzales en general y en la moneda de cada cargo', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const datos = await leer(`/proveedores/${proveedor.proveedorId}/para-pagar`);

    const fila = datos.cargos.find(({ id }: { id: string }) => id === cargo);
    const enQuetzales = Number(datos.topeDiferencia);
    expect(Number(fila.topeDiferencia)).toBeCloseTo(enQuetzales / 7.5, 2);
    expect(Number(fila.topeDiferencia)).toBeLessThan(enQuetzales);
  });

  it('el proveedor con deuda en dólares y en quetzales suma solo los quetzales y lista las dos monedas', async () => {
    const { proveedor } = await d.proveedorConCargo('1000.00', 'USD');
    await d.cargo(proveedor, { total: '400.00', moneda: 'GTQ' });

    const lista = await leer(`/pagos/proveedores-por-pagar?limite=100`);

    const fila = lista.elementos.find(
      ({ proveedorId }: { proveedorId: string }) => proveedorId === proveedor.proveedorId,
    );
    expect(fila.monedas).toEqual(['GTQ', 'USD']);
    expect(fila.porPagar).toBe('400.00');
  });

  it('el proveedor solo con dólares no tiene quetzales por pagar', async () => {
    const { proveedor } = await d.proveedorConCargo('1000.00', 'USD');

    const lista = await leer(`/pagos/proveedores-por-pagar?limite=100`);

    const fila = lista.elementos.find(
      ({ proveedorId }: { proveedorId: string }) => proveedorId === proveedor.proveedorId,
    );
    expect(fila).toMatchObject({ monedas: ['USD'], porPagar: '0.00', disponible: '0.00' });
  });

  it('las cuentas de pago traen su moneda', async () => {
    const medios = await leer('/pagos/medios');

    const monedas = medios.cuentas.map(({ moneda }: { moneda: string }) => moneda);
    expect(monedas).toContain('USD');
    expect(monedas).toContain('GTQ');
  });
});

describe('las contraseñas y los pagos', () => {
  it('la contraseña, sus cargos y su fila en la lista llevan la moneda de sus documentos', async () => {
    const { contrasena } = await d.proveedorConCargo();

    const ficha = await leer(`/contrasenas/${contrasena}`);
    const lista = await leer('/contrasenas');

    expect(ficha).toMatchObject({ moneda: 'USD' });
    expect(ficha.cargos[0]).toMatchObject({ moneda: 'USD' });
    const fila = lista.elementos.find(({ id }: { id: string }) => id === contrasena);
    expect(fila).toMatchObject({ moneda: 'USD' });
  });

  it('la lista de pagos dice la moneda de los cargos, la de la cuenta y lo liquidado en quetzales', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const pago = await d.e.pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]));
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const lista = await leer(`/pagos?proveedorId=${proveedor.proveedorId}`);

    expect(lista.elementos[0]).toMatchObject({
      monto: '100.00',
      monedaDeLosCargos: 'USD',
      moneda: 'USD',
      montoEnQuetzales: '750.00',
    });
  });
});
