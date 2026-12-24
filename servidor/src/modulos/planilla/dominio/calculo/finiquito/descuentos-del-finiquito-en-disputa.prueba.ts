import { describe, expect, it } from 'vitest';
import { aplicarDescuentosDelFiniquito } from './descuentos-de-finiquito.js';
import { comun, datosDe, delSistema } from './descuentos-de-finiquito.soporte.js';

describe('lo que está en disputa en el finiquito (PL-EMB, §43.5)', () => {
  it('dos órdenes del mismo día: la primera queda con lo que no le toca seguro', () => {
    const ordenes = [comun('a'), comun('b')];
    const { lineas } = aplicarDescuentosDelFiniquito([delSistema('vacaciones_compensadas', 400_000)], datosDe(ordenes));
    const disputa = lineas
      .filter((linea) => linea.medicionDeEmbargo)
      .map((linea) => [linea.descuentoProgramadoId, linea.monto, linea.medicionDeEmbargo!.enDisputa]);

    expect(disputa).toEqual([
      ['a', 140_000, 140_000],
      ['b', 0, 0],
    ]);
  });
});
