import { describe, expect, it } from 'vitest';
import { arregloDelHecho, nombreDelHecho, resumenDeReproceso } from './hechos-sin-partida';

describe('hechos sin partida', () => {
  it('nombra el evento', () => {
    expect(nombreDelHecho('activos-fijos.linea_devuelta')).toBe('Activos fijos · línea devuelta');
    expect(nombreDelHecho('bancos.movimiento_anulado')).toBe('Bancos · movimiento anulado');
    expect(nombreDelHecho('cuentas-por-cobrar.cobro_anulado')).toBe('Ventas · cobro anulado');
  });

  it('dice dónde completar un concepto de gasto pendiente', () => {
    expect(arregloDelHecho('concepto_de_gasto_pendiente')?.ruta).toBe('activos-fijos.por-capitalizar');
    expect(arregloDelHecho('hecho_incompleto')).toBeNull();
    expect(arregloDelHecho(null)).toBeNull();
  });

  it('lleva el enlace que falta a «Enlaces contables»', () => {
    expect(arregloDelHecho('falta_enlace')).toMatchObject({
      ruta: 'contabilidad.enlaces',
      permiso: 'contabilidad.enlaces.ver',
    });
  });

  it('dice cuántos entraron y cuántos siguen con error', () => {
    const nada = { revisados: 0, contabilizados: 0, sinPartida: 0, anterioresAlInicio: 0, conError: 0 };
    expect(resumenDeReproceso({ ...nada, revisados: 3, contabilizados: 2, conError: 1 })).toBe(
      '2 entraron a la contabilidad y 1 sigue con error.',
    );
    expect(resumenDeReproceso({ ...nada, revisados: 4, contabilizados: 1, sinPartida: 1, conError: 2 })).toBe(
      '1 entró a la contabilidad, 2 siguen con error y 1 no lleva partida.',
    );
    expect(resumenDeReproceso(nada)).toContain('No entró nada nuevo');
  });
});
