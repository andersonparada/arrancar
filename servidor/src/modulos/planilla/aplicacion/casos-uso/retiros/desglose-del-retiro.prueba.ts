import { describe, expect, it } from 'vitest';
import { conceptosDelDesglose } from './desglose-del-retiro.js';

describe('el desglose en Bancos de un retiro con anticipos', () => {
  it('separa los anticipos del pago de planilla y el total sigue siendo el del retiro', () => {
    const conceptos = conceptosDelDesglose({ montoCentavos: 100_000, faltanteCentavos: 5_000 }, 60_000, 25_000);

    expect(conceptos).toEqual([
      { claveDeSistema: 'pago_de_planilla', montoCentavos: 35_000 },
      { claveDeSistema: 'anticipo_de_salario', montoCentavos: 25_000 },
      { claveDeSistema: 'faltante_de_efectivo_de_planilla', montoCentavos: 5_000 },
      { claveDeSistema: 'efectivo_para_planilla', montoCentavos: 35_000 },
    ]);
  });
});
