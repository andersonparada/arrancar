/**
 * Reaplicar un efectivo que no tenía efecto fiscal (factura sin IVA acreditable) hacia facturas que sí lo tienen: el pago
 * quedaría sobre el umbral sin la excepción de bancarización.
 */
import { describe, expect, it } from 'vitest';
import { pagoEnEfectivo, repartirBien, unRetiro } from './soporte/cuentas-por-pagar-efectivo.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();

describe('reaplicar un efectivo sin efecto fiscal', () => {
  it('no lo pasa a facturas con crédito fiscal, aunque ninguna llegue al umbral ni crezca lo pagado', async () => {
    const e = await EscenarioDePagos.preparar(entorno, 'cxpefectivoexento', { regimenIsr: 'opcional_simplificado' });
    await e.fondear('50000.00');
    const proveedor = await e.mundo.unProveedor();
    const exenta = await e.cargoAutorizado(proveedor, '40000.00');
    await consultar(
      `update libro_de_compras.documentos set iva_no_acreditable = iva, motivo_sin_credito = 'no_vinculado'
        where id = (select documento_id from cuentas_por_pagar.documentos where id = $1)`,
      [exenta],
    );
    const conCredito = [await e.cargoAutorizado(proveedor, '20000.00'), await e.cargoAutorizado(proveedor, '20000.00')];
    await e.contrasena(proveedor, [exenta, ...conCredito]);
    const retiro = await unRetiro(e, '40000.00');
    const { pagos } = await repartirBien(e.propietario(), retiro.id, [
      pagoEnEfectivo(proveedor.proveedorId, [{ cargoId: exenta, monto: '40000.00' }]),
    ]);

    const respuesta = await e.propietario().post(`/api/cuentas-por-pagar/pagos/${pagos[0].id}/reaplicar`, {
      motivo: 'Eran otras facturas',
      aplicaciones: conCredito.map((cargoId) => ({ cargoId, monto: '20000.00' })),
    });

    expect(pagos[0].motivoSinBancarizar).toBeNull();
    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('reaplicacion_sobre_el_umbral');
  });
});
