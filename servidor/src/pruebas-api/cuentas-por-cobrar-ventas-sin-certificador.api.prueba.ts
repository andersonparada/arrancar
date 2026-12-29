/** FEL-C3: quien no tiene Factura electrónica vende como siempre y no se le ofrece certificar. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararVentas, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();

describe('una empresa sin Factura electrónica no nota ningún cambio', () => {
  it('no se le ofrece vender con certificador y su venta queda como siempre', async () => {
    const e = await prepararVentas(entorno, 'sinfactura');

    const venta = await e.vendedor.post(VENTAS, ventaDe(e));

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.clase).toBe('control');
    expect(venta.cuerpo).not.toHaveProperty('pendienteDeCertificar');
    expect((await e.cuenta.propietario.post(`${VENTAS}/con-certificador`, ventaDe(e))).estado).toBe(404);
  });
});
