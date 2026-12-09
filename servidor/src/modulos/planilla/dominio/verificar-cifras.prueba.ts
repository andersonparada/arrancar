import { describe, expect, it } from 'vitest';
import { ParametroLegalInvalido, VigenciaInvalida } from './errores.js';
import {
  verificarAsueto,
  verificarCircunscripcion,
  verificarEscalon,
  verificarParametro,
  verificarSalarioMinimo,
} from './verificar-cifras.js';

const base = { vigenteDesde: '2027-01-01', fuente: 'Acuerdo de prueba' };

describe('verificarParametro', () => {
  const valido = { ...base, clave: 'igss_laboral_pct' as const, valor: '4.8300' };

  it('acepta una cifra completa', () => {
    expect(() => verificarParametro(valido)).not.toThrow();
  });

  it('rechaza una vigencia que no existe en el calendario', () => {
    expect(() => verificarParametro({ ...valido, vigenteDesde: '2027-02-30' })).toThrow(VigenciaInvalida);
    expect(() => verificarParametro({ ...valido, vigenteDesde: 'ayer' })).toThrow(VigenciaInvalida);
  });

  it('rechaza una clave desconocida, un valor negativo o con demasiados decimales y una fuente vacía o larga', () => {
    expect(() => verificarParametro({ ...valido, clave: 'otra' as never })).toThrow(ParametroLegalInvalido);
    expect(() => verificarParametro({ ...valido, valor: '-1' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarParametro({ ...valido, valor: '1.12345' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarParametro({ ...valido, fuente: '' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarParametro({ ...valido, fuente: 'x'.repeat(301) })).toThrow(ParametroLegalInvalido);
  });
});

describe('verificarSalarioMinimo', () => {
  const valido = {
    ...base,
    actividad: 'agricola' as const,
    circunscripcion: 1 as const,
    diario: '124.64',
    mensual: '3791.20',
  };

  it('acepta un mínimo completo y rechaza montos en cero o con más de dos decimales', () => {
    expect(() => verificarSalarioMinimo(valido)).not.toThrow();
    expect(() => verificarSalarioMinimo({ ...valido, diario: '0.00' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarSalarioMinimo({ ...valido, mensual: '3791.201' })).toThrow(ParametroLegalInvalido);
  });

  it('rechaza una actividad o una circunscripción que no existen', () => {
    expect(() => verificarSalarioMinimo({ ...valido, actividad: 'minera' as never })).toThrow(ParametroLegalInvalido);
    expect(() => verificarSalarioMinimo({ ...valido, circunscripcion: 3 as never })).toThrow(ParametroLegalInvalido);
  });
});

describe('verificarCircunscripcion', () => {
  it('el departamento lleva dos dígitos y la circunscripción es 1 o 2', () => {
    const valida = { ...base, departamentoCodigo: '05', circunscripcion: 1 as const };

    expect(() => verificarCircunscripcion(valida)).not.toThrow();
    expect(() => verificarCircunscripcion({ ...valida, departamentoCodigo: '5' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarCircunscripcion({ ...valida, circunscripcion: 0 as never })).toThrow(ParametroLegalInvalido);
  });
});

describe('verificarEscalon', () => {
  const valido = {
    ...base,
    comparacion: 'mayor_o_igual' as const,
    antiguedadMinimaMeses: 6,
    mesesCubiertos: 2,
    porcentaje: '50.0000',
  };

  it('el porcentaje va de más de 0 a 100 y los meses son enteros', () => {
    expect(() => verificarEscalon(valido)).not.toThrow();
    expect(() => verificarEscalon({ ...valido, porcentaje: '100' })).not.toThrow();
    expect(() => verificarEscalon({ ...valido, porcentaje: '0' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarEscalon({ ...valido, porcentaje: '100.0001' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarEscalon({ ...valido, comparacion: 'mayor' })).not.toThrow();
    expect(() => verificarEscalon({ ...valido, comparacion: 'igual' as never })).toThrow(ParametroLegalInvalido);
    expect(() => verificarEscalon({ ...valido, mesesCubiertos: 0 })).toThrow(ParametroLegalInvalido);
    expect(() => verificarEscalon({ ...valido, antiguedadMinimaMeses: -1 })).toThrow(ParametroLegalInvalido);
    expect(() => verificarEscalon({ ...valido, antiguedadMinimaMeses: 1.5 })).toThrow(ParametroLegalInvalido);
  });
});

describe('verificarAsueto', () => {
  const valido = {
    fecha: '2027-03-08',
    efecto: 'agrega' as const,
    nombre: 'Día de la Mujer',
    medioDia: false,
    aplicaA: 'todos' as const,
    fuente: 'Decreto',
  };

  it('lleva fecha válida, nombre de 1 a 80 caracteres y fuente', () => {
    expect(() => verificarAsueto(valido)).not.toThrow();
    expect(() => verificarAsueto({ ...valido, fecha: '2027-13-01' })).toThrow(VigenciaInvalida);
    expect(() => verificarAsueto({ ...valido, nombre: '' })).toThrow(ParametroLegalInvalido);
    expect(() => verificarAsueto({ ...valido, nombre: 'x'.repeat(81) })).toThrow(ParametroLegalInvalido);
    expect(() => verificarAsueto({ ...valido, aplicaA: 'madres' })).not.toThrow();
    expect(() => verificarAsueto({ ...valido, aplicaA: 'otros' as never })).toThrow(ParametroLegalInvalido);
  });
});
