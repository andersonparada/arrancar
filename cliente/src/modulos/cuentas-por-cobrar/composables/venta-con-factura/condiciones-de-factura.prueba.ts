import { describe, expect, it } from 'vitest';
import { motivoSinCondicion } from './condiciones-de-factura';

describe('cuando no hay forma de pago que ofrecer', () => {
  it('la cambiaria dice que va al crédito y qué pedir, sin mandar a cambiar de caja', () => {
    const apagada = motivoSinCondicion({ cambiaria: true, creditoEncendido: false, puedeFiar: true });
    const sinPermiso = motivoSinCondicion({ cambiaria: true, creditoEncendido: true, puedeFiar: false });

    expect(apagada).toContain('se registra al crédito');
    expect(apagada).toContain('encienda la función Crédito.');
    expect(sinPermiso).toContain('el permiso de vender al crédito');
    expect(sinPermiso).not.toContain('función');
    expect(apagada + sinPermiso).not.toContain('otra caja');
  });

  it('en la venta directa con caja se puede además cambiar de caja', () => {
    const texto = motivoSinCondicion({ cambiaria: false, creditoEncendido: false, puedeFiar: false });

    expect(texto).toContain('encienda la función Crédito y le dé el permiso');
    expect(texto).toContain('otra caja');
  });
});
