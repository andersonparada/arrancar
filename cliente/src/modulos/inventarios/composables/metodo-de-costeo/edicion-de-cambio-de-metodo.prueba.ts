import { describe, expect, it } from 'vitest';
import type { PoliticaDeCosteo } from '../../servicios/metodo-de-costeo.api';
import {
  cambioDeMetodoVacio,
  desdeDelCambio,
  erroresDelCambio,
  metodoAlQueSePasa,
  pedidoDelCambio,
  preguntaDeCambiar,
  textoDeCuandoRige,
} from './edicion-de-cambio-de-metodo';

const fila = (metodo: 'peps' | 'promedio_ponderado') => ({
  id: metodo,
  metodo,
  desde: '2000-01-01',
  fijado: true,
  autorizacionSatNumero: null,
  autorizacionSatFecha: null,
  motivo: null,
});

describe('cambio de método con autorización de la SAT', () => {
  it('rige desde el 1 de enero del año siguiente al de la autorización', () => {
    expect(desdeDelCambio('2026-12-31')).toBe('2027-01-01');
    expect(desdeDelCambio('2025-03-10')).toBe('2026-01-01');
    expect(desdeDelCambio('')).toBeNull();
    expect(textoDeCuandoRige('2026-09-20')).toBe('Rige desde el 1 de enero de 2027.');
    expect(textoDeCuandoRige('')).toMatch(/año siguiente/);
  });

  it('se pasa al otro método, partiendo del último de la historia', () => {
    const politica = (historia: PoliticaDeCosteo['historia']): PoliticaDeCosteo => ({
      elegido: true,
      fijado: true,
      metodo: 'promedio_ponderado',
      historia,
    });
    expect(metodoAlQueSePasa(politica([fila('promedio_ponderado')]))).toBe('peps');
    expect(metodoAlQueSePasa(politica([fila('peps'), fila('promedio_ponderado')]))).toBe('promedio_ponderado');
  });

  it('pide número y fecha de la autorización, y la fecha no es futura', () => {
    expect(Object.keys(erroresDelCambio(cambioDeMetodoVacio(), '2026-09-29'))).toEqual([
      'autorizacionSatNumero',
      'autorizacionSatFecha',
    ]);
    const futura = { ...cambioDeMetodoVacio(), autorizacionSatNumero: '1', autorizacionSatFecha: '2026-10-01' };
    expect(erroresDelCambio(futura, '2026-09-29')).toEqual({ autorizacionSatFecha: 'La fecha no puede ser futura.' });
    expect(erroresDelCambio({ ...futura, autorizacionSatFecha: '2026-09-29' }, '2026-09-29')).toEqual({});
  });

  it('el pedido lleva la autorización limpia y el motivo vacío como nulo', () => {
    const edicion = { autorizacionSatNumero: ' SAT-1 ', autorizacionSatFecha: '2026-09-20', motivo: '  ' };
    expect(pedidoDelCambio(edicion, 'peps')).toEqual({
      metodo: 'peps',
      autorizacionSatNumero: 'SAT-1',
      autorizacionSatFecha: '2026-09-20',
      motivo: null,
    });
  });

  it('la pregunta dice desde cuándo rige y que el ajuste lo hace el contador', () => {
    const pregunta = preguntaDeCambiar('peps', '2026-09-20');
    expect(pregunta).toContain('1 de enero de 2027');
    expect(pregunta).toContain('contador');
  });
});
