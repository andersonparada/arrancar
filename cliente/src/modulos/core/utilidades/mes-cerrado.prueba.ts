import { describe, expect, it } from 'vitest';
import { notaDeMesCerrado } from './mes-cerrado';

describe('la nota de lo registrado con su mes cerrado', () => {
  it('dice qué mes estaba cerrado y dónde quedó la partida', () => {
    expect(notaDeMesCerrado({ fechaEmision: '2026-12-20', partidaEn: '2027-01-01' })).toBe(
      'Registrada con diciembre ya cerrado. Su partida está en enero.',
    );
    expect(notaDeMesCerrado({ fechaEmision: '2026-12-20', partidaEn: null })).toBeNull();
  });
});
