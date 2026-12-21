import { describe, expect, it } from 'vitest';
import { conflictoAlAbonar, conflictoAlAnular } from './separacion-de-funciones-del-abono.js';

const YO = 'u-1';
const OTRA = 'u-2';

describe('conflictoAlAbonar', () => {
  it('hay conflicto si registró el descuento o pagó el anticipo', () => {
    expect(conflictoAlAbonar({ registradoPor: YO, pagadoPor: OTRA }, YO)?.codigo).toBe('abona_quien_registro_o_pago');
    expect(conflictoAlAbonar({ registradoPor: OTRA, pagadoPor: YO }, YO)?.codigo).toBe('abona_quien_registro_o_pago');
  });

  it('no hay conflicto si abona otra persona', () => {
    expect(conflictoAlAbonar({ registradoPor: OTRA, pagadoPor: OTRA }, YO)).toBeNull();
    expect(conflictoAlAbonar({ registradoPor: null, pagadoPor: null }, YO)).toBeNull();
  });
});

describe('conflictoAlAnular', () => {
  const abono = { tipo: 'abono', forma: 'efectivo', registradoPor: YO } as const;

  it('hay conflicto si quien anula registró el abono en efectivo', () => {
    expect(conflictoAlAnular(abono, YO)?.codigo).toBe('anula_quien_abono');
  });

  it('no hay conflicto si anula otra persona', () => {
    expect(conflictoAlAnular(abono, OTRA)).toBeNull();
  });

  it('el depósito con Bancos y el reintegro quedan fuera', () => {
    expect(conflictoAlAnular({ ...abono, forma: 'deposito' }, YO)).toBeNull();
    expect(conflictoAlAnular({ tipo: 'reintegro', forma: 'cheque', registradoPor: YO }, YO)).toBeNull();
  });
});
