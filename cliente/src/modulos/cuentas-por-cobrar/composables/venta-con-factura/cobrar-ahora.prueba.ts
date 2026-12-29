import { describe, expect, it } from 'vitest';
import { aplicadoDelDocumento, documentoDeLaRuta, rutaDeCobrarAhora } from './cobrar-ahora';

const factura = { serie: 'A', numero: '12' };

describe('«Cobrar ahora»', () => {
  it('lleva a «Cobrar» con el cliente y el documento de una factura al crédito', () => {
    expect(rutaDeCobrarAhora({ condicion: 'credito', clienteId: 'c1', factura })).toEqual({
      name: 'cuentas-por-cobrar.cobros.nuevo',
      query: { clienteId: 'c1', serie: 'A', numero: '12' },
    });
  });

  it('no se ofrece en una venta pagada, anulada ni sin cliente', () => {
    expect(rutaDeCobrarAhora({ condicion: 'contado', clienteId: 'c1', factura })).toBeNull();
    expect(rutaDeCobrarAhora({ condicion: 'credito', clienteId: null, factura })).toBeNull();
    expect(rutaDeCobrarAhora({ condicion: 'credito', estado: 'anulada', clienteId: 'c1', factura })).toBeNull();
  });

  it('marca el saldo del documento pedido y deja los demás', () => {
    const cargos = [
      { id: 'uno', serie: 'A', numero: '11', saldo: '50.00' },
      { id: 'dos', serie: 'a', numero: '12', saldo: '75.00' },
    ];

    expect(aplicadoDelDocumento(cargos, documentoDeLaRuta(factura)!)).toEqual({ dos: '75.00' });
    expect(documentoDeLaRuta({ clienteId: 'c1' })).toBeNull();
  });
});
