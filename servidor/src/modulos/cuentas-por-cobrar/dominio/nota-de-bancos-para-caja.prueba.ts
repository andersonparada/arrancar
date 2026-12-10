import { describe, expect, it } from 'vitest';
import { NotaDeBancosNoSirve } from './errores-de-movimientos.js';
import { exigirNotaLigable, type NotaDeBancosParaLigar } from './nota-de-bancos-para-caja.js';

const libre: NotaDeBancosParaLigar = {
  tipo: 'credito',
  montoEnCentavos: 4000,
  saldoInicial: false,
  sinEfecto: false,
  esInverso: false,
  tieneOrigen: false,
  yaLigada: false,
  enQuetzales: true,
};

describe('la nota de Bancos que confirma un depósito de caja', () => {
  it('sirve un crédito vigente del mismo monto que nadie usa', () => {
    expect(() => exigirNotaLigable(libre, 4000)).not.toThrow();
  });

  it.each([
    ['no existe', null],
    ['es un débito', { ...libre, tipo: 'debito' as const }],
    ['es un cheque', { ...libre, tipo: 'cheque' as const }],
    ['es el inverso de otra', { ...libre, esInverso: true }],
    ['es saldo inicial', { ...libre, saldoInicial: true }],
    ['está anulada o revertida', { ...libre, sinEfecto: true }],
    ['viene de otro documento', { ...libre, tieneOrigen: true }],
    ['ya la usa otro cobro o depósito', { ...libre, yaLigada: true }],
    ['es de una cuenta en otra moneda', { ...libre, enQuetzales: false }],
    ['tiene otro monto', { ...libre, montoEnCentavos: 4001 }],
  ])('no sirve si %s', (_caso, nota) => {
    expect(() => exigirNotaLigable(nota, 4000)).toThrow(NotaDeBancosNoSirve);
  });
});
