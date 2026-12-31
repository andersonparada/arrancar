import { describe, expect, it } from 'vitest';
import { exigirCorreccionCompatible, pendienteDe, cerradaAlCerrar } from './lo-recibido.js';
import { emparejarLineas, entraABodega, precioDeLoRecibido, type LineaPorRecibir } from './recepcion.js';

const linea: LineaPorRecibir = {
  id: 'urea',
  articuloId: 'a',
  unidadId: 'qq',
  destinoDelCosto: 'inventario',
  cantidad: '40',
  precioUnitario: '280',
  montoEstimado: null,
  precioConIva: true,
  exento: false,
  combustible: null,
};
const recibida = (cantidad: string, lineaDeOrdenId = 'urea') => ({ lineaDeOrdenId, cantidad, cantidadRechazada: '0' });

describe('recibir', () => {
  it('cada cosa una vez, de la orden y en cantidad positiva; de más sí se puede', () => {
    expect(emparejarLineas([linea], [recibida('41')])).toHaveLength(1);
    expect(() => emparejarLineas([linea], [])).toThrow('al menos');
    expect(() => emparejarLineas([linea], [recibida('1'), recibida('2')])).toThrow('ya no está');
    expect(() => emparejarLineas([linea], [recibida('1', 'otra')])).toThrow('ya no está');
    expect(() => emparejarLineas([linea], [recibida('0')])).toThrow('mayor que cero');
  });

  it('a la bodega solo entra un producto pedido para bodega', () => {
    expect(entraABodega(linea)).toBe(true);
    expect(entraABodega({ ...linea, articuloId: null })).toBe(false);
    expect(entraABodega({ ...linea, destinoDelCosto: 'gasto' })).toBe(false);
  });

  it('el precio es el pactado por lo que llegó, o la parte de lo calculado', () => {
    expect(precioDeLoRecibido(linea, '25')).toMatchObject({ monto: '7000.00', precioConIva: true });
    const estimada = { ...linea, precioUnitario: null, montoEstimado: '100' };
    expect(precioDeLoRecibido(estimada, '10')?.monto).toBe('25.00');
    expect(precioDeLoRecibido({ ...estimada, montoEstimado: null }, '10')).toBeNull();
  });

  it('los galones se reparten con la cantidad', () => {
    const diesel = { ...linea, combustible: { combustibleId: 'd', galones: '40.000' } };

    expect(precioDeLoRecibido(diesel, '10')?.combustible).toEqual({ combustibleId: 'd', galones: '10.0000' });
  });
});

const guardada = {
  ...{ id: 'urea', cantidad: '40', cantidadCerrada: '0', recibida: '25' },
  ...{ articuloId: 'a', unidadId: 'qq', tipo: 'bien', destinoDelCosto: 'inventario' },
};
const corregir = (cambios: Record<string, unknown> = {}, encabezado: Record<string, unknown> = {}) =>
  exigirCorreccionCompatible({
    anterior: { proveedorId: 'p', moneda: 'GTQ', lineas: [guardada] },
    nueva: { proveedorId: 'p', moneda: 'GTQ', ...encabezado, lineas: [{ ...guardada, ...cambios }] },
    recepciones: { lineas: new Set(['urea']), vigentes: true },
  });

describe('lo que falta y lo que una corrección no cambia', () => {
  it('lo pendiente nunca es negativo y cerrar lo suma a lo ya cerrado', () => {
    expect(pendienteDe(guardada)).toBe(150_000n);
    expect(pendienteDe({ ...guardada, recibida: '41' })).toBe(0n);
    expect(cerradaAlCerrar({ ...guardada, cantidadCerrada: '5' })).toBe('15.0000');
  });

  it('no baja de lo que ya llegó', () => {
    expect(() => corregir({ cantidad: '25' })).not.toThrow();
    expect(() => corregir({ cantidad: '24.9999' })).toThrow('menos de lo que ya llegó');
  });

  it('no cambia de proveedor, de moneda, de cosa ni la quita', () => {
    expect(() => corregir({}, { proveedorId: 'otro' })).toThrow('proveedor');
    expect(() => corregir({}, { moneda: 'USD' })).toThrow('moneda');
    expect(() => corregir({ unidadId: 'lb' })).toThrow('unidad');
    expect(() => corregir({ id: null })).toThrow('quitar');
    expect(() => corregir({ id: 'ajena' })).toThrow('no son de esta orden');
  });
});
