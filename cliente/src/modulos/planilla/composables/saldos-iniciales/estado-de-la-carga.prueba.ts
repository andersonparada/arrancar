import { describe, expect, it } from 'vitest';
import { estadoDeLaCarga, explicacionDeLaCarga, sePuedeCapturar } from './estado-de-la-carga';

describe('estado de la carga inicial', () => {
  it('sin poder ver la carga, no se sabe y se deja decidir al servidor', () => {
    const estado = estadoDeLaCarga(null);
    expect(estado).toBe('desconocida');
    expect(sePuedeCapturar(estado)).toBe(true);
    expect(explicacionDeLaCarga(estado)).toBeNull();
  });

  it('sin fecha de inicio no se captura y se explica por qué', () => {
    const estado = estadoDeLaCarga({ fechaDeInicio: null, cerrada: false });
    expect(estado).toBe('sin_fecha');
    expect(sePuedeCapturar(estado)).toBe(false);
    expect(explicacionDeLaCarga(estado)).toContain('fecha de inicio');
  });

  it('cerrada no se captura; abierta sí', () => {
    expect(estadoDeLaCarga({ fechaDeInicio: '2027-01-01', cerrada: true })).toBe('cerrada');
    expect(sePuedeCapturar('cerrada')).toBe(false);
    expect(sePuedeCapturar(estadoDeLaCarga({ fechaDeInicio: '2027-01-01', cerrada: false }))).toBe(true);
  });
});
