import { describe, expect, it } from 'vitest';
import type { LineaLeida, PrecioEscritoLeido } from './filas-leidas.js';
import { preciosEscritos } from './precios-escritos.js';

function linea(precioEscrito: Partial<PrecioEscritoLeido> | null, datos: Partial<LineaLeida> = {}): LineaLeida {
  return {
    ventaId: 'v1',
    fecha: '2026-12-27',
    fechaDeAnulacion: null,
    numero: 'CV-1',
    clase: 'control',
    caja: 'Caja',
    producto: 'Cerdo en pie',
    tipo: 'bien',
    estadoDeDescarga: 'no_aplica',
    cantidad: '2.0000',
    totalCentavos: 0,
    ingresoSinIvaCentavos: 0,
    descuentoCentavos: 0,
    descuentoDadoPor: null,
    costoCentavos: null,
    vendedor: 'Ana',
    precioEscrito: precioEscrito && {
      cliente: 'Comprador',
      cantidad: '2.0000',
      precioNormalCentavos: 10_000,
      precioCentavos: 10_000,
      diferenciaCentavos: 0,
      autorizadaPor: null,
      ...precioEscrito,
    },
    ...datos,
  };
}

const total = (lineas: LineaLeida[], clave: string) =>
  preciosEscritos(lineas, true).totales.find((t) => t.clave === clave)?.valor;

describe('precios escritos al vender', () => {
  const rebaja = linea({ precioCentavos: 9_000, diferenciaCentavos: -2_000 });
  const alza = linea({ precioCentavos: 10_500, diferenciaCentavos: 1_000 });
  const sinNormal = linea({ precioNormalCentavos: 0, precioCentavos: 5_000, diferenciaCentavos: 10_000 });

  it('sin precios escritos no agrega nada al reporte', () => {
    expect(preciosEscritos([linea(null)], true)).toEqual({ totales: [], secciones: [] });
  });

  it('una rebaja y un alza no se compensan', () => {
    expect(total([rebaja, alza], 'rebajasDePrecio')).toBe('20.00');
    expect(total([rebaja, alza], 'alzasDePrecio')).toBe('10.00');
    expect(total([rebaja, alza], 'sinPrecioNormal')).toBeUndefined();
  });

  it('un producto sin precio normal va aparte y no infla las alzas, tampoco por vendedor', () => {
    const lineas = [alza, sinNormal];

    expect(total(lineas, 'alzasDePrecio')).toBe('10.00');
    expect(total(lineas, 'sinPrecioNormal')).toBe('100.00');
    const [, porVendedor] = preciosEscritos(lineas, true).secciones;
    expect(porVendedor?.filas).toEqual([{ vendedor: 'Ana', rebajas: '0.00', alzas: '10.00' }]);
  });

  it('la cantidad se lee sin ceros de sobra', () => {
    const lineas = [rebaja, linea({ diferenciaCentavos: 100, cantidad: '2.5000' })];
    const [detalle] = preciosEscritos(lineas, true).secciones;
    expect(detalle?.filas.map((fila) => fila.cantidad)).toEqual(['2', '2.5']);
  });

  it('sobre el menor de un precio pactado no es alza, y debajo sí es rebaja', () => {
    const sobre = linea({ pactado: true, precioCentavos: 10_500, diferenciaCentavos: 1_000 });
    const bajo = linea({ pactado: true, precioCentavos: 9_000, diferenciaCentavos: -2_000 });

    expect(total([sobre, bajo], 'alzasDePrecio')).toBe('0.00');
    expect(total([sobre, bajo], 'rebajasDePrecio')).toBe('20.00');
  });

  it('sin precio de comparación lo dice y no pone diferencia', () => {
    const [detalle] = preciosEscritos([sinNormal], true).secciones;

    expect(detalle?.filas[0]).toMatchObject({ comparacion: 'Sin precio de comparación', diferencia: null });
  });

  it('la cantidad no es dinero', () => {
    const [detalle] = preciosEscritos([rebaja], true).secciones;
    expect(detalle?.columnas.find((c) => c.clave === 'cantidad')?.tipo).toBe('texto');
  });
});
