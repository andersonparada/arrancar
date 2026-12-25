import { describe, expect, it } from 'vitest';
import { avisoSinBodegas } from './aviso-sin-bodegas';

describe('avisoSinBodegas', () => {
  it('distingue la falta de asignación de que no haya bodegas', () => {
    expect(avisoSinBodegas(false)).toContain('No tiene ninguna bodega asignada');
    expect(avisoSinBodegas(true)).toContain('Todavía no hay ninguna bodega activa');
  });
});
