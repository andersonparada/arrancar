import { describe, expect, it } from 'vitest';
import {
  estaPorRecibir,
  filtrosDeLaConsulta,
  hayFiltrosDeTraslados,
  marcaDelTraslado,
  SIN_FILTROS_DE_TRASLADOS,
} from './filtros-de-traslados';

const con = (cambios: Partial<typeof SIN_FILTROS_DE_TRASLADOS>) => ({ ...SIN_FILTROS_DE_TRASLADOS, ...cambios });

describe('filtros de la lista de traslados', () => {
  it('abre en lo que falta recibir: salidas vigentes en tránsito', () => {
    expect(filtrosDeLaConsulta(SIN_FILTROS_DE_TRASLADOS)).toEqual({
      clase: 'salida_de_traslado',
      estado: 'vigente',
      estadoDeTraslado: 'en_transito',
    });
  });

  it('cada situación pide al servidor lo suyo', () => {
    expect(filtrosDeLaConsulta(con({ situacion: 'recibido' }))).toMatchObject({
      estado: 'vigente',
      estadoDeTraslado: 'recibido',
    });
    expect(filtrosDeLaConsulta(con({ situacion: 'anulado' }))).toEqual({
      clase: 'salida_de_traslado',
      estado: 'anulado',
    });
    expect(filtrosDeLaConsulta(con({ situacion: 'todos' }))).toEqual({ clase: 'salida_de_traslado' });
  });

  it('manda las bodegas y las fechas solo si se eligieron', () => {
    const consulta = filtrosDeLaConsulta(con({ origenId: 'o', destinoId: 'd', desde: '2026-11-01', hasta: '' }));
    expect(consulta).toMatchObject({ bodegaId: 'o', bodegaDeDestinoId: 'd', desde: '2026-11-01' });
    expect(consulta).not.toHaveProperty('hasta');
  });

  it('distingue lo que se ve al abrir de lo filtrado', () => {
    expect(hayFiltrosDeTraslados(SIN_FILTROS_DE_TRASLADOS)).toBe(false);
    expect(hayFiltrosDeTraslados(con({ situacion: 'todos' }))).toBe(true);
    expect(hayFiltrosDeTraslados(con({ destinoId: 'd' }))).toBe(true);
  });
});

describe('marca y acciones de un traslado', () => {
  it('la marca dice en qué quedó', () => {
    expect(marcaDelTraslado({ estado: 'vigente', estadoDeTraslado: 'en_transito' })).toBe('En tránsito');
    expect(marcaDelTraslado({ estado: 'vigente', estadoDeTraslado: 'recibido' })).toBe('Recibido');
    expect(marcaDelTraslado({ estado: 'anulado', estadoDeTraslado: 'en_transito' })).toBe('Anulado');
  });

  it('solo se recibe lo vigente que sigue en tránsito', () => {
    expect(estaPorRecibir({ estado: 'vigente', estadoDeTraslado: 'en_transito' })).toBe(true);
    expect(estaPorRecibir({ estado: 'vigente', estadoDeTraslado: 'recibido' })).toBe(false);
    expect(estaPorRecibir({ estado: 'anulado', estadoDeTraslado: 'en_transito' })).toBe(false);
  });
});
