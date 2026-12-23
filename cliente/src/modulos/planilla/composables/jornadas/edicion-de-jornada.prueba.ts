import { describe, expect, it } from 'vitest';
import type { CuadrillaParaAnotar } from '../../servicios/jornadas.api';
import { conPersonas, datosDeJornada, jornadaNueva, opcionesDeCuadrillaParaAnotar } from './edicion-de-jornada';

describe('anotar una jornada', () => {
  it('los jornales siguen a las personas hasta que se cambian', () => {
    const tres = conPersonas(jornadaNueva('2026-12-15'), 3, 200);
    expect(tres.jornales).toBe('3');
    expect(datosDeJornada(tres).jornales).toBeNull();
    const conMedios = conPersonas({ ...tres, jornales: '2.5', jornalesTocados: true }, 4, 200);
    expect(datosDeJornada(conMedios)).toMatchObject({ personas: 4, jornales: '2.5' });
  });

  it('las personas no bajan de una ni pasan del tope', () => {
    expect(conPersonas(jornadaNueva('2026-12-15'), 0, 200).personas).toBe(1);
    expect(conPersonas(jornadaNueva('2026-12-15'), 500, 200).personas).toBe(200);
  });

  it('pone arriba las cuadrillas usadas hace poco, cada grupo por nombre', () => {
    const cuadrilla = (nombre: string, ultimaJornada: string | null) =>
      ({ id: nombre, nombre, ultimaJornada }) as CuadrillaParaAnotar;
    const opciones = opcionesDeCuadrillaParaAnotar(
      [cuadrilla('Alfa', null), cuadrilla('Zeta', '2026-12-10'), cuadrilla('Beta', '2026-10-01')],
      '2026-12-15',
    );
    expect(opciones.map((o) => o.texto)).toEqual(['Zeta', 'Alfa', 'Beta']);
  });
});
