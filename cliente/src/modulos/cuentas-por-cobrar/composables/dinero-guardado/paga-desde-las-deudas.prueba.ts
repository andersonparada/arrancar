import { describe, expect, it } from 'vitest';
import { ayudaDelDineroGuardado, AYUDA_DEL_DINERO_GUARDADO } from '../../textos-de-dinero-guardado';

describe('la ayuda de «Dinero guardado» con las compras anotadas en el libro', () => {
  it('no manda a pagar desde las deudas con proveedores', () => {
    const preguntas = ayudaDelDineroGuardado(true).preguntas ?? [];
    expect(preguntas.some((p) => p.requiereModulo === 'cuentas-por-pagar')).toBe(false);
    expect(preguntas[0]?.respuesta).toContain('la salida queda anotada sola');
    expect(preguntas[0]?.respuesta).not.toContain('«Otra cosa»');
  });

  it('sin ellas queda como estaba', () => {
    expect(ayudaDelDineroGuardado(false)).toBe(AYUDA_DEL_DINERO_GUARDADO);
  });
});
