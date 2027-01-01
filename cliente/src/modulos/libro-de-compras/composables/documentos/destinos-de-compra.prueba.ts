import { describe, expect, it } from 'vitest';
import { hayDestinosDeCompra } from './destinos-de-compra';

const con = (...activos: string[]) => hayDestinosDeCompra((clave) => activos.includes(clave));

describe('destinos de una factura de compra', () => {
  it.each(['cuentas-por-pagar', 'caja-chica', 'cuentas-por-liquidar'])('basta con %s', (modulo) => {
    expect(con(modulo)).toBe(true);
  });

  it('sin ninguno no hay dónde registrarla', () => {
    expect(con('libro-de-compras', 'libro-de-ventas', 'activos-fijos')).toBe(false);
  });
});

describe('con «Compras ya pagadas»', () => {
  it('es por sí sola un destino, sin ningún otro módulo', () => {
    expect(hayDestinosDeCompra(() => false, true)).toBe(true);
  });
});
