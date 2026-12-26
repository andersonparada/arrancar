import { describe, expect, it } from 'vitest';
import { avisosDeSiembrasCerradas } from './avisos-de-siembras-cerradas.js';

describe('el aviso de la siembra cerrada', () => {
  it('termina en punto, con una siembra o con varias', () => {
    for (const nombres of [['T-1'], ['T-1', 'M-1']]) {
      expect(avisosDeSiembrasCerradas(nombres)[0]!.detalle).toMatch(/sus? costos?\.$/);
    }
  });
});
