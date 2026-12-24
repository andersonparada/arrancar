import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import type { RetencionNuevaEditada } from './edicion-de-cobro';
import { avisoDeRetencionParecida } from './retencion-parecida';

const cargo = { id: 'c1', documentoId: null, tipo: 'factura', serie: null, numero: '5', fechaEmision: '2025-11-01' };
const pendiente = {
  id: 'r1',
  regla: 'iva_pequeno_contribuyente',
  referenciaDeSaldoInicial: '5',
  monto: '500.00',
  antecedente: { tipoDelDocumento: 'factura', fechaDelDocumento: '2025-12-01', anulado: true },
};
const nueva = { cargoId: 'c1', regla: 'iva_pequeno_contribuyente', monto: '400' } as RetencionNuevaEditada;

const avisar = (deCargo: object = {}, deLaPendiente: object = {}) =>
  avisoDeRetencionParecida(nueva, {
    cargos: [{ ...cargo, ...deCargo } as CargoParaCobrar],
    disponibles: [{ ...pendiente, ...deLaPendiente } as RetencionPorDescontar],
  });

beforeEach(() => setActivePinia(createPinia()));

describe('la retención parecida a una sin descontar', () => {
  it('es grave si es la misma de un saldo corregido', () => {
    expect(avisar()?.grave).toBe(true);
  });

  it('solo avisa con otro tipo de documento, o si el saldo sigue vigente', () => {
    expect(avisar({ tipo: 'nota_de_debito' })).toMatchObject({ grave: false });
    expect(avisar({}, { antecedente: undefined })?.texto).toContain('(5, Q');
  });

  it('no dice nada sin nada en común ni sobre un documento del libro', () => {
    expect(avisar({ numero: '6' })).toBeNull();
    expect(avisar({ documentoId: 'd1' })).toBeNull();
  });
});
