import { describe, expect, it } from 'vitest';
import { DocumentosEnMemoria } from '../../pruebas/dobles-de-cartera.js';
import { elegirCargoDeLaRetencion, type CargoCandidato } from './cargo-de-la-retencion.js';

const candidato = (saldoCentavos: number, libreCentavos = saldoCentavos): CargoCandidato => ({
  documento: new DocumentosEnMemoria().sembrar({}),
  saldoCentavos,
  libreCentavos,
});

describe('de qué cargo se descuenta una retención', () => {
  it('con uno solo, ese: lo revisa después el saldo', () => {
    const unico = candidato(100, 0);

    expect(elegirCargoDeLaRetencion([unico], 500)).toBe(unico.documento);
  });

  it('el más antiguo donde quepa entera, contando lo que el cobro ya le pone', () => {
    const [primero, segundo, tercero] = [candidato(500, 100), candidato(180), candidato(900)];

    expect(elegirCargoDeLaRetencion([primero, segundo, tercero], 180)).toBe(segundo.documento);
    expect(elegirCargoDeLaRetencion([primero, segundo, tercero], 100)).toBe(primero.documento);
  });

  it('si cabe en la suma pero en ninguno, da la salida; si no cabe ni en la suma, el rechazo de siempre', () => {
    const cargos = [candidato(100), candidato(80)] as const;

    expect(() => elegirCargoDeLaRetencion(cargos, 180)).toThrow(
      'La retención de Q1.80 no cabe completa en ninguno de los cargos de esta factura.',
    );
    expect(() => elegirCargoDeLaRetencion(cargos, 181)).toThrow(
      expect.objectContaining({ codigo: 'retencion_excede_el_saldo' }),
    );
  });
});
