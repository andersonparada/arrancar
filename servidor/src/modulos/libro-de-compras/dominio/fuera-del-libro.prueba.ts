import { describe, expect, it } from 'vitest';
import {
  AVISO_DE_DONACION,
  AVISO_FACTURA_ESPECIAL,
  AVISO_NO_DEDUCIBLE,
  FelAlNitDeLaEmpresaNoSeDesmarca,
  MotivoFueraDelLibroIncoherente,
  ReciboFelIncoherente,
  evaluarFueraDelLibro,
  type DatosDeFueraDelLibro,
} from './fuera-del-libro.js';

const AUTORIZACION = '6f1d0c5e-0f55-4f7a-9d0e-5f3f0a0b9c11';

const datos = (cambios: Partial<DatosDeFueraDelLibro> = {}): DatosDeFueraDelLibro => ({
  motivo: 'sin_fel',
  tipo: 'recibo',
  tipoDte: null,
  autorizacionFel: null,
  nitReceptor: null,
  nitDeLaEmpresa: '1234567',
  proveedor: { tipoDePersona: 'juridica', nit: '7654321' },
  empresaConIsrSobreUtilidades: true,
  ...cambios,
});

describe('evaluarFueraDelLibro', () => {
  it('sin motivo el documento va en el libro y no hay avisos', () => {
    expect(evaluarFueraDelLibro(datos({ motivo: null, autorizacionFel: AUTORIZACION }))).toEqual({
      muestraEnReportesSat: true,
      avisos: [],
    });
  });

  it('un recibo sin FEL queda fuera con el aviso de gasto no deducible', () => {
    expect(evaluarFueraDelLibro(datos())).toEqual({ muestraEnReportesSat: false, avisos: [AVISO_NO_DEDUCIBLE] });
  });

  it('una persona individual sin NIT suma la sugerencia de factura especial', () => {
    const proveedor = { tipoDePersona: 'individual', nit: null } as const;

    expect(evaluarFueraDelLibro(datos({ proveedor })).avisos).toEqual([AVISO_NO_DEDUCIBLE, AVISO_FACTURA_ESPECIAL]);
  });

  it('la sugerencia pide la factura y remite al contador, sin afirmar una obligación', () => {
    expect(AVISO_FACTURA_ESPECIAL).toBe(
      'Pida la factura. Si es una persona individual y no la da, pregunte a su contador por la factura especial.',
    );
  });

  it('una persona individual con NIT o una jurídica sin NIT no la reciben', () => {
    const conNit = { tipoDePersona: 'individual', nit: '99' } as const;
    const juridica = { tipoDePersona: 'juridica', nit: null } as const;

    expect(evaluarFueraDelLibro(datos({ proveedor: conNit })).avisos).toEqual([AVISO_NO_DEDUCIBLE]);
    expect(evaluarFueraDelLibro(datos({ proveedor: juridica })).avisos).toEqual([AVISO_NO_DEDUCIBLE]);
  });

  it.each(['fel_a_consumidor_final', 'fel_a_otro_nit'] as const)('%s con su autorización queda fuera', (motivo) => {
    const resultado = evaluarFueraDelLibro(datos({ motivo, autorizacionFel: AUTORIZACION, nitReceptor: 'CF' }));

    expect(resultado.muestraEnReportesSat).toBe(false);
  });

  it.each(['RECI', 'RDON'] as const)('un %s a otro NIT queda fuera como fel_a_otro_nit', (tipoDte) => {
    const recibo = datos({
      tipo: 'recibo',
      tipoDte,
      motivo: 'fel_a_otro_nit',
      autorizacionFel: AUTORIZACION,
      nitReceptor: '7654321',
    });

    expect(evaluarFueraDelLibro(recibo).muestraEnReportesSat).toBe(false);
  });

  it('una FEL al NIT de la empresa no se desmarca', () => {
    const alNit = datos({ motivo: 'fel_a_otro_nit', autorizacionFel: AUTORIZACION, nitReceptor: '1234567' });

    expect(() => evaluarFueraDelLibro(alNit)).toThrow(FelAlNitDeLaEmpresaNoSeDesmarca);
  });

  it('sin FEL no puede traer autorización, y con FEL es obligatoria', () => {
    expect(() => evaluarFueraDelLibro(datos({ autorizacionFel: AUTORIZACION }))).toThrow(
      MotivoFueraDelLibroIncoherente,
    );
    expect(() => evaluarFueraDelLibro(datos({ motivo: 'fel_a_otro_nit' }))).toThrow(MotivoFueraDelLibroIncoherente);
  });

  describe('recibo FEL a la empresa', () => {
    const recibo = (cambios: Partial<DatosDeFueraDelLibro> = {}) =>
      datos({ motivo: 'recibo_fel', tipoDte: 'RECI', autorizacionFel: AUTORIZACION, ...cambios });

    it('un RECI al NIT de la empresa queda fuera del libro sin avisos', () => {
      expect(evaluarFueraDelLibro(recibo({ nitReceptor: '1234567' }))).toEqual({
        muestraEnReportesSat: false,
        avisos: [],
      });
    });

    it('sin NIT escrito se toma el de la empresa', () => {
      expect(evaluarFueraDelLibro(recibo()).muestraEnReportesSat).toBe(false);
    });

    it('un RDON avisa que la donación solo es deducible en el ISR sobre utilidades', () => {
      expect(evaluarFueraDelLibro(recibo({ tipoDte: 'RDON' })).avisos).toEqual([AVISO_DE_DONACION]);
      expect(AVISO_DE_DONACION).toMatch(/ISR sobre utilidades/);
    });

    it('un NIT receptor ajeno es un error', () => {
      expect(() => evaluarFueraDelLibro(recibo({ nitReceptor: '7654321' }))).toThrow(ReciboFelIncoherente);
    });

    it('exige la autorización FEL', () => {
      expect(() => evaluarFueraDelLibro(recibo({ autorizacionFel: null }))).toThrow(MotivoFueraDelLibroIncoherente);
    });

    it.each([
      ['una factura', 'factura', 'FACT'],
      ['un recibo sin código', 'recibo', null],
    ] as const)('no vale para %s', (_caso, tipo, tipoDte) => {
      expect(() => evaluarFueraDelLibro(recibo({ tipo, tipoDte }))).toThrow(ReciboFelIncoherente);
    });
  });
});
