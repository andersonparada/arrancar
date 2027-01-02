import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { facturaVacia, type FacturaEnEdicion } from './edicion-de-factura';
import { facturaDeVentasAnotadas, faltaParaElegirVentas, resumenDeLasElegidas } from './factura-ligada';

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

describe('el resumen antes de registrar las ventas elegidas', () => {
  beforeEach(() => setActivePinia(createPinia()));
  const venta = (ventaId: string) => ({
    ...{ ventaId, numero: ventaId, fecha: '2027-01-05', totalCentavos: 5600 },
    ...{ condicion: 'contado' as const, motivo: null },
  });
  const halladas = { ventas: [venta('CV-1'), venta('CV-2'), venta('CV-3')], enOtraCaja: 0, delDia: null };

  it('dice la factura, el cliente, las ventas, la suma y que no se vuelve a cobrar', () => {
    const elegidas = { respuesta: { ventasAnotadas: ['CV-1', 'CV-2'] }, halladas, ids: ['CV-1', 'CV-2'] };

    const resumen = resumenDeLasElegidas(factura(), 'Herrería', elegidas);

    expect(resumen).toContain('factura A-1 de Herrería por');
    expect(resumen).toContain('las ventas n.º CV-1 y CV-2');
    expect(resumen).toContain('112.00');
    expect(resumen).toContain('No se vuelve a vender, cobrar ni sacar de bodega');
    expect(resumen).not.toContain('IVA');
  });

  it('con el mes del impuesto elegido, lo dice', () => {
    const respuesta = { ventasAnotadas: ['CV-1'], fechaDelImpuesto: '2027-01-01' };

    const resumen = resumenDeLasElegidas(factura(), 'Herrería', { respuesta, halladas, ids: ['CV-1'] });

    expect(resumen).toContain('la venta n.º CV-1.');
    expect(resumen).toContain('El IVA y el ISR quedan en');
  });
});
