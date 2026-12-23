import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { sinModulo } from './soporte/sin-modulo.js';
import { PRODUCTOS, articuloALaVenta, existenciaDe, prepararDescarga, vender } from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();

describe('con Inventarios desactivado', () => {
  it('sin Inventarios, el producto que ya tiene ventas se pasa a «sin control» y se sigue vendiendo', async () => {
    const propia = await prepararDescarga(entorno, 'SinInventarios');
    const { articuloId, productoId } = await articuloALaVenta(propia, 5);
    expect((await vender(propia, [productoId])).estado).toBe(201);

    await sinModulo({ entorno, cuentaId: propia.cuenta.cuentaId, modulo: 'inventarios' }, async () => {
      expect((await vender(propia, [productoId])).cuerpo.error.codigo).toBe('requiere_inventarios');
      const cambiados = await propia.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
        productoIds: [productoId],
      });
      expect(cambiados.estado).toBe(200);
      expect(cambiados.cuerpo).toMatchObject([{ tipo: 'bien_sin_existencia' }]);
      expect((await vender(propia, [productoId])).estado).toBe(201);
    });

    expect(await existenciaDe(articuloId)).toBe(3);
  });
});
