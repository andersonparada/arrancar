import { describe, expect, it } from 'vitest';
import { opcionesDeFincasDeLotes } from './usar-lista-de-lotes';

describe('fincas del filtro de lotes', () => {
  it('salen de los lotes vistos, por nombre, sin pedir el catálogo', () => {
    const opciones = opcionesDeFincasDeLotes([
      { localidadId: 'b', localidadNombre: 'Zacapa' },
      { localidadId: 'a', localidadNombre: 'La Loma' },
      { localidadId: 'b', localidadNombre: 'Zacapa' },
    ]);
    expect(opciones).toEqual([
      { valor: null, texto: 'Todas las fincas' },
      { valor: 'a', texto: 'La Loma' },
      { valor: 'b', texto: 'Zacapa' },
    ]);
  });

  it('conserva las fincas ya conocidas aunque el filtro las oculte', () => {
    const opciones = opcionesDeFincasDeLotes([], new Map([['a', 'La Loma']]));
    expect(opciones).toHaveLength(2);
  });
});
