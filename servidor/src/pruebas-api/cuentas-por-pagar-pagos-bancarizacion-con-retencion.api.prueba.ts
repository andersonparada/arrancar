/**
 * El umbral de bancarización se mide antes de retenciones: lo entregado más lo retenido. Dos facturas de Q15,400.00 con
 * ISR retenido de Q687.50 cada una salen en Q29,425.00 y son Q30,800.00.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { pagoEnEfectivo, repartirBien, repartirMal, unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpbancretencion');
  await e.fondear('200000.00');
});

/** Un proveedor con dos facturas de Q15,400.00 de las que se retienen Q687.50. */
async function dosFacturasConRetencion() {
  const proveedor = await e.mundo.unProveedor();
  const cargos = [await e.cargoAutorizado(proveedor, '15400.00'), await e.cargoAutorizado(proveedor, '15400.00')];
  await consultar(
    `update cuentas_por_pagar.documentos set retenciones = 687.50, retenciones_en_quetzales = 687.50
      where id = any($1::uuid[])`,
    [cargos],
  );
  await e.contrasena(proveedor, cargos);
  return { proveedor, uno: cargos[0]!, dos: cargos[1]! };
}

const neto = (proveedorId: string, cargoId: string, cambios = {}) =>
  pagoEnEfectivo(proveedorId, [{ cargoId, monto: '14712.50' }], cambios);

describe('umbral antes de retenciones', () => {
  it('rechaza el segundo pago en efectivo, que con lo retenido lleva el mes a Q30,800.00', async () => {
    const { proveedor, uno, dos } = await dosFacturasConRetencion();
    const retiro = await unRetiro(e, '29425.00');
    await repartirBien(e.propietario(), retiro.id, [neto(proveedor.proveedorId, uno)]);

    const paraPagar = await e
      .propietario()
      .get(`/api/cuentas-por-pagar/proveedores/${proveedor.proveedorId}/para-pagar`);
    const error = await repartirMal(e.propietario(), retiro.id, {
      pagos: [neto(proveedor.proveedorId, dos)],
      estado: 400,
      codigo: 'motivo_sin_bancarizar_obligatorio',
    });
    const pagado = await repartirBien(e.propietario(), retiro.id, [
      neto(proveedor.proveedorId, dos, { motivoSinBancarizar: 'No tiene cuenta' }),
    ]);

    expect(paraPagar.cuerpo.sumaDelMesAlProveedor).toBe('15400.00');
    expect(error.detalles.campo).toBe('pagos.0.motivoSinBancarizar');
    expect(pagado.pagos[0].avisos.join(' ')).toContain('llega a Q30,800.00');
    const reporte = await e
      .propietario()
      .get(`/api/cuentas-por-pagar/reportes/bancarizacion?proveedorId=${proveedor.proveedorId}`);
    expect(reporte.cuerpo.meses).toEqual([expect.objectContaining({ sumaDelMes: '30800.00', efectivo: '29425.00' })]);
  });

  it('el cheque del segundo documento avisa que el mes llega a Q30,800.00 con el efectivo previo', async () => {
    const { proveedor, uno, dos } = await dosFacturasConRetencion();
    const retiro = await unRetiro(e, '14712.50');
    await repartirBien(e.propietario(), retiro.id, [neto(proveedor.proveedorId, uno)]);

    const cheque = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: dos, monto: '14712.50' }]));

    expect(cheque.estado, JSON.stringify(cheque.cuerpo)).toBe(201);
    expect(cheque.cuerpo.avisos.join(' ')).toContain('llega a Q30,800.00: los pagos en efectivo de ese mes');
  });
});

describe('reaplicar un efectivo que estuvo bien', () => {
  const reaplicar = (pagoId: string, cargoId: string) =>
    e.propietario().post(`/api/cuentas-por-pagar/pagos/${pagoId}/reaplicar`, {
      ...{ motivo: 'Era otra factura', aplicaciones: [{ cargoId, monto: '10000.00' }] },
    });

  it('no se bloquea por el cheque posterior, salvo hacia una factura del umbral o más', async () => {
    const proveedor = await e.mundo.unProveedor();
    const cargos: string[] = [];
    for (const total of ['11000.00', '11000.00', '26000.00', '35000.00']) {
      cargos.push(await e.cargoAutorizado(proveedor, total));
    }
    const [primera, segunda, delCheque, grande] = cargos as [string, string, string, string];
    await e.contrasena(proveedor, cargos);
    const retiro = await unRetiro(e, '10000.00');
    const efectivo = await repartirBien(e.propietario(), retiro.id, [
      pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: primera, monto: '10000.00' }]),
    ]);
    const cheque = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: delCheque, monto: '25000.00' }]));
    expect(cheque.estado, JSON.stringify(cheque.cuerpo)).toBe(201);

    const rechazado = await reaplicar(efectivo.pagos[0].id, grande);
    const cambiado = await reaplicar(efectivo.pagos[0].id, segunda);

    expect(rechazado.cuerpo.error.codigo, JSON.stringify(rechazado.cuerpo)).toBe('reaplicacion_sobre_el_umbral');
    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);
    expect(cambiado.cuerpo.avisos.join(' ')).toContain('Bancarización (Decreto 20-2006');
  });
});
