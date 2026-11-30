import { describe, expect, it } from 'vitest';
import {
  consultaDePartidas,
  faltanPorTraer,
  filtrosPuestos,
  filtrosVacios,
  LIMITE_DE_PARTIDAS,
  rangoInvertido,
} from './filtros-de-partidas';

describe('filtros de partidas', () => {
  it('sin filtros solo pide la página y el límite', () => {
    expect(consultaDePartidas(filtrosVacios(), 1)).toEqual({
      desde: undefined,
      hasta: undefined,
      tipo: undefined,
      estado: undefined,
      texto: undefined,
      pagina: 1,
      limite: LIMITE_DE_PARTIDAS,
    });
  });

  it('manda lo escrito, sin espacios sobrantes en el texto', () => {
    const consulta = consultaDePartidas({ ...filtrosVacios(), estado: 'borrador', texto: '  renta ' }, 3);
    expect(consulta).toMatchObject({ estado: 'borrador', texto: 'renta', pagina: 3 });
  });

  it('cuenta los filtros puestos y los ignora si solo hay espacios', () => {
    expect(filtrosPuestos(filtrosVacios())).toBe(0);
    expect(filtrosPuestos({ ...filtrosVacios(), tipo: 'ajuste', texto: '   ' })).toBe(1);
  });

  it('detecta un rango de fechas al revés', () => {
    expect(rangoInvertido({ ...filtrosVacios(), desde: '2026-05-01', hasta: '2026-04-01' })).toBe(true);
    expect(rangoInvertido({ ...filtrosVacios(), desde: '2026-05-01' })).toBe(false);
  });

  it('calcula cuántas faltan por traer sin bajar de cero', () => {
    expect(faltanPorTraer(50, 120)).toBe(70);
    expect(faltanPorTraer(120, 100)).toBe(0);
  });
});
