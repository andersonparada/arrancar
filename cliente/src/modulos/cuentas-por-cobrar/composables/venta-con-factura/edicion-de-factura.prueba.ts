import { describe, expect, it } from 'vitest';
import { totalesDelCarrito } from '../edicion-de-venta';
import type { VentaPedida } from '../../servicios/ventas.api';
import {
  comoCarrito,
  cuadreDeLaFactura,
  errorDeAutorizacion,
  facturaVacia,
  lineaVacia,
  montoQueSigueAlTotal,
  problemaDeLaFactura,
  renglonesQueDescargan,
  resumenDelRegistro,
  ventaConFactura,
  type FacturaEnEdicion,
  type LineaEnFactura,
} from './edicion-de-factura';

const AUTORIZACION = '1a2b3c4d-1111-4222-8333-444455556666';
const factura = (cambio: Partial<FacturaEnEdicion> = {}): FacturaEnEdicion => ({
  ...facturaVacia('FACT'),
  serie: 'A',
  numero: '123',
  autorizacion: AUTORIZACION,
  fechaDeEmision: '2026-12-25',
  total: '11,200.00',
  localidadId: 'loc',
  ...cambio,
});
const linea: LineaEnFactura = { ...lineaVacia(1), productoId: 'p', cantidad: '100', precio: '112' };
const revisar = (cambio: Partial<FacturaEnEdicion> = {}, lineas = [linea], conCliente = true) =>
  problemaDeLaFactura({
    factura: factura(cambio),
    lineas,
    carrito: lineas.map((cada) => comoCarrito(cada, 'Maíz')),
    conCliente,
  });

describe('el total impreso contra los renglones', () => {
  it('cuadra al centavo, con miles y descuento en quetzales', () => {
    const totales = totalesDelCarrito([comoCarrito({ ...linea, descuento: '0.01' }, 'Maíz')]);

    expect(cuadreDeLaFactura('11,199.99', totales)).toEqual({ cuadra: true, diferencia: 0 });
    expect(cuadreDeLaFactura('11,200.00', totales)).toEqual({ cuadra: false, diferencia: 1 });
    expect(cuadreDeLaFactura('', totales)).toEqual({ cuadra: false, diferencia: null });
  });
});

describe('lo que falta antes de registrar', () => {
  it('completa y cuadrada no falta nada', () => {
    expect(revisar()).toBeNull();
  });

  it('dice qué escribir, en el orden de la pantalla', () => {
    expect(revisar({ serie: ' ' })).toBe('Escriba la serie.');
    expect(revisar({ autorizacion: '123' })).toContain('36 caracteres');
    expect(revisar({}, [linea], false)).toBe('Elija el cliente de la factura.');
    expect(revisar({}, [lineaVacia(1)])).toBe('Elija el producto de cada renglón.');
    expect(revisar({}, [{ ...linea, precio: '' }])).toBe('Escriba el precio de «Maíz».');
    expect(revisar({ total: '11,000.00' })).toContain('no suman el total');
  });

  it('la cambiaria no es de contado', () => {
    expect(revisar({ tipoDte: 'FCAM' })).toContain('crédito o mixta');
    expect(revisar({ tipoDte: 'FCAM', condicion: 'credito' })).toBeNull();
    for (const tipoDte of ['FCAP', 'FCRP', 'FCPC'] as const) {
      expect(revisar({ tipoDte })).toContain('crédito o mixta');
    }
    expect(revisar({ tipoDte: '' })).toBe('Escriba el tipo que trae impreso la factura.');
  });

  it('la autorización pegada con espacios a los lados sirve', () => {
    expect(errorDeAutorizacion(`  ${AUTORIZACION.toUpperCase()} `)).toBeNull();
    expect(errorDeAutorizacion('')).toBeNull();
  });

  it('acepta la de cualquier certificador y no deja pasar la que está incompleta', () => {
    expect(errorDeAutorizacion('1a2b3c4d-1111-2222-3333-444455556666')).toBeNull();
    expect(errorDeAutorizacion('1a2b3c4d-1111-9222-3333-44445555666')).toContain('36 caracteres');
    expect(errorDeAutorizacion('1a2b3c4d-1111-g222-3333-444455556666')).toContain('36 caracteres');
  });
});

describe('lo que se manda', () => {
  it('lleva la factura sin separador de miles y el precio de cada renglón', () => {
    const venta: VentaPedida = {
      cajaId: 'c',
      formaId: '',
      claveDeIdempotencia: 'k',
      clienteId: 'cli',
      lineas: [{ productoId: 'p', cantidad: '100', descuento: null }],
      pagos: [],
    };

    const enviada = ventaConFactura(venta, factura({ condicion: 'credito', serie: ' A ' }), [linea]);

    expect(enviada).toMatchObject({ serie: 'A', total: '11200.00', condicion: 'credito', localidadId: 'loc' });
    expect(enviada.lineas).toEqual([{ productoId: 'p', cantidad: '100', descuento: null, precioUnitario: '112' }]);
    expect(enviada).not.toHaveProperty('formaId');
  });

  it('el resumen dice lo cobrado y lo que queda debiendo', () => {
    const texto = resumenDelRegistro({
      factura: factura(),
      cliente: 'Don Beto',
      renglones: 1,
      total: 1_120_000,
      pagado: 500_000,
      enMonto: (monto) => `Q${monto}`,
    });

    expect(texto).toContain('Factura FACT A-123 de Don Beto por Q11200.00');
    expect(texto).toContain('se anota cobrado Q5000.00 y queda debiendo Q6200.00');
    expect(texto).toContain('1 renglón');
  });

  it('si puede ser una venta ya anotada, dice que se preguntará', () => {
    const datos = { factura: factura(), cliente: 'Don Beto', renglones: 1, total: 100, pagado: 100 };
    const enMonto = (monto: string) => monto;

    expect(resumenDelRegistro({ ...datos, enMonto, puedeEstarAnotada: true })).toMatch(
      /se lo preguntamos antes de guardar y no se repiten la salida de bodega ni el cobro\.$/,
    );
    expect(resumenDelRegistro({ ...datos, enMonto })).not.toContain('ya estaba anotada');
  });

  it('de un servicio no dice nada de bodega', () => {
    const texto = resumenDelRegistro({
      factura: factura(),
      cliente: 'Don Beto',
      renglones: 0,
      total: 1_120_000,
      pagado: 1_120_000,
      enMonto: (monto) => `Q${monto}`,
    });

    expect(texto).not.toContain('bodega');
    expect(texto).toContain('La factura queda anotada para el IVA');
  });

  it('solo cuentan los renglones que sacan algo de bodega', () => {
    const productos = [
      { id: 'maiz', descarga: 'existencia' },
      { id: 'renta', descarga: 'ninguna' },
    ];
    const lineas = [{ productoId: 'maiz' }, { productoId: 'renta' }, { productoId: null }];

    expect(renglonesQueDescargan(lineas, productos)).toBe(1);
  });

  it('el pago sigue al total solo mientras no se haya escrito otro monto', () => {
    expect(montoQueSigueAlTotal('', 0, 100)).toBe('1.00');
    expect(montoQueSigueAlTotal('1.00', 100, 250)).toBe('2.50');
    expect(montoQueSigueAlTotal('0.50', 100, 250)).toBeNull();
  });
});
