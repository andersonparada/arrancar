import { describe, expect, it } from 'vitest';
import { MargenDeMermaInvalido } from './errores-de-merma.js';
import { avisosDelMargen, revisarMargen, unAnioDespues, type DatosDeMargen } from './margen-de-merma.js';

const margen = (cambios: Partial<DatosDeMargen> = {}): DatosDeMargen => ({
  respaldo: 'dictamen',
  emisor: 'Ing. Ana López',
  tipoDeEmisor: 'profesional_independiente',
  profesion: null,
  colegiado: null,
  esIndependiente: true,
  fechaDelDictamen: '2026-01-15',
  archivoId: 'archivo',
  valeDesde: '2026-02-01',
  valeHasta: '2026-12-31',
  finPuestoPorLaEmpresa: false,
  condiciones: null,
  articulos: [{ articuloId: 'molida', bodegaId: null, porcentaje: '2', conversion: null }],
  ...cambios,
});

const falla = (cambios: Partial<DatosDeMargen>) => () => revisarMargen(margen(cambios));

describe('dictamen de merma', () => {
  it('sin fecha de fin, la empresa pone un año y queda marcado', () => {
    expect(revisarMargen(margen({ valeHasta: null }))).toMatchObject({
      valeHasta: '2027-01-31',
      finPuestoPorLaEmpresa: true,
    });
    expect(unAnioDespues('2028-02-29')).toBe('2029-02-28');
  });

  it('exige emisor, fecha, archivo e independencia', () => {
    for (const cambios of [{ emisor: ' ' }, { fechaDelDictamen: null }, { archivoId: null }]) {
      expect(falla(cambios)).toThrow(MargenDeMermaInvalido);
    }
    expect(falla({ esIndependiente: false })).toThrow(/empleado ni socio/);
    expect(falla({ esIndependiente: false, tipoDeEmisor: 'institucion' })).not.toThrow();
  });

  it('el de control no guarda datos de dictamen', () => {
    expect(revisarMargen(margen({ respaldo: 'control' }))).toMatchObject({ emisor: null, archivoId: null });
  });

  it('revisa fechas, porcentaje y artículos repetidos', () => {
    const uno = margen().articulos[0]!;
    expect(falla({ valeHasta: '2026-01-31' })).toThrow(MargenDeMermaInvalido);
    expect(falla({ articulos: [{ ...uno, porcentaje: '0' }] })).toThrow(MargenDeMermaInvalido);
    expect(falla({ articulos: [{ ...uno, porcentaje: '100.001' }] })).toThrow(MargenDeMermaInvalido);
    expect(falla({ articulos: [{ ...uno, porcentaje: '2.0005' }] })).toThrow(MargenDeMermaInvalido);
    expect(falla({ articulos: [] })).toThrow(MargenDeMermaInvalido);
    expect(falla({ articulos: [uno, { ...uno, bodegaId: 'vitrina' }] })).toThrow(/No repita/);
  });
});

describe('aviso de un porcentaje de merma alto', () => {
  const avisos = (porcentaje: string, umbral: number | null, respaldo: DatosDeMargen['respaldo'] = 'dictamen') =>
    avisosDelMargen(
      revisarMargen(margen({ respaldo, articulos: [{ ...margen().articulos[0]!, porcentaje }] })),
      umbral,
    );

  it('avisa solo si pasa del umbral; igual al umbral no', () => {
    expect(avisos('10', 10)).toEqual([]);
    expect(avisos('10.001', 10)).toEqual([
      'Más de 10 % de lo vendido no es común. Confirme que el dictamen dice ese porcentaje y sobre qué base.',
    ]);
    expect(avisos('13', 12.5)[0]).toContain('Más de 12.5 %');
  });

  it('con 0 avisa siempre sin nombrar el cero; vacío, nunca', () => {
    expect(avisos('0.5', 0)).toEqual(['Confirme que el dictamen dice ese porcentaje y sobre qué base.']);
    expect(avisos('99', null)).toEqual([]);
  });

  it('un porcentaje de control no habla de dictamen', () => {
    expect(avisos('25', 10, 'control')).toEqual([
      'Más de 10 % de lo vendido no es común. Confirme ese porcentaje y sobre qué base lo calculó.',
    ]);
  });
});
