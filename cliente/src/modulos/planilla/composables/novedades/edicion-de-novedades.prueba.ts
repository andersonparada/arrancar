import { describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import {
  aplicarPincel,
  celdasYaRegistradas,
  claveDeCelda,
  diasDelPeriodo,
  encabezadoDeDia,
  novedadesDeLaGrilla,
  novedadesDeMas,
  resumenDeLaFila,
} from './edicion-de-novedades';
import type { ConceptosDeCaptura } from './novedades-de-captura';

const conceptos: ConceptosDeCaptura = {
  dia: 'c-dia',
  horas: 'c-h',
  unidades: 'c-u',
  motivoDeAusencia: 'injustificada',
};

describe('diasDelPeriodo', () => {
  it('lista cada fecha del período, incluida la última', () => {
    expect(diasDelPeriodo('2026-12-29', '2027-01-02')).toEqual([
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('un período al revés no tiene días y uno enorme se corta', () => {
    expect(diasDelPeriodo('2026-12-10', '2026-12-01')).toEqual([]);
    expect(diasDelPeriodo('2026-01-01', '2027-12-31')).toHaveLength(62);
  });

  it('el encabezado dice el número y la letra del día', () => {
    expect(encabezadoDeDia('2026-12-14')).toEqual({ numero: '14', letra: 'L' });
    expect(encabezadoDeDia('2026-12-13').letra).toBe('D');
  });
});

describe('aplicarPincel', () => {
  const clave = claveDeCelda('t1', '2026-12-01');

  it('marca, cambia de marca, borra y desmarca al repetir', () => {
    const marcada = aplicarPincel({}, clave, 'dia');
    expect(marcada[clave]).toBe('dia');
    expect(aplicarPincel(marcada, clave, 'medio')[clave]).toBe('medio');
    expect(aplicarPincel(marcada, clave, 'dia')).toEqual({});
    expect(aplicarPincel(marcada, clave, 'borrar')).toEqual({});
  });

  it('no cambia las celdas que recibió', () => {
    const antes = { [clave]: 'dia' as const };
    aplicarPincel(antes, clave, 'borrar');
    expect(antes[clave]).toBe('dia');
  });
});

describe('celdasYaRegistradas', () => {
  const novedad = (datos: Partial<Novedad>) =>
    ({ trabajadorId: 't1', fecha: '2026-12-01', estado: 'vigente', ...datos }) as Novedad;

  it('toma los días, los medios días y las ausencias vigentes; ignora lo anulado y lo demás', () => {
    const celdas = celdasYaRegistradas([
      novedad({ clase: 'dias', cantidad: '1.00' }),
      novedad({ fecha: '2026-12-02', clase: 'dias', cantidad: '0.50' }),
      novedad({ fecha: '2026-12-03', clase: 'ausencia' }),
      novedad({ fecha: '2026-12-04', clase: 'dias', estado: 'anulada' }),
      novedad({ fecha: '2026-12-05', clase: 'horas' }),
    ]);
    expect(celdas).toEqual({
      't1|2026-12-01': 'dia',
      't1|2026-12-02': 'medio',
      't1|2026-12-03': 'ausencia',
    });
  });
});

describe('novedadesDeLaGrilla', () => {
  it('arma una novedad por celda y las horas y unidades en la fecha elegida', () => {
    const novedades = novedadesDeLaGrilla(
      {
        celdas: { 't1|2026-12-01': 'dia', 't2|2026-12-01': 'ausencia' },
        extras: {
          fecha: '2026-12-07',
          porPersona: { t1: { horas: '2', unidades: '' }, t3: { horas: '', unidades: '' } },
        },
      },
      conceptos,
    );
    expect(novedades.map((n) => `${n.trabajadorId}:${n.clase}:${n.fecha}`)).toEqual([
      't1:dias:2026-12-01',
      't2:ausencia:2026-12-01',
      't1:horas:2026-12-07',
    ]);
  });

  it('cuenta lo que pasa del tope por envío y resume cada fila', () => {
    expect(novedadesDeMas(150)).toBe(0);
    expect(novedadesDeMas(230)).toBe(30);
    expect(resumenDeLaFila({ 't1|a': 'dia', 't1|b': 'medio', 't1|c': 'ausencia', 't2|a': 'dia' }, 't1')).toEqual({
      dias: 1.5,
      faltas: 1,
    });
  });
});
