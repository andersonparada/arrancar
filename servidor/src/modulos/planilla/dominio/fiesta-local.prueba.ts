import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { FiestaLocal, FiestaLocalInvalido, type DatosDeFiestaLocal } from './fiesta-local.js';

const EMPRESA = Identificador.desde<'Empresa'>('11111111-1111-4111-8111-111111111111');

const anual: DatosDeFiestaLocal = {
  localidadId: '22222222-2222-4222-8222-222222222222',
  nombre: ' Feria de San Juan ',
  repeticion: 'anual',
  mes: 6,
  dia: 24,
  fecha: null,
  medioDia: false,
  activo: true,
};

describe('FiestaLocal', () => {
  it('guarda el nombre limpio', () => {
    expect(FiestaLocal.crear(EMPRESA, anual).instantanea().nombre).toBe('Feria de San Juan');
  });

  it('una fiesta anual lleva mes y día reales, y no fecha', () => {
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, mes: 13 })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, mes: 4, dia: 31 })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, mes: 2, dia: 29 })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, mes: null })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, fecha: '2026-06-24' })).toThrow(FiestaLocalInvalido);
  });

  it('una fiesta de una fecha lleva una fecha real, y no mes ni día', () => {
    const unica = { ...anual, repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-04-02' };

    expect(FiestaLocal.crear(EMPRESA, unica).instantanea().fecha).toBe('2026-04-02');
    expect(() => FiestaLocal.crear(EMPRESA, { ...unica, fecha: '2026-02-30' })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...unica, fecha: null })).toThrow(FiestaLocalInvalido);
    expect(() => FiestaLocal.crear(EMPRESA, { ...unica, mes: 4, dia: 2 })).toThrow(FiestaLocalInvalido);
  });

  it('el nombre no pasa de 80 caracteres', () => {
    expect(() => FiestaLocal.crear(EMPRESA, { ...anual, nombre: 'x'.repeat(81) })).toThrow(FiestaLocalInvalido);
  });
});
