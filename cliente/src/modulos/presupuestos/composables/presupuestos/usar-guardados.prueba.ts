import { describe, expect, it } from 'vitest';
import { usarGuardados } from './usar-guardados';

describe('guardados en fila', () => {
  it('cuenta lo que falta, incluido lo que espera turno y lo que falla', async () => {
    const { encolar, pendientes } = usarGuardados();
    void encolar(async () => true);
    const ultimo = encolar(async () => {
      throw new Error('sin conexión');
    });

    expect(pendientes.value).toBe(2);
    await ultimo;
    expect(pendientes.value).toBe(0);
  });
});
