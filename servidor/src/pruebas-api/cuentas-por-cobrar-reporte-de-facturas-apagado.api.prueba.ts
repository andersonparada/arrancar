/** FEL-C15: la empresa que factura por el portal, sin Factura electrónica, no nota nada. */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();

describe('sin Factura electrónica', () => {
  it('no hay reporte ni aviso, y las ventas y sus reportes siguen como antes', async () => {
    const e = await prepararConFactura(entorno, 'PortalSinReporte');
    const { propietario } = e.cuenta;
    const venta = await propietario.post(REGISTRAR_CON_FACTURA, conFactura(e));
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);

    const reporte = await propietario.get(`/api/${P}/reportes/facturas-electronicas`);
    const aviso = await propietario.get(`/api/${P}/factura-electronica/anulaciones-de-dias-anteriores`);
    const deSiempre = await propietario.get(`/api/${P}/reportes/descuentos-y-anulaciones`);
    const correos = await comoPropietario(
      "select 1 from core.correos_salientes where tipo = 'cuentas-por-cobrar.aviso_de_anulacion' and empresa_id = $1",
      [e.cuenta.empresaId],
    );

    expect(reporte.estado).toBe(404);
    expect(aviso.estado).toBe(404);
    expect(deSiempre.estado).toBe(200);
    expect(correos).toEqual([]);
  });
});
