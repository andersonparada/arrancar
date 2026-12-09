import { describe, expect, it } from 'vitest';
import { origenDeLasHojas } from './origen-de-las-hojas.js';

describe('de qué capa sale cada hoja', () => {
  const resuelto = {
    desplazamiento: { xMm: 2, yMm: 0 },
    beneficiario: { xMm: 25, yMm: 30, anchoMm: 90 },
    talonConcepto: null,
  };

  it('gana la más específica, hoja por hoja', () => {
    const origen = origenDeLasHojas({
      resuelto,
      ajustesDeLaCuenta: { beneficiario: { anchoMm: 90, yMm: 29 }, talonConcepto: null },
      ajusteDeLaChequera: { beneficiario: { yMm: 30 }, desplazamiento: { xMm: 2 } },
      huerfanos: [],
    });

    expect(origen).toEqual({
      'desplazamiento.xMm': 'chequera',
      'desplazamiento.yMm': 'base',
      'beneficiario.xMm': 'base',
      'beneficiario.yMm': 'chequera',
      'beneficiario.anchoMm': 'cuenta',
      talonConcepto: 'cuenta',
    });
  });

  it('un ajuste huérfano no cuenta como de la chequera', () => {
    const origen = origenDeLasHojas({
      resuelto,
      ajustesDeLaCuenta: { talonConcepto: null },
      ajusteDeLaChequera: { talonConcepto: { xMm: 20 } },
      huerfanos: ['talonConcepto.xMm'],
    });

    expect(origen['talonConcepto']).toBe('cuenta');
    expect(origen['talonConcepto.xMm']).toBeUndefined();
  });
});
