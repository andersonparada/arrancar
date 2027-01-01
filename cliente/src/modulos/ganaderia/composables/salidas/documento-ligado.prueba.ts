import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisosDelLigado, resumenDelLigado } from './documento-ligado';
import { ligaCerrada, preguntaSiNoCoincide } from './edicion-de-liga';

beforeEach(() => setActivePinia(createPinia()));

const deOtro = { referencia: 'x', numero: 'F-503', fecha: '2027-02-05', cliente: 'Pedro Ruiz', delCliente: false };
const edicion = { ...ligaCerrada(), documentos: [{ ...deOtro, total: '1500.00', moneda: 'GTQ' }], elegido: 'x' };
const venta = { clienteId: null, cliente: 'Juan Morales', precioTotal: '6000.00', moneda: 'GTQ' };

describe('el documento que no coincide con la venta', () => {
  it('se pregunta antes de ligarlo, con quién y cuánto', () => {
    const pregunta = preguntaSiNoCoincide(edicion, venta);

    expect(pregunta).toContain('Esta factura es de Pedro Ruiz por');
    expect(pregunta).toContain('La venta es a Juan Morales por');
    expect(pregunta).toContain('¿Es la correcta?');
  });

  it('si coinciden no se pregunta nada', () => {
    const suya = { ...venta, cliente: 'Pedro Ruiz', precioTotal: '1500' };

    expect(preguntaSiNoCoincide(edicion, suya)).toBeNull();
  });

  it('el mismo número en otra moneda también se pregunta', () => {
    const enDolares = { ...venta, cliente: 'Pedro Ruiz', precioTotal: '1500', moneda: 'USD' };

    expect(preguntaSiNoCoincide(edicion, enDolares)).toContain('¿Es la correcta?');
  });

  it('la ficha dice cuál es y en qué no coincide', () => {
    const ligado = { ...deOtro, total: '1500.00', moneda: 'GTQ', otroComprador: true, otroMonto: false };
    const ficha = { moduloDelDocumento: 'libro-de-ventas' as const, documentoLigado: ligado };

    expect(resumenDelLigado(ficha)).toContain('Factura F-503');
    expect(resumenDelLigado(ficha)).toContain('Pedro Ruiz');
    expect(avisosDelLigado(ficha)).toEqual(['El documento está a nombre de otra persona que la venta.']);
  });
});
