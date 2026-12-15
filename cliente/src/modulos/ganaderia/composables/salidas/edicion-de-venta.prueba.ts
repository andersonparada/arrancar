import { describe, expect, it } from 'vitest';
import { datosDeVenta, erroresDeVenta, resumenDeVenta, ventaNueva } from './edicion-de-venta';

const enKilos = (texto: string) => Number(texto);
const animal = { id: 'a1' } as never;

describe('edición de la venta', () => {
  it('pide animales y comprador', () => {
    const errores = erroresDeVenta(ventaNueva('2026-01-01'), enKilos);
    expect(errores.animalIds).toBeDefined();
    expect(errores.clienteId).toBeDefined();
  });
  it('valida los precios y el forzado pedido', () => {
    const base = { ...ventaNueva('2026-01-01'), animales: [animal], cliente: 'Don Pedro' };
    expect(erroresDeVenta({ ...base, precioTotal: '12.345' }, enKilos).precioTotal).toBeDefined();
    expect(erroresDeVenta({ ...base, pideForzar: true }, enKilos).motivo).toBeDefined();
    expect(erroresDeVenta(base, enKilos)).toEqual({});
  });
  it('manda el comprador por nombre solo si no es un tercero', () => {
    const base = { ...ventaNueva('2026-01-01'), animales: [animal], cliente: 'Don Pedro' };
    expect(datosDeVenta(base, enKilos)?.cliente).toBe('Don Pedro');
    expect(datosDeVenta({ ...base, clienteId: 't1' }, enKilos)?.cliente).toBeNull();
  });
  it('el resumen avisa del documento', () => {
    expect(resumenDeVenta({ ...ventaNueva(), animales: [animal] }, 'Ana')).toContain('1 animal a Ana');
  });
});
