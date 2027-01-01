import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { mesDeLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import { facturaVacia, type FacturaEnEdicion } from '../venta-con-factura/edicion-de-factura';
import { comoVentaPorLigar, datosDeSuFactura, faltaDeSuFactura, type MesEscogido } from './edicion-de-su-factura';

beforeEach(() => setActivePinia(createPinia()));

const venta = comoVentaPorLigar({ id: 'v1' }, '2027-01-20');
const escrita: FacturaEnEdicion = {
  ...facturaVacia('FACT'),
  ...{ serie: ' A ', numero: ' 123 ', autorizacion: '1f0e3dad-9996-4dd4-8e00-0123456789ab' },
  fechaDeEmision: '2027-01-20',
};
const escogido: MesEscogido = { mes: 'corresponde', motivo: '', hayQueElegir: false };
const mesesDe = (factura: FacturaEnEdicion) => mesDeLasVentas([venta], ['v1'], factura.fechaDeEmision);

const falta = (factura: FacturaEnEdicion, cambios: Partial<MesEscogido> = {}) =>
  faltaDeSuFactura(factura, venta, { meses: mesesDe(factura), escogido: { ...escogido, ...cambios } });

describe('registrar su factura', () => {
  it('dice lo primero que falta', () => {
    expect(falta(facturaVacia())).toBe('Escriba la fecha de emisión.');
    expect(falta({ ...escrita, numero: '' })).toBe('Escriba el número.');
    expect(falta({ ...escrita, autorizacion: 'abc' })).toContain('36 caracteres');
    expect(falta({ ...escrita, fechaDeEmision: '2027-01-19' })).toContain('no puede ser de antes');
    expect(falta(escrita)).toBeNull();
  });

  it('de un mes posterior pide el motivo si queda en el mes de la factura', () => {
    const febrero = { ...escrita, fechaDeEmision: '2027-02-02' };
    expect(falta(febrero)).toBeNull();
    expect(falta(febrero, { mes: '', hayQueElegir: true })).toBe('Elija el mes del IVA y del ISR.');
    expect(falta(febrero, { mes: 'factura' })).toContain('Escriba por qué');
  });

  it('manda solo los datos de la factura y, si se escogió, el mes', () => {
    const febrero = { ...escrita, fechaDeEmision: '2027-02-02' };
    const datos = datosDeSuFactura(febrero, {
      meses: mesesDe(febrero),
      escogido: { ...escogido, mes: 'factura', motivo: 'Ya declarado' },
    });
    expect(datos).toEqual({
      ...{ tipoDte: 'FACT', serie: 'A', numero: '123', autorizacion: escrita.autorizacion },
      ...{ fechaDeEmision: '2027-02-02', fechaDelImpuesto: '2027-02-01', motivoDelImpuesto: 'Ya declarado' },
    });
  });
});
