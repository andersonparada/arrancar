import { describe, expect, it } from 'vitest';
import { ayudaDeSoporte } from './ayuda-de-soporte';

describe('ayuda de soporte', () => {
  it('no dice nada si no aplica y confirma si es suficiente', () => {
    expect(ayudaDeSoporte({ tipo: 'consumo_interno', causa: null, soporte: 'no_aplica' })).toBeUndefined();
    expect(ayudaDeSoporte({ tipo: 'robo', causa: null, soporte: 'suficiente' })).toContain('ya tiene');
  });
  it('dice qué papel agregar según el tipo', () => {
    expect(ayudaDeSoporte({ tipo: 'robo', causa: null, soporte: 'sin_soporte' })).toContain('denuncia');
    expect(ayudaDeSoporte({ tipo: 'muerte', causa: 'enfermedad', soporte: 'debil' })).toContain('débil');
  });
});
