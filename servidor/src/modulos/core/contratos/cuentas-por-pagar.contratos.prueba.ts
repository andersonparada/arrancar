import { describe, expect, expectTypeOf, it } from 'vitest';
import type { OrigenDeDocumento } from '../../cuentas-por-pagar/dominio/tipos-de-documento.js';
import { ORIGENES_DE_DOCUMENTO_EN_CONTRATO, type OrigenDeDocumentoEnContrato } from './cuentas-por-pagar.contratos.js';
import type { EventosDominio } from '../eventos/bus-eventos.js';

describe('orígenes de documento en el contrato de Cuentas por pagar', () => {
  it('incluyen el cheque de apertura anulado', () => {
    expect(ORIGENES_DE_DOCUMENTO_EN_CONTRATO).toContain('cheque_de_apertura_anulado');
  });

  it('coinciden con los del dominio y los eventos los usan', () => {
    expectTypeOf<OrigenDeDocumento>().toEqualTypeOf<OrigenDeDocumentoEnContrato>();
    expectTypeOf<
      EventosDominio['cuentas-por-pagar.documento_autorizado']['origen']
    >().toEqualTypeOf<OrigenDeDocumentoEnContrato>();
    expectTypeOf<
      EventosDominio['cuentas-por-pagar.documento_desautorizado']['origen']
    >().toEqualTypeOf<OrigenDeDocumentoEnContrato>();
    expectTypeOf<
      EventosDominio['cuentas-por-pagar.documento_anulado']['origen']
    >().toEqualTypeOf<OrigenDeDocumentoEnContrato>();
  });
});
