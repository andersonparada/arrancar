/**
 * MM-C3: lo demás de los pagos con moneda: la diferencia de centavos de un cargo en dólares, la nota de débito en dólares
 * ligada a un pago y la cuenta de apertura con un saldo inicial en dólares.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/cuentas-por-pagar';
const entorno = usarEntornoApi();
let d: PagosEnDolares;

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmformas');
});

afterAll(() => PagosEnDolares.limpiar());

const pagar = (cuerpo: Record<string, unknown>) => d.e.pagar(cuerpo);
const ficha = async (id: string) => (await d.e.propietario().get(`${RUTA}/documentos/${id}`)).cuerpo;

const filaDelPago = async (id: string) => {
  const [fila] = await consultar<Record<string, string>>(
    'select moneda, monto::text, monto_en_quetzales::text from cuentas_por_pagar.pagos where id = $1',
    [id],
  );
  return fila!;
};

describe('la diferencia de centavos de un cargo en dólares', () => {
  it('el ajuste guarda la moneda del cargo, el tipo del pago y su equivalente', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(
      d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1101.99' }], {
        diferencias: [{ cargoId: cargo, monto: '0.01' }],
      }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [ajuste] = await consultar<Record<string, string>>(
      'select moneda, monto::text, tipo_de_cambio::text, monto_en_quetzales::text from cuentas_por_pagar.ajustes_de_saldo where pago_id = $1',
      [respuesta.cuerpo.id],
    );
    expect(ajuste).toMatchObject({ moneda: 'USD', monto: '0.01', monto_en_quetzales: '0.08' });
    expect((await ficha(cargo)).saldo).toBe('0.00');
  });

  it('el tope de la diferencia, que es en quetzales, se compara con el equivalente en quetzales de lo escrito en dólares', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();

    const respuesta = await pagar(
      d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '1000.00' }], {
        diferencias: [{ cargoId: cargo, monto: '50.00' }],
      }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('diferencia_de_pago_sobre_el_tope');
    expect(respuesta.cuerpo.error.mensaje).toContain('USD 50.00 = Q375.00 al tipo 7.5; el máximo es Q1.00');
    expect(respuesta.cuerpo.error.mensaje).toContain('USD');
  });
});

describe('una nota de débito en dólares ligada a un pago', () => {
  it('paga cargos en dólares al tipo con que Bancos registró la nota', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const propietario = d.e.propietario();
    const creada = await propietario.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: d.cuentaEnDolares.id, tipo: 'debito', fecha: HOY, monto: '500.00' },
      ...{ referencia: 'Débito del banco', beneficiario: 'Aseguradora Prueba', observaciones: null },
      marcarParaCuentasPorPagar: true,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);

    const ligada = await propietario.post(`${RUTA}/pagos/ligar`, {
      ...{ forma: 'nota_ligada', movimientoId: creada.cuerpo.id, proveedorId: proveedor.proveedorId },
      aplicaciones: [{ cargoId: cargo, monto: '200.00' }],
    });

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(ligada.cuerpo).toMatchObject({ moneda: 'USD', monedaDeLosCargos: 'USD', tipoDeCambio: '7.5' });
    expect(ligada.cuerpo).toMatchObject({ monto: '200.00', montoEnQuetzales: '1500.00' });
  });

  it('no paga cargos de otra moneda', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo('1120.00', 'GTQ');
    const propietario = d.e.propietario();
    const creada = await propietario.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: d.cuentaEnDolares.id, tipo: 'debito', fecha: HOY, monto: '500.00' },
      ...{ referencia: 'Débito del banco', beneficiario: 'Aseguradora Prueba', observaciones: null },
      marcarParaCuentasPorPagar: true,
    });

    const ligada = await propietario.post(`${RUTA}/pagos/ligar`, {
      ...{ forma: 'nota_ligada', movimientoId: creada.cuerpo.id, proveedorId: proveedor.proveedorId },
      aplicaciones: [{ cargoId: cargo, monto: '200.00' }],
    });

    expect(ligada.estado).toBe(422);
    expect(ligada.cuerpo.error.codigo).toBe('moneda_de_la_nota_distinta');
  });
});

describe('la cuenta de apertura con un saldo inicial en dólares', () => {
  it('se liquida al tipo del documento, el del corte, sin diferencial', async () => {
    const propietario = d.e.propietario();
    const fijada = await propietario.put(`/api/empresas/${d.e.mundo.escenario.cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: haceDias(30),
    });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
    const proveedor = await d.e.mundo.unProveedor();
    const creado = await propietario.post(`${RUTA}/saldos-iniciales`, {
      ...{ proveedorId: proveedor.proveedorId, tipo: 'factura', serie: 'A', numero: 'USD-1', moneda: 'USD' },
      ...{ fechaEmision: haceDias(90), vencimiento: haceDias(50), total: '1120.00', retenciones: '120.00' },
      ...{ retencionesPorPracticar: '0.00', saldoPendiente: '700.00', referencia: 'CXP-0045', tieneActivoFijo: false },
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    await d.e.autorizar(creado.cuerpo.id, { yaCompletado: true });
    await d.e.contrasena(proveedor, [creado.cuerpo.id]);

    const cheque = await pagar(
      d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: creado.cuerpo.id, monto: '100.00' }]),
    );
    expect(cheque.estado, JSON.stringify(cheque.cuerpo)).toBe(201);

    const respuesta = await propietario.post(`${RUTA}/pagos/apertura`, {
      ...{ forma: 'cuenta_de_apertura', proveedorId: proveedor.proveedorId, motivo: 'Ya estaba pagado' },
      aplicaciones: [{ cargoId: creado.cuerpo.id, monto: '400.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ monto: '400.00', moneda: 'USD', monedaDeLosCargos: 'USD' });
    expect(respuesta.cuerpo).toMatchObject({
      tipoDeCambio: '7.5',
      tipoDeReferencia: null,
      montoEnQuetzales: '3000.00',
    });
    expect(await filaDelPago(respuesta.cuerpo.id)).toMatchObject({ moneda: 'USD', monto_en_quetzales: '3000.00' });
  });
});
