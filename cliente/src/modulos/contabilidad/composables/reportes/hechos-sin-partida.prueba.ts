import { describe, expect, it } from 'vitest';
import { arregloDelHecho, nombreDelHecho } from './hechos-sin-partida';

describe('hechos sin partida', () => {
  it('nombra el evento', () => {
    expect(nombreDelHecho('activos-fijos.linea_devuelta')).toBe('Activos fijos · línea devuelta');
    expect(nombreDelHecho('bancos.movimiento_anulado')).toBe('Bancos · movimiento anulado');
  });

  it('dice dónde completar un concepto de gasto pendiente', () => {
    expect(arregloDelHecho('concepto_de_gasto_pendiente')?.ruta).toBe('activos-fijos.por-capitalizar');
    expect(arregloDelHecho('falta_enlace')).toBeNull();
    expect(arregloDelHecho(null)).toBeNull();
  });
});
