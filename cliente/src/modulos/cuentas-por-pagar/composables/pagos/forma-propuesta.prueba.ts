import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ChequeraParaPagar, MediosDePago } from '../../servicios/tipos-de-pagos';
import { formaPropuesta } from './forma-propuesta';

const medios = (chequeras: Partial<ChequeraParaPagar>[]): MediosDePago => ({
  cuentas: [
    {
      cuentaBancariaId: 'c',
      nombre: 'Monetaria',
      bancoNombre: null,
      numero: '1',
      moneda: 'GTQ',
      saldoCentavos: 0,
      chequeras: chequeras as ChequeraParaPagar[],
    },
  ],
});
const FORMAS = ['cheque', 'nota_de_debito'] as const;

beforeEach(() => setActivePinia(createPinia()));

describe('forma con la que se abre el pago', () => {
  it('sin chequeras de las que girar propone transferencia o débito', () => {
    expect(formaPropuesta('cheque', medios([]), FORMAS)).toBe('nota_de_debito');
    expect(formaPropuesta('cheque', medios([{ siguienteNumero: null }]), FORMAS)).toBe('nota_de_debito');
  });

  it('con una chequera activa se queda en cheque', () => {
    expect(formaPropuesta('cheque', medios([{ siguienteNumero: 5 }]), FORMAS)).toBe('cheque');
  });

  it('no cambia a una forma que el usuario no puede usar', () => {
    expect(formaPropuesta('cheque', medios([]), ['cheque'])).toBe('cheque');
  });
});
