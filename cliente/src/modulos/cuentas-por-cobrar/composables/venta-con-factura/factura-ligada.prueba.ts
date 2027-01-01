import { describe, expect, it } from 'vitest';
import { facturaVacia, type FacturaEnEdicion } from './edicion-de-factura';
import { facturaDeVentasAnotadas, faltaParaElegirVentas } from './factura-ligada';

const factura = (): FacturaEnEdicion => ({
  ...facturaVacia(),
  tipoDte: 'FACT' as const,
  serie: ' A ',
  numero: '1',
  autorizacion: '12345678-1234-1234-1234-123456789012',
  fechaDeEmision: '2027-02-03',
  total: '1,112.00',
  localidadId: 'loc',
});

describe('la factura de ventas ya anotadas', () => {
  it('va sin renglones ni pago, con la respuesta', () => {
    const donde = { cajaId: 'c', clienteId: 'cli', claveDeIdempotencia: 'k', tipoConfirmado: false };
    const pedida = facturaDeVentasAnotadas(factura(), donde, { ventasAnotadas: ['v'] });
    expect(pedida).toMatchObject({ serie: 'A', total: '1112.00', lineas: [], pagos: [], ventasAnotadas: ['v'] });
  });

  it('pide los datos de la factura y la caja', () => {
    expect(faltaParaElegirVentas(factura(), 'c')).toBeNull();
    expect(faltaParaElegirVentas({ ...factura(), numero: '' }, 'c')).toBe('Escriba el número.');
    expect(faltaParaElegirVentas(factura(), null)).toBe('Elija la caja.');
  });
});
