import { describe, expect, it } from 'vitest';
import { huellaDeLaDevolucion } from './huella.js';

const pedido = { ventaId: 'v', claveDeIdempotencia: 'c', motivo: 'm', lineas: [{ lineaId: 'l', cantidad: '1' }] };
const autorizado = { totalCentavos: 1_000, entregadoCentavos: 1_000, medioId: 'efectivo' };

describe('la huella que liga la autorización a una devolución', () => {
  it('cambia si después se declara cobrado el cheque', () => {
    const sinConfirmar = huellaDeLaDevolucion(pedido, autorizado);

    expect(huellaDeLaDevolucion({ ...pedido, chequeConfirmado: false }, autorizado)).toBe(sinConfirmar);
    expect(huellaDeLaDevolucion({ ...pedido, chequeConfirmado: true }, autorizado)).not.toBe(sinConfirmar);
  });
});
