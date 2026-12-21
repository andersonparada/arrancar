import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { avisosDeLaTemporada, personasParaTerminar, personasQueNoCalzan } from './lista-y-resultado-de-temporada';

beforeEach(() => setActivePinia(createPinia()));

describe('resultado y lista', () => {
  it('agrupa los avisos por código con los nombres ordenados', () => {
    const nombres: Record<string, string> = { a: 'Zoila', b: 'Ana' };
    const grupos = avisosDeLaTemporada(
      {
        terminadas: ['a', 'b'],
        yaTerminadas: [],
        avisos: [
          { trabajadorId: 'a', codigo: 'terminacion_con_posible_inamovilidad' },
          { trabajadorId: 'b', codigo: 'terminacion_con_posible_inamovilidad' },
        ],
      },
      (id) => nombres[id] ?? id,
    );
    expect(grupos).toEqual([{ codigo: 'terminacion_con_posible_inamovilidad', nombres: ['Ana', 'Zoila'] }]);
  });

  it('personasQueNoCalzan lee los identificadores de los detalles del error y tolera otras formas', () => {
    expect(personasQueNoCalzan({ trabajadores: ['a', 'b', 3] })).toEqual(['a', 'b']);
    expect(personasQueNoCalzan(null)).toEqual([]);
    expect(personasQueNoCalzan([{ campo: 'x' }])).toEqual([]);
  });

  it('personasParaTerminar deja solo activas, del grupo y que coinciden, por nombre', () => {
    const persona = (nombre: string, extra: Partial<Trabajador>) =>
      ({ id: nombre, nombre, codigo: 'C', activo: true, grupoDePagoId: 'g1', ...extra }) as Trabajador;
    const lista = [
      persona('Óscar', {}),
      persona('Ana', {}),
      persona('Baja', { activo: false }),
      persona('Otro grupo', { grupoDePagoId: 'g2' }),
    ];
    expect(personasParaTerminar(lista, { grupoDePagoId: 'g1', texto: '' }).map((t) => t.nombre)).toEqual([
      'Ana',
      'Óscar',
    ]);
    expect(personasParaTerminar(lista, { grupoDePagoId: null, texto: 'oscar' }).map((t) => t.nombre)).toEqual([
      'Óscar',
    ]);
  });
});
