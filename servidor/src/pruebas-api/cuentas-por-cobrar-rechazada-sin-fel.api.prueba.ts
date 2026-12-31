import { describe, expect, it } from 'vitest';
import { exigirQueNadaCambie } from './factura-rechazada-sin-certificador.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';

const entorno = usarEntornoApi();

describe('la empresa sin Factura electrónica', () => {
  it('no ve líneas de otro mes ni puede registrar una sustituta', async () => {
    const e = await prepararConFactura(entorno, 'SinFelNada', []);

    const venta = await e.cuenta.propietario.post(REGISTRAR_CON_FACTURA, conFactura(e));

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await exigirQueNadaCambie(e, venta.cuerpo);
  });
});
