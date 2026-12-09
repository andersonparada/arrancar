import { describe, expect, it } from 'vitest';
import { DatosDeInsumoInvalidos, validarDatosDeInsumo, type DatosDeInsumo } from './datos-de-insumo.js';

const datos = (cambios: Partial<DatosDeInsumo> = {}): DatosDeInsumo => ({
  articuloId: 'a',
  ingredienteActivo: ' Glifosato ',
  registro: null,
  diasDeCarencia: 15,
  diasDeReingreso: 1,
  categoriaToxicologica: 'iii',
  dosisPorHectarea: '2.5',
  ...cambios,
});

describe('datos de un insumo', () => {
  it('recorta los textos y deja en nulo los vacíos', () => {
    const validos = validarDatosDeInsumo(datos({ registro: '   ' }));

    expect(validos.ingredienteActivo).toBe('Glifosato');
    expect(validos.registro).toBeNull();
  });

  it('la carencia va de 0 a 365 días y el reingreso de 0 a 30', () => {
    expect(validarDatosDeInsumo(datos({ diasDeCarencia: 0, diasDeReingreso: 30 }))).toBeTruthy();
    expect(() => validarDatosDeInsumo(datos({ diasDeCarencia: 366 }))).toThrow(DatosDeInsumoInvalidos);
    expect(() => validarDatosDeInsumo(datos({ diasDeCarencia: -1 }))).toThrow(DatosDeInsumoInvalidos);
    expect(() => validarDatosDeInsumo(datos({ diasDeReingreso: 31 }))).toThrow(DatosDeInsumoInvalidos);
  });

  it('la dosis debe ser mayor que cero', () => {
    expect(() => validarDatosDeInsumo(datos({ dosisPorHectarea: '0' }))).toThrow(DatosDeInsumoInvalidos);
    expect(() => validarDatosDeInsumo(datos({ dosisPorHectarea: 'poca' }))).toThrow(DatosDeInsumoInvalidos);
  });

  it('los textos tienen largo máximo', () => {
    expect(() => validarDatosDeInsumo(datos({ registro: 'x'.repeat(41) }))).toThrow(DatosDeInsumoInvalidos);
    expect(() => validarDatosDeInsumo(datos({ ingredienteActivo: 'x'.repeat(121) }))).toThrow(DatosDeInsumoInvalidos);
  });
});
