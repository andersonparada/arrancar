import { describe, expect, it } from 'vitest';
import { exigirDiasSuspendidosPosibles } from './dias-suspendidos-del-saldo.js';
import { datosDeSaldoDePrueba } from './saldo-inicial.soporte.js';

const limites = { antiguedadDesde: '2020-01-01', fechaDeCorte: '2026-12-31' };
const exigir = (desdeDic: string | null, desdeJul: string | null, cambios = {}) =>
  exigirDiasSuspendidosPosibles(
    datosDeSaldoDePrueba({ diasSuspendidosDesdeDic: desdeDic, diasSuspendidosDesdeJul: desdeJul }),
    { ...limites, ...cambios },
  );

describe('días suspendidos del saldo inicial', () => {
  it('admite sin declarar, cero y todos los días del período hasta el corte', () => {
    expect(() => exigir(null, null)).not.toThrow();
    expect(() => exigir('0.00', '0.00')).not.toThrow();
    expect(() => exigir('31.00', '184.00')).not.toThrow();
  });

  it('rechaza días con decimales: las suspensiones se cuentan en días completos', () => {
    expect(() => exigir('12.50', null)).toThrow('Escriba días completos, sin decimales');
    expect(() => exigir(null, '30.50')).toThrow('Días suspendidos desde julio');
  });

  it('rechaza más días de los que hay desde el inicio del período', () => {
    expect(() => exigir('32.00', null)).toThrow('no puede pasar de 31');
    expect(() => exigir(null, '185.00')).toThrow('no puede pasar de 184');
  });

  it('con una relación que empezó dentro del período, cuenta desde su inicio', () => {
    expect(() => exigir(null, '32.00', { antiguedadDesde: '2026-12-01' })).toThrow('no puede pasar de 31');
    expect(() => exigir('12.00', '12.00', { antiguedadDesde: '2026-12-20' })).not.toThrow();
  });
});
