import { describe, expect, it } from 'vitest';
import { MargenDeMermaInvalido } from './errores-de-merma.js';
import { revisarMargen, unAnioDespues, type DatosDeMargen } from './margen-de-merma.js';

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
