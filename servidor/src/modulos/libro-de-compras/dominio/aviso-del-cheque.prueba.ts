import { describe, expect, it } from 'vitest';
import { avisoDelCheque } from './aviso-del-cheque.js';

const cheque = { tipo: 'cheque', beneficiario: 'Quebrada B', proveedor: 'Quebrada A', delMismoNombre: false };

describe('el cheque con que se paga una compra', () => {
  it('avisa si está a nombre de otro o sin beneficiario', () => {
    expect(avisoDelCheque(cheque)).toBe(
      'El cheque está a nombre de Quebrada B, no de Quebrada A. Revise que sea el correcto; si lo es, puede guardar.',
    );
    expect(avisoDelCheque({ ...cheque, beneficiario: null })).toContain('no tiene beneficiario anotado');
  });

  it('no dice nada del mismo nombre ni de una nota de débito', () => {
    expect(avisoDelCheque({ ...cheque, delMismoNombre: true })).toBeNull();
    expect(avisoDelCheque({ ...cheque, tipo: 'debito' })).toBeNull();
  });

  it('no pone dos puntos si el proveedor termina en «S.A.»', () => {
    const texto = avisoDelCheque({ ...cheque, proveedor: 'El Surco, S.A.' });

    expect(texto).toContain('no de El Surco, S.A. Revise');
  });
});
