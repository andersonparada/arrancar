import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cultivo, CultivoInvalido, type DatosDeCultivo } from './cultivo.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const anual = (cambios: Partial<DatosDeCultivo> = {}): DatosDeCultivo => ({
  nombre: '  Maíz ',
  clase: 'anual',
  nombreCientifico: null,
  tratamientoDeSiembra: null,
  diasDeCiclo: 150,
  mesesDeFormacion: null,
  diasAPrimeraCosecha: null,
  vidaProductivaMeses: null,
  unidadDeRendimiento: 'quintal',
  rendimientoEsperado: '40',
  activo: true,
  ...cambios,
});

const quePerdura = (cambios: Partial<DatosDeCultivo> = {}): DatosDeCultivo =>
  anual({ nombre: 'Café', clase: 'permanente', diasDeCiclo: null, mesesDeFormacion: 36, ...cambios });

describe('Cultivo', () => {
  it('recorta el nombre', () => {
    expect(Cultivo.crear(empresaId, anual()).instantanea().nombre).toBe('Maíz');
  });

  it('exige el nombre', () => {
    expect(() => Cultivo.crear(empresaId, anual({ nombre: '  ' }))).toThrow(CultivoInvalido);
  });

  it('una planta que dura queda con tratamiento de plantación si no se elige otro', () => {
    expect(Cultivo.crear(empresaId, quePerdura()).instantanea().tratamientoDeSiembra).toBe('plantacion');
  });

  it('respeta el ciclo productivo elegido para la papaya', () => {
    const papaya = quePerdura({ nombre: 'Papaya', clase: 'semipermanente', tratamientoDeSiembra: 'ciclo_productivo' });

    expect(Cultivo.crear(empresaId, papaya).instantanea().tratamientoDeSiembra).toBe('ciclo_productivo');
  });

  it('un cultivo anual no lleva tratamiento de la siembra', () => {
    expect(() => Cultivo.crear(empresaId, anual({ tratamientoDeSiembra: 'plantacion' }))).toThrow(CultivoInvalido);
  });

  it('los meses de formación y la vida productiva son de las plantas que duran', () => {
    expect(() => Cultivo.crear(empresaId, anual({ mesesDeFormacion: 6 }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, anual({ vidaProductivaMeses: 24 }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, anual({ diasAPrimeraCosecha: 90 }))).toThrow(CultivoInvalido);
  });

  it('los tiempos van dentro de su rango', () => {
    expect(() => Cultivo.crear(empresaId, anual({ diasDeCiclo: 0 }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, anual({ diasDeCiclo: 3651 }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, quePerdura({ mesesDeFormacion: 241 }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, quePerdura({ vidaProductivaMeses: 1201 }))).toThrow(CultivoInvalido);
  });

  it('el rendimiento esperado debe ser mayor que cero', () => {
    expect(() => Cultivo.crear(empresaId, anual({ rendimientoEsperado: '0' }))).toThrow(CultivoInvalido);
    expect(() => Cultivo.crear(empresaId, anual({ rendimientoEsperado: 'mucho' }))).toThrow(CultivoInvalido);
  });

  it('al cambiar sus datos vuelve a revisar las reglas', () => {
    const cultivo = Cultivo.crear(empresaId, anual());

    expect(() => cultivo.cambiarDatos(anual({ tratamientoDeSiembra: 'plantacion' }))).toThrow(CultivoInvalido);
  });
});
