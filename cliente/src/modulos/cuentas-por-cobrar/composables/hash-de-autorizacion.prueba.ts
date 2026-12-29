import { describe, expect, it } from 'vitest';
import { hashDeLaOperacion, sha256 } from './hash-de-autorizacion';

const operacion = { accion: 'anular_venta' as const, cajaId: 'caja', referencia: 'venta', monto: '12.50' };

describe('hash de la autorización', () => {
  it('liga la operación y, con merma o salida especial, también la causa', async () => {
    expect(await hashDeLaOperacion(operacion)).toBe(await sha256('anular_venta|caja|venta|1250'));
    const reclasificacion = { causa: 'merma', causaConcreta: 'robo_o_hurto' };
    expect(await hashDeLaOperacion({ ...operacion, reclasificacion })).toBe(
      await sha256('anular_venta|caja|venta|1250|merma|robo_o_hurto'),
    );
  });

  it('al anular una venta con factura, la causa va al final, como la calcula el servidor', async () => {
    expect(await hashDeLaOperacion({ ...operacion, causa: 'error_de_captura' })).toBe(
      await sha256('anular_venta|caja|venta|1250|error_de_captura'),
    );
  });

  it('las causas por ingrediente van en orden fijo', async () => {
    const causasPorArticulo = [
      { articuloId: 'b', causa: 'caso_fortuito' },
      { articuloId: 'a', causa: 'robo_o_hurto' },
    ];
    const reclasificacion = { causa: 'merma', causaConcreta: 'sin_causa_exceptuada', causasPorArticulo };
    expect(await hashDeLaOperacion({ ...operacion, reclasificacion })).toBe(
      await sha256('anular_venta|caja|venta|1250|merma|sin_causa_exceptuada|a:robo_o_hurto|b:caso_fortuito'),
    );
  });
});
