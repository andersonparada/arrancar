import { describe, expect, it } from 'vitest';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { aCuantas, nombreConHoras, separarRecargos, textoDelResultado, tituloDeGrupo } from './recargo-en-grupo';

const pendiente = (nombre: string, cambios: Partial<PorAtender> = {}): PorAtender => ({
  tipo: 'por_revisar',
  diaId: 'viernes',
  cuadrilla: 'Cuadrilla Santa Rosa',
  fecha: '2026-12-25',
  asistenciaId: nombre,
  trabajadorId: nombre,
  nombre,
  revisionId: `r-${nombre}`,
  causa: 'descanso_o_asueto',
  horas: null,
  ...cambios,
});

describe('los pendientes de recargo', () => {
  it('se juntan por día de cuadrilla y dejan fuera lo que pide criterio', () => {
    const lista = [
      pendiente('ana'),
      pendiente('beto'),
      pendiente('cira', { causa: 'horas_en_labor_peligrosa' }),
      pendiente('dora', { diaId: 'sabado', fecha: '2026-12-26' }),
    ];

    const { grupos, sueltos } = separarRecargos(lista);

    expect(grupos.map((g) => g.pendientes.map((p) => p.nombre))).toEqual([['ana', 'beto']]);
    expect(sueltos.map((p) => p.nombre)).toEqual(['cira', 'dora']);
    expect(tituloDeGrupo(grupos[0]!)).toBe(
      'Viernes 25 · Cuadrilla Santa Rosa · 2 personas trabajaron en descanso o asueto',
    );
  });

  it('la tarde del 24 y del 31 de diciembre no se junta: no se paga entera con recargo', () => {
    const lista = ['2026-12-24', '2026-12-31'].flatMap((fecha) => [
      pendiente(`ana-${fecha}`, { fecha, diaId: fecha }),
      pendiente(`beto-${fecha}`, { fecha, diaId: fecha }),
    ]);

    expect(separarRecargos(lista)).toEqual({ grupos: [], sueltos: lista });
  });

  it('dice cuántas quedaron listas y cuántas faltan', () => {
    const base = { avisos: [], recalcular: false };

    expect(textoDelResultado({ ...base, listas: 14, rechazados: [] })).toBe('Listas 14.');
    expect(textoDelResultado({ ...base, listas: 13, rechazados: [{ nombre: 'Berta', mensaje: 'x' }] })).toBe(
      'Listas 13. Falta 1:',
    );
  });
});

describe('cómo se dice a quiénes y cuánto', () => {
  it('en singular y en plural, con las horas de cada quien', () => {
    expect([aCuantas(1), aCuantas(14)]).toEqual(['a 1 persona', 'a las 14 personas']);
    expect(nombreConHoras({ nombre: 'Berta', horas: '8.00' } as never)).toBe('Berta · 8 h');
    expect(nombreConHoras({ nombre: 'Berta', horas: null } as never)).toBe('Berta');
  });
});
