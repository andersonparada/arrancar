import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { datosDeResto, elegirCompensada, erroresDeResto, restoConNota, restoSinNota } from './edicion-de-resto';
import { lineaDePrueba } from './linea-de-prueba.soporte';

const compensable = (lineaId: string, propuesta: string) => ({
  ...{ lineaId, documento: 'A-1', numeroDeLinea: 1, descripcion: null, pendiente: propuesta, propuesta },
});
const opciones = (cambios: Partial<OpcionesDeLaLinea> = {}): OpcionesDeLaLinea => ({
  lineaId: 'l1',
  conEntradas: true,
  facturaEnSaldos: false,
  fletes: [],
  compensables: [],
  resto: { causas: ['gasto', 'sin_soporte'], propuesta: 'ninguna', monto: '200.00' },
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('el resto sin nota', () => {
  it('propone lo que falta y no marca causa si la empresa no tiene ninguna', () => {
    const edicion = restoSinNota(lineaDePrueba(), opciones());

    expect(edicion).toMatchObject({ causa: '', monto: '200.00', puedeSerCosto: true });
    expect(Object.keys(erroresDeResto(edicion)).sort()).toEqual(['causa', 'motivo']);
  });

  it('marca la causa de la empresa y no deja pasar de lo que falta', () => {
    const resto = { causas: ['gasto' as const], propuesta: 'gasto' as const, monto: '200.00' };
    const edicion = { ...restoSinNota(lineaDePrueba(), opciones({ resto })), motivo: ' No vino ', monto: '200.01' };

    expect(edicion.causa).toBe('gasto');
    expect(erroresDeResto(edicion)).toHaveProperty('monto');
    expect(datosDeResto({ ...edicion, monto: '150' })).toEqual({ causa: 'gasto', monto: '150', motivo: 'No vino' });
  });
});

describe('el resto que cubre una nota', () => {
  it('propone lo que la nota cubre de la línea elegida y manda la nota', () => {
    const nota = lineaDePrueba({ lineaId: 'n1', tipoDeDocumento: 'nota_de_credito' });
    const compensables = [compensable('f1', '200.00'), compensable('f2', '50.00')];
    const edicion = restoConNota(nota, opciones({ compensables, resto: null }));

    expect(edicion).toMatchObject({ lineaId: 'f1', monto: '200.00' });
    const otra = { ...elegirCompensada(edicion, 'f2'), motivo: 'No llegó' };
    expect(erroresDeResto(otra)).toEqual({});
    expect(datosDeResto(otra)).toEqual({
      ...{ causa: 'nota_de_credito', monto: '50.00', motivo: 'No llegó', lineaCompensadaId: 'n1' },
    });
  });
});
