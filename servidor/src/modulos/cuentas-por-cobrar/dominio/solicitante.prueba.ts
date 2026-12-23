import { describe, expect, it } from 'vitest';
import { textoDelSolicitante } from './solicitante.js';

describe('textoDelSolicitante', () => {
  it('junta el nombre con su usuario y, sin nombres ni apellidos, deja solo el usuario', () => {
    expect(textoDelSolicitante({ nombres: 'Juan', apellidos: 'Pérez', usuario: 'jperez' })).toBe('Juan Pérez (jperez)');
    expect(textoDelSolicitante({ nombres: '', apellidos: 'Pérez', usuario: 'jperez' })).toBe('Pérez (jperez)');
    expect(textoDelSolicitante({ nombres: ' ', apellidos: '', usuario: 'jperez' })).toBe('jperez');
  });
});
