import { describe, expect, it } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import { inicioDesdeLaDireccion, opcionesDeCiclo, pedidoDelReporte, periodoDelCiclo } from './filtro-de-ciclo';

const ciclo = (cambios: Partial<Ciclo>) =>
  ({ id: '1', codigo: 'M-1', nombre: 'Maíz', estado: 'en_curso', ...cambios }) as Ciclo;

const HOY = new Date(2026, 11, 24);

describe('el filtro por ciclo de la rentabilidad', () => {
  it('ofrece por nombre los ciclos sembrados, con «Todos los ciclos» de primero', () => {
    const opciones = opcionesDeCiclo([
      ciclo({ id: 't', codigo: 'T-1', nombre: 'Tabaco' }),
      ciclo({ id: 'm', estado: 'cerrado' }),
      ciclo({ id: 'p', estado: 'planificado' }),
      ciclo({ id: 'a', estado: 'anulado' }),
    ]);

    expect(opciones.map((o) => o.valor)).toEqual([null, 'm', 't']);
    expect(opciones[2]!.texto).toBe('Tabaco (T-1)');
  });

  it('desde la ficha abre desde la siembra hasta hoy, sin pasar de un año', () => {
    const fechas = { fechaDeSiembra: '2026-05-10', fechaDeSiembraPlaneada: '2026-05-01' };

    expect(periodoDelCiclo(fechas, HOY)).toEqual({ desde: '2026-05-10', hasta: '2026-12-24' });
    expect(periodoDelCiclo({ ...fechas, fechaDeSiembra: '2024-01-01' }, HOY).desde).toBe('2025-12-24');
    expect(periodoDelCiclo({ fechaDeSiembra: null, fechaDeSiembraPlaneada: '2027-02-01' }, HOY).desde).toBe(
      '2026-12-24',
    );
  });

  it('lee la dirección y solo manda el ciclo si hay uno', () => {
    expect(inicioDesdeLaDireccion({ ciclo: 'abc', desde: '2026-05-10' })).toEqual({
      cicloId: 'abc',
      desde: '2026-05-10',
    });
    expect(inicioDesdeLaDireccion({})).toEqual({ cicloId: null, desde: undefined });
    expect(pedidoDelReporte({ desde: 'a', hasta: 'b' }, null)).toEqual({ desde: 'a', hasta: 'b' });
    expect(pedidoDelReporte({ desde: 'a', hasta: 'b' }, 'x')).toEqual({ desde: 'a', hasta: 'b', cicloId: 'x' });
  });
});
