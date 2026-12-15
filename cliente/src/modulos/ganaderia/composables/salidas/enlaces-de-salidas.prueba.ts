import { describe, expect, it } from 'vitest';
import { enlaceDelDocumentoDeVenta } from './enlaces-de-salidas';

describe('enlace del documento de una venta', () => {
  it('en Ventas y cobros lleva a la ficha de la venta con el permiso de ver ventas', () => {
    expect(enlaceDelDocumentoDeVenta('cuentas-por-cobrar', 'v1')).toEqual({
      destino: { name: 'cuentas-por-cobrar.venta', params: { ventaId: 'v1' } },
      permiso: 'cuentas-por-cobrar.ventas.ver',
    });
  });
  it('en el Libro de ventas lleva a la ficha del documento', () => {
    expect(enlaceDelDocumentoDeVenta('libro-de-ventas', 'd1')).toEqual({
      destino: { name: 'libro-de-ventas.documentos.ficha', params: { documentoId: 'd1' } },
      permiso: 'libro-de-ventas.documentos.ver',
    });
  });
});
