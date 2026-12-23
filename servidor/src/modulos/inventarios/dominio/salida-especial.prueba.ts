import { describe, expect, it } from 'vitest';
import { DocumentoInvalido } from './errores-de-kardex.js';
import type { RenglonDePlan } from './plan-de-documento.js';
import { avisosDeSalidaEspecial, felValida, planDeSalidaEspecial } from './salida-especial.js';

const renglon: RenglonDePlan = {
  articuloId: 'a1',
  loteId: null,
  cantidad: 100_000n,
  cantidadEscrita: 100_000n,
  unidadEscritaId: 'lb',
  costoTotal: 999n,
};

const escrita = (cambios: Partial<Parameters<typeof planDeSalidaEspecial>[0]> = {}) => ({
  fecha: '2026-09-02',
  bodegaId: 'b1',
  causa: 'retiro_del_dueno' as const,
  soporte: 'Autorización del gerente',
  entregadoA: null,
  observaciones: null,
  requiereFactura: true,
  renglones: [renglon],
  ...cambios,
});

const AUTORIZACION = '3F2504E0-4F89-41D3-9A0C-0305E82C3301';

describe('planDeSalidaEspecial', () => {
  it('arma un documento de la clase salida_especial con su causa, soporte y marca de factura', () => {
    const plan = planDeSalidaEspecial(escrita());

    expect(plan).toMatchObject({
      clase: 'salida_especial',
      causa: 'retiro_del_dueno',
      destino: null,
      soporte: 'Autorización del gerente',
      requiereFactura: true,
      bodegaId: 'b1',
    });
  });

  it('deja el costo en cero: lo calcula el método de costeo', () => {
    expect(planDeSalidaEspecial(escrita()).renglones[0]!.costoTotal).toBe(0n);
  });

  it('exige el soporte, una causa conocida y al menos un renglón', () => {
    expect(() => planDeSalidaEspecial(escrita({ soporte: '  ' }))).toThrow(DocumentoInvalido);
    expect(() => planDeSalidaEspecial(escrita({ causa: 'venta' as never }))).toThrow(DocumentoInvalido);
    expect(() => planDeSalidaEspecial(escrita({ renglones: [] }))).toThrow(DocumentoInvalido);
  });
});

describe('felValida', () => {
  it('sin número ni autorización no anota nada', () => {
    expect(felValida(null, null, null)).toBeNull();
    expect(felValida('  ', '', '  ')).toBeNull();
  });

  it('anota número y autorización (UUID) con su serie opcional', () => {
    expect(felValida('A', '123', AUTORIZACION)).toEqual({
      serieFel: 'A',
      numeroFel: '123',
      autorizacionFel: AUTORIZACION.toLowerCase(),
    });
  });

  it('rechaza la FEL a medias o con una autorización que no es un UUID', () => {
    expect(() => felValida(null, '123', null)).toThrow(DocumentoInvalido);
    expect(() => felValida(null, null, AUTORIZACION)).toThrow(DocumentoInvalido);
    expect(() => felValida(null, '123', 'no-es-uuid')).toThrow(DocumentoInvalido);
  });
});

describe('avisosDeSalidaEspecial', () => {
  it('el retiro avisa el IVA con el costo mínimo de la base', () => {
    const avisos = avisosDeSalidaEspecial({ causa: 'retiro_del_dueno', costoTotal: '250.00' });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('Ley del IVA art. 3 nums. 6 y 9');
    expect(avisos[0]).toContain('Q 250.00');
  });

  it('sin permiso de costos el aviso no dice el monto', () => {
    const avisos = avisosDeSalidaEspecial({ causa: 'retiro_del_dueno', costoTotal: null });

    expect(avisos[0]).toContain('con base no menor que el costo y anote');
    expect(avisos[0]).not.toContain('Q ');
  });

  it('la donación avisa de la posible exención sin nombrar la norma (V-7)', () => {
    const avisos = avisosDeSalidaEspecial({ causa: 'donacion', costoTotal: '10.00' });

    expect(avisos).toHaveLength(2);
    expect(avisos[1]).toBe(
      'Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.',
    );
  });

  it('la muestra sigue requiriendo factura, como la donación entre vivos (V-7)', () => {
    const avisos = avisosDeSalidaEspecial({ causa: 'muestra', costoTotal: '10.00' });

    expect(avisos[0]).toBe('La muestra se entrega gratis, pero se trata como una donación: también requiere factura.');
  });
});
