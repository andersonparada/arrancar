import { describe, expect, it } from 'vitest';
import { clasesOfrecidas } from './clases-ofrecidas';

describe('clases de movimiento por las que se puede filtrar', () => {
  it('sin otros módulos quedan solo las de la bodega', () => {
    expect(Object.keys(clasesOfrecidas(() => false))).toEqual([
      'saldo_inicial',
      'entrada_manual',
      'salida_por_consumo',
      'salida_de_traslado',
      'entrada_de_traslado',
      'salida_especial',
      'ajuste',
    ]);
  });

  it('cada módulo activo suma las suyas', () => {
    const conCompras = clasesOfrecidas((clave) => clave === 'libro-de-compras');
    expect(conCompras).toHaveProperty('recepcion_de_compra');
    expect(conCompras).not.toHaveProperty('salida_por_venta');
  });

  it('las de producción se ofrecen con cualquiera de los módulos que producen', () => {
    for (const modulo of ['cultivos', 'produccion']) {
      const ofrecidas = clasesOfrecidas((clave) => clave === modulo);
      expect(ofrecidas).toHaveProperty('salida_a_produccion');
      expect(ofrecidas).toHaveProperty('entrada_de_produccion');
    }
  });
});
