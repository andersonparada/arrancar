import { describe, expect, it } from 'vitest';
import { compararConPendientes, type RetencionPendiente } from './retencion-parecida.js';

const antecedente = { retencionId: 'r1', tipoDelDocumento: 'factura', fechaDelDocumento: '2025-12-01', anulado: true };
const pendiente: RetencionPendiente = {
  regla: 'iva_pequeno_contribuyente',
  referencia: '5',
  montoCentavos: 50000,
  antecedente,
};
const nueva = {
  regla: 'iva_pequeno_contribuyente' as const,
  referencia: ' 5 ',
  montoCentavos: 40000,
  tipoDelDocumento: 'factura',
  fechaDelDocumento: '2025-11-01',
};
const comparar = (cambios: Partial<typeof nueva>, otra: Partial<RetencionPendiente> = {}) =>
  compararConPendientes({ ...nueva, ...cambios }, [{ ...pendiente, ...otra }], 'campo');

describe('una retención parecida a otra sin descontar', () => {
  it('se rechaza si estuvo en un saldo hoy anulado con igual referencia y tipo', () => {
    expect(() => comparar({})).toThrow('Ya está anotada y sin descontar');
  });

  it.each([
    { caso: 'otro tipo de documento', cambios: { tipoDelDocumento: 'nota_de_debito' }, otra: {} },
    { caso: 'el saldo sigue vigente', cambios: {}, otra: { antecedente: { ...antecedente, anulado: false } } },
    { caso: 'nunca se aplicó', cambios: {}, otra: { antecedente: null } },
    { caso: 'solo el monto', cambios: { referencia: '6', montoCentavos: 50000 }, otra: {} },
    { caso: 'solo tipo y fecha', cambios: { referencia: '6', fechaDelDocumento: '2025-12-01' }, otra: {} },
  ])('avisa y deja pasar: $caso', ({ cambios, otra }) => {
    expect(comparar(cambios, otra)).toEqual([
      'Este cliente ya tiene una retención parecida sin descontar (5, Q500.00). Si es la misma, elíjala en la lista.',
    ]);
  });

  it('nada en común, u otra regla, no avisa', () => {
    expect(comparar({ referencia: '6' })).toEqual([]);
    expect(comparar({}, { regla: 'iva_exportador' })).toEqual([]);
  });
});
