import { describe, expect, it } from 'vitest';
import { tituloDeTurno } from './detalles-de-turno';

describe('título del turno', () => {
  it('lleva el año solo cuando la numeración se reinicia cada año', () => {
    expect(tituloDeTurno({ numero: 12, anioDeNumero: 2026 })).toBe('Turno 12/2026');
    expect(tituloDeTurno({ numero: 1, anioDeNumero: 0 })).toBe('Turno 1');
  });
});
