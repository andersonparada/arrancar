import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import {
  cantidadEscrita,
  cantidadEsValida,
  conceptosPorForma,
  novedadesDeUnaPersona,
  problemasDeLaCaptura,
  SIN_EXTRAS,
  type ConceptosDeCaptura,
} from './novedades-de-captura';

const conceptos: ConceptosDeCaptura = {
  dia: 'c-dia',
  horas: 'c-horas',
  unidades: 'c-uni',
  motivoDeAusencia: 'injustificada',
};
const base = { trabajadorId: 't1', fecha: '2026-12-01' };

describe('novedadesDeUnaPersona', () => {
  it('un día completo es una novedad de un día con el concepto del día', () => {
    expect(novedadesDeUnaPersona({ ...base, marca: 'dia', extras: SIN_EXTRAS }, conceptos)).toEqual([
      { ...base, clase: 'dias', conceptoId: 'c-dia', cantidad: '1' },
    ]);
  });

  it('medio día suma 0.5 y una falta es una ausencia con el motivo elegido y sin concepto', () => {
    expect(novedadesDeUnaPersona({ ...base, marca: 'medio', extras: SIN_EXTRAS }, conceptos)[0]?.cantidad).toBe('0.5');
    const falta = novedadesDeUnaPersona({ ...base, marca: 'ausencia', extras: SIN_EXTRAS }, conceptos)[0];
    expect(falta).toMatchObject({ clase: 'ausencia', motivoDeAusencia: 'injustificada' });
    expect(falta?.conceptoId).toBeUndefined();
  });

  it('suma horas y unidades, y deja fuera las vacías', () => {
    const novedades = novedadesDeUnaPersona(
      { ...base, marca: 'dia', extras: { horas: '2.5', unidades: '' } },
      conceptos,
    );
    expect(novedades.map((n) => n.clase)).toEqual(['dias', 'horas']);
    expect(novedades[1]).toMatchObject({ conceptoId: 'c-horas', cantidad: '2.5' });
  });

  it('sin marca ni extras no hay nada que mandar', () => {
    expect(novedadesDeUnaPersona({ ...base, marca: null, extras: SIN_EXTRAS }, conceptos)).toEqual([]);
  });
});

describe('cantidades escritas', () => {
  it('entiende la coma de miles y no adivina una coma mal puesta, ceros ni letras', () => {
    expect(cantidadEsValida('1,000')).toBe(true);
    expect(cantidadEsValida('1,5')).toBe(false);
    expect(cantidadEscrita(' 3.25 ')).toBe('3.25');
    expect(cantidadEscrita('  ')).toBeNull();
    expect(cantidadEsValida('')).toBe(true);
    expect(cantidadEsValida('2.5')).toBe(true);
    expect(cantidadEsValida('0')).toBe(false);
    expect(cantidadEsValida('2.555')).toBe(false);
    expect(cantidadEsValida('dos')).toBe(false);
  });
});

describe('problemasDeLaCaptura', () => {
  it('pide los conceptos que faltan solo si se usan', () => {
    const sinConceptos = { ...conceptos, dia: null, horas: null, unidades: null };
    const personas = [{ nombre: 'Ana', marca: 'dia' as const, extras: { horas: '2', unidades: '4' } }];
    expect(problemasDeLaCaptura(personas, sinConceptos)).toHaveLength(3);
    expect(problemasDeLaCaptura([{ nombre: 'Ana', marca: 'ausencia', extras: SIN_EXTRAS }], sinConceptos)).toEqual([]);
  });

  it('nombra a quien escribió una cantidad inválida', () => {
    const personas = [{ nombre: 'Beto', marca: null, extras: { horas: 'x', unidades: '' } }];
    expect(problemasDeLaCaptura(personas, conceptos)[0]).toContain('Beto');
  });
});

describe('conceptosPorForma', () => {
  it('deja los ingresos activos de esa forma, por nombre', () => {
    const lista = [
      { id: '2', nombre: 'Jornal', tipo: 'ingreso', formaDeCalculo: 'por_dia', activo: true },
      { id: '1', nombre: 'Corte', tipo: 'ingreso', formaDeCalculo: 'por_dia', activo: true },
      { id: '3', nombre: 'Viejo', tipo: 'ingreso', formaDeCalculo: 'por_dia', activo: false },
      { id: '4', nombre: 'Descuento', tipo: 'descuento', formaDeCalculo: 'por_dia', activo: true },
      { id: '5', nombre: 'Hora', tipo: 'ingreso', formaDeCalculo: 'por_hora', activo: true },
    ] as Concepto[];
    expect(conceptosPorForma(lista, 'por_dia').map((o) => o.texto)).toEqual(['Corte', 'Jornal']);
  });

  it('no ofrece las horas ordinarias como horas extra: solo nacen de El día de la cuadrilla', () => {
    const porHora = (id: string, claveDeSistema: string) =>
      ({ id, nombre: id, tipo: 'ingreso', formaDeCalculo: 'por_hora', activo: true, claveDeSistema }) as Concepto;
    const lista = [porHora('Extra', 'horas_extra'), porHora('Ordinarias', 'hora_ordinaria')];
    expect(conceptosPorForma(lista, 'por_hora').map((o) => o.texto)).toEqual(['Extra']);
  });
});
