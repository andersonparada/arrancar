import { describe, expect, it } from 'vitest';
import type { Jornada } from '../../servicios/jornadas.api';
import { SIN_FILTROS_DE_JORNADAS, cuadrillasDeLaLista, filtrarJornadas, unirJornadas } from './lista-de-jornadas';

const jornada = (id: string, datos: Partial<Jornada> = {}) =>
  ({
    id,
    fecha: '2026-12-01',
    estado: 'vigente',
    situacion: 'repartida',
    cuadrillaId: id,
    cuadrilla: id,
    ...datos,
  }) as Jornada;

describe('lista de jornadas', () => {
  it('suma las pendientes viejas sin repetir', () => {
    const unidas = unirJornadas([jornada('a'), jornada('b')], [jornada('b'), jornada('c')]);
    expect(unidas.map((j) => j.id)).toEqual(['a', 'b', 'c']);
  });

  it('oculta las anuladas salvo que se pidan', () => {
    const lista = [jornada('a'), jornada('b', { estado: 'anulada', situacion: 'anulada' })];
    expect(filtrarJornadas(lista, SIN_FILTROS_DE_JORNADAS)).toHaveLength(1);
    expect(filtrarJornadas(lista, { ...SIN_FILTROS_DE_JORNADAS, conAnuladas: true })).toHaveLength(2);
    expect(filtrarJornadas(lista, { ...SIN_FILTROS_DE_JORNADAS, soloSinRepartir: true })).toHaveLength(0);
  });

  it('las cuadrillas del filtro van por nombre y sin las que no se ven', () => {
    const opciones = cuadrillasDeLaLista([jornada('Zeta'), jornada('Alfa'), jornada('x', { cuadrilla: null })]);
    expect(opciones.map((o) => o.texto)).toEqual(['Todas las cuadrillas', 'Alfa', 'Zeta']);
  });
});
