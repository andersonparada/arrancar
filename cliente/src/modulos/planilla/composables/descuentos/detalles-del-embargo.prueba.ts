import { describe, expect, it } from 'vitest';
import { textoDeLoPendiente } from './detalles-del-embargo';

const cambioDeClase = [{ id: 's1', tipo: 'corregir_clase' as const, monto: null, solicitadaEn: '' }];

describe('lo que espera a otra persona, por su nombre', () => {
  it('una orden común que pide cambiar de clase dice que era una pensión', () => {
    expect(textoDeLoPendiente(cambioDeClase, 'embargo_comun')).toBe('Corregir: era una pensión de alimentos');
  });

  it('una pensión que pide cambiar de clase dice que era un embargo común', () => {
    expect(textoDeLoPendiente(cambioDeClase, 'embargo_alimentos')).toBe('Corregir: era un embargo común');
  });
});
