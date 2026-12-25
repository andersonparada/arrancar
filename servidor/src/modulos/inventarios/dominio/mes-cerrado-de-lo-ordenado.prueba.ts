import { describe, expect, it } from 'vitest';
import { MesCerradoDeLoOrdenado, type CierreDelMes } from './errores-de-kardex.js';

const mensaje = (cierre: Partial<CierreDelMes>) =>
  new MesCerradoDeLoOrdenado('2026-01-01', {
    ...{ inventario: false, contabilidad: false, definitivo: false },
    ...cierre,
  }).message;

const NO_AJUSTE = 'para poder anular. Un ajuste de existencia no corrige el costo de la producción.';

describe('el mes cerrado de lo que ordenó otro módulo', () => {
  it.each([
    [{ contabilidad: true }, `en Contabilidad. Pida al contador que lo reabra ${NO_AJUSTE}`],
    [{ inventario: true }, `en el inventario. Pida que lo reabran ${NO_AJUSTE}`],
    [
      { inventario: true, contabilidad: true },
      `en el inventario y en Contabilidad. Pida que lo reabran en los dos ${NO_AJUSTE}`,
    ],
  ])('pide reabrirlo donde está cerrado: %o', (cierre, resto) => {
    expect(mensaje(cierre)).toBe(`Enero ya está cerrado ${resto}`);
  });

  it('en definitivo manda con el contador y tampoco ofrece un ajuste', () => {
    expect(mensaje({ inventario: true, contabilidad: true, definitivo: true })).toBe(
      'Enero está cerrado en definitivo y no se puede reabrir. Consulte a su contador antes de corregir la existencia.',
    );
  });
});
