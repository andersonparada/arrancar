import { describe, expect, it } from 'vitest';
import { DestinoDeLoNoLiquidadoSinRegla } from './errores-de-hechos.js';

describe('el motivo de lo no liquidado sin regla', () => {
  it('nombra el destino como se lee, no con su clave interna', () => {
    const { message } = new DestinoDeLoNoLiquidadoSinRegla('renta_del_trabajo');

    expect(message).toContain('«renta del trabajo»');
    expect(message).not.toContain('_');
  });
});
