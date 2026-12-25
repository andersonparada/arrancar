import { describe, expect, it } from 'vitest';
import { vacioDeCuadrillas } from './vacio-de-cuadrillas';

describe('vacioDeCuadrillas', () => {
  it('a quien ve todo, que todavía no hay', () => {
    expect(vacioDeCuadrillas(true, 'Créela.')).toEqual({
      titulo: 'Todavía no hay cuadrillas',
      descripcion: 'Créela.',
    });
  });

  it('a quien no ve todo, que puede faltarle la asignación', () => {
    const vacio = vacioDeCuadrillas(false, 'Créela.');

    expect(vacio.titulo).toBe('No ve ninguna cuadrilla');
    expect(vacio.descripcion).toContain('no tenga asignada su localidad');
  });
});
