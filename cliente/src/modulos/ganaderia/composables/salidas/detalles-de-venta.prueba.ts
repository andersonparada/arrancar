import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import type { Compra } from '../../servicios/compras.api';
import { detallesDeCompra, detallesDeVenta, detallesDeVentaEnLista } from './detalles-de-salidas';

const venta = {
  fecha: '2026-03-01',
  cliente: 'Don Luis',
  cabezas: 1,
  estado: 'vigente',
  precioPorKg: '27.5578',
  precioTotal: '5000.00',
  moneda: 'GTQ',
} as unknown as Venta;

beforeEach(() => setActivePinia(createPinia()));

describe('la ficha de una venta de ganado', () => {
  it('muestra el total tal como se escribió y el precio en la unidad de la empresa', () => {
    const detalles = detallesDeVenta(venta, { mostrar: () => '', unidad: 'lb' }, null);
    const valor = (etiqueta: string) => detalles.find((detalle) => detalle.etiqueta === etiqueta)?.valor;
    expect(valor('Precio total')).toContain('5,000.00');
    expect(valor('Precio por libra')).toContain('12.50');
  });
});

describe('el documento ligado en la lista y la ficha', () => {
  const peso = { mostrar: () => '', unidad: 'lb' } as const;
  const ligada = {
    ...venta,
    documentoDeVentaId: 'd1',
    moduloDelDocumento: 'libro-de-ventas',
    documentoLigado: {
      numero: 'A-1001',
      fecha: '2027-01-01',
      cliente: 'Juan Morales',
      total: '600.00',
      moneda: 'GTQ',
      otroComprador: true,
      otroMonto: true,
    },
  } as Venta;

  it('dicen número, fecha, comprador y total, y la lista avisa lo que no coincide', () => {
    const detalles = detallesDeVentaEnLista(ligada, peso, null);
    const valor = (etiqueta: string) => detalles.find((detalle) => detalle.etiqueta === etiqueta)?.valor;
    expect(valor('Documento de la venta')).toContain('Factura A-1001, 01/01/2027, Juan Morales');
    expect(valor('Documento de la venta')).toContain('600.00');
    // A todo el ancho: en la tarjeta no se recorta.
    expect(detalles.find((detalle) => detalle.etiqueta === 'Documento de la venta')?.largo).toBe(true);
    expect(valor('Revise')).toContain('otra persona');
    expect(valor('Revise')).toContain('total');
    const enLaFicha = detallesDeVenta(ligada, peso, null).map((detalle) => detalle.etiqueta);
    expect(enLaFicha).not.toContain('Revise');
    // La ficha ya tiene su sección del documento: no se repite en los datos.
    expect(enLaFicha).not.toContain('Documento de la venta');
  });
});

describe('las listas de compras y ventas de lotes', () => {
  it('dicen «cabezas» cuando fue de lotes y «animales» cuando fue de animales con arete', () => {
    const peso = { mostrar: () => '', unidad: 'lb' } as const;
    const compra = { fecha: '2026-03-01', proveedor: 'Don Luis', cabezas: 12, estado: 'vigente' } as unknown as Compra;
    const etiquetas = (porLotes: boolean) => [
      detallesDeVenta({ ...venta, cabezas: 12, porLotes }, peso, null),
      detallesDeCompra({ ...compra, porLotes }, () => '', null),
    ];

    for (const detalles of etiquetas(true))
      expect(detalles).toContainEqual({ etiqueta: 'Cabezas', valor: '12 cabezas' });
    for (const detalles of etiquetas(false))
      expect(detalles).toContainEqual({ etiqueta: 'Animales', valor: '12 animales' });
  });
});
