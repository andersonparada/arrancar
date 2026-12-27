import { describe, expect, it } from 'vitest';
import { huellaDeLaDevolucion } from './huella.js';

const pedido = { ventaId: 'v', claveDeIdempotencia: 'c', motivo: 'm', lineas: [{ lineaId: 'l', cantidad: '1' }] };
const reparto = { aLaDeudaCentavos: 0, entregadoCentavos: 1_000, aFavorCentavos: 0 };
const autorizado = { totalCentavos: 1_000, reparto, medioId: 'efectivo' };

describe('la huella que liga la autorización a una devolución', () => {
  it('cambia si después se declara cobrado el cheque', () => {
    const sinConfirmar = huellaDeLaDevolucion(pedido, autorizado);

    expect(huellaDeLaDevolucion({ ...pedido, chequeConfirmado: false }, autorizado)).toBe(sinConfirmar);
    expect(huellaDeLaDevolucion({ ...pedido, chequeConfirmado: true }, autorizado)).not.toBe(sinConfirmar);
  });

  it('cambia si después lo recibe otra persona o cambia la referencia', () => {
    const paraJuan = huellaDeLaDevolucion({ ...pedido, recibidoPor: 'Juan' }, autorizado);

    expect(huellaDeLaDevolucion({ ...pedido, recibidoPor: ' Juan ' }, autorizado)).toBe(paraJuan);
    expect(huellaDeLaDevolucion({ ...pedido, recibidoPor: 'Pedro' }, autorizado)).not.toBe(paraJuan);
    expect(huellaDeLaDevolucion({ ...pedido, recibidoPor: 'Juan', referencia: '9' }, autorizado)).not.toBe(paraJuan);
  });

  it('cambia si lo que bajaba la deuda termina a favor del cliente', () => {
    const conDeuda = { ...autorizado, reparto: { aLaDeudaCentavos: 1_000, entregadoCentavos: 0, aFavorCentavos: 0 } };
    const aFavor = { ...autorizado, reparto: { aLaDeudaCentavos: 0, entregadoCentavos: 0, aFavorCentavos: 1_000 } };

    expect(huellaDeLaDevolucion(pedido, aFavor)).not.toBe(huellaDeLaDevolucion(pedido, conDeuda));
  });
});
