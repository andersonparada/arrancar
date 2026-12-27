import { describe, expect, it } from 'vitest';
import { datosDeVenta, erroresDeVenta, resumenDeVenta, ventaNueva } from './edicion-de-venta';

const PESO = { enKilos: (texto: string) => Number(texto), unidad: 'kg' } as const;
const animal = { id: 'a1' } as never;

describe('edición de la venta', () => {
  it('pide animales y comprador', () => {
    const errores = erroresDeVenta(ventaNueva('2026-01-01'), PESO);
    expect(errores.animalIds).toBeDefined();
    expect(errores.clienteId).toBeDefined();
  });
  it('valida los precios y el forzado pedido', () => {
    const base = { ...ventaNueva('2026-01-01'), animales: [animal], cliente: 'Don Pedro' };
    expect(erroresDeVenta({ ...base, precioTotal: '12.345' }, PESO).precioTotal).toBeDefined();
    expect(erroresDeVenta({ ...base, pideForzar: true }, PESO).motivo).toBeDefined();
    expect(erroresDeVenta(base, PESO)).toEqual({});
  });
  it('manda el comprador por nombre solo si no es un tercero', () => {
    const base = { ...ventaNueva('2026-01-01'), animales: [animal], cliente: 'Don Pedro' };
    expect(datosDeVenta(base, PESO)?.cliente).toBe('Don Pedro');
    expect(datosDeVenta({ ...base, clienteId: 't1' }, PESO)?.cliente).toBeNull();
  });
  it('el precio por libra se manda por kilo y el total no cambia', () => {
    const base = { ...ventaNueva('2026-01-01'), animales: [animal], cliente: 'Don Pedro' };
    const escrita = { ...base, precioPorUnidad: '12.50', precioTotal: '10625.00' };
    const datos = datosDeVenta(escrita, { ...PESO, unidad: 'lb' });
    expect(datos).toMatchObject({ precioPorKg: '27.5578', precioTotal: '10625.00' });
    expect(erroresDeVenta({ ...base, precioPorUnidad: 'x' }, { ...PESO, unidad: 'lb' }).precioPorUnidad).toContain(
      'por libra',
    );
  });
  it('el resumen avisa del documento', () => {
    expect(resumenDeVenta({ ...ventaNueva(), animales: [animal] }, 'Ana')).toContain('1 animal a Ana');
  });
});
