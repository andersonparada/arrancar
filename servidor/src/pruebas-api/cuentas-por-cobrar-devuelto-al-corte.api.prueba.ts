/** CXC-5d: tras rechazar un cheque con dinero ya devuelto, los reportes cuadran en cada corte y lo devuelto sale aparte. */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeDevuelto, haceDias } from './soporte/escenario-de-devuelto.js';

const entorno = usarEntornoApi();
let d: EscenarioDeDevuelto;

beforeAll(async () => {
  d = await EscenarioDeDevuelto.preparar(entorno, 'cxcdevueltoalcorte');
});
beforeEach(() => d.conClienteNuevo());

describe('lo devuelto de un cheque rechazado en los reportes', () => {
  it('los reportes dicen lo mismo en cada corte y lo devuelto sale aparte', async () => {
    const { cargo } = await d.rechazado();

    expect(await d.deudaAl(haceDias(11))).toBe('0.00');
    expect(await d.deudaAl(haceDias(10))).toBe('12000.00');
    const estado = await d.reporte(
      `estado-de-cuenta?clienteId=${d.e.clienteId}&desde=${haceDias(60)}&mostrarAnulados=true`,
    );
    expect(estado.lineas).toContainEqual(expect.objectContaining({ concepto: 'rechazo', esAnulacion: true }));
    const saldos = await d.reporte(`saldos-por-cliente?clienteId=${d.e.clienteId}`);
    expect(saldos.totales).toMatchObject({ porCobrar: '12000.00', devueltoDeCheques: '2000.00' });
    expect((await d.reporte(`antiguedad?clienteId=${d.e.clienteId}`)).totales.devueltoDeCheques).toBe('2000.00');

    const pago = await d.e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '2000.00',
      cuentaBancariaId: d.e.cuentaBancariaId,
      aplicaciones: [{ cargoId: cargo.id, monto: '2000.00' }],
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    const cobros = await d.reporte(`cobros-realizados?clienteId=${d.e.clienteId}`);
    expect(cobros.totales.devueltoDeCheques).toBe('2000.00');
  });

  it('con Q500.00 libres no los cobra, y una sola vez el total con un recibo', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);
    await d.devuelto(cobro.id, '1500.00');

    expect((await d.rechazar(cobro.id)).estado).toBe(200);

    const [cargo] = await d.cargos();
    expect(await d.deudaAl(haceDias(0))).toBe('11500.00');
    const pago = await d.e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '11500.00',
      cuentaBancariaId: d.e.cuentaBancariaId,
      aplicaciones: [
        { cargoId: factura.id, monto: '10000.00' },
        { cargoId: cargo!.id, monto: '1500.00' },
      ],
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(await d.deudaAl(haceDias(0))).toBe('0.00');
  });

  it('una devolución posterior al rechazo del banco nace a su fecha', async () => {
    const factura = await d.factura();
    const cobro = await d.cheque('12000.00', [[factura.id, '10000.00']]);
    await d.devuelto(cobro.id, '2000.00', haceDias(5));

    expect((await d.rechazar(cobro.id, { fecha: haceDias(9) })).estado).toBe(200);

    expect(await d.deudaAl(haceDias(9))).toBe('10000.00');
    expect(await d.deudaAl(haceDias(6))).toBe('10000.00');
    expect(await d.deudaAl(haceDias(5))).toBe('12000.00');
  });
});
