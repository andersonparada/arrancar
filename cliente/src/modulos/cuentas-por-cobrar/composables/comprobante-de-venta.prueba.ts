import { describe, expect, it } from 'vitest';
import type { Venta } from '../servicios/ventas.api';
import { atendio, LEYENDA_DE_CONTROL, palabrasProhibidasEn, textoDelComprobante } from './comprobante-de-venta';

const venta: Venta = {
  id: 'v1',
  cajaId: 'c1',
  turnoId: 't1',
  formaId: 'f1',
  clase: 'control',
  numero: 123,
  numeroImpreso: 'CV-000123',
  vendidaEn: '2026-11-30T15:00:00Z',
  fecha: '2026-11-30',
  nombreDelCliente: 'Cliente de mostrador',
  condicion: 'contado',
  entrega: 'entregada',
  clienteId: null,
  motivoDeControl: null,
  subtotal: '55.00',
  descuento: '5.00',
  total: '50.00',
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  destinoDeLaMercaderia: null,
  causaDelDestino: null,
  documentosDeInventario: [],
  vendidaPor: '3f2a9c10-1111-4222-8333-444455556666',
  vendidaPorNombre: 'Ana Pérez',
  lineas: [
    {
      id: 'l1',
      orden: 1,
      lineaDeComboId: null,
      tipo: 'articulo',
      productoId: 'p1',
      descripcion: 'Desayuno',
      cantidad: '2',
      precioUnitario: '27.50',
      descuento: '5.00',
      total: '50.00',
      estadoDeDescarga: 'no_aplica',
    },
    {
      id: 'l2',
      orden: 2,
      lineaDeComboId: 'l1',
      tipo: 'articulo',
      productoId: 'p2',
      descripcion: 'Café',
      cantidad: '2',
      precioUnitario: '8.00',
      descuento: '0.00',
      total: '16.00',
      estadoDeDescarga: 'no_aplica',
    },
  ],
  pagos: [
    {
      id: 'p',
      medio: 'Efectivo',
      monto: '50.00',
      recibido: '100.00',
      vuelto: '50.00',
      referencia: null,
      vigente: true,
    },
  ],
};
const formato = {
  monto: (texto: string) => `Q${texto}`,
  fechaHora: () => '30/11/2026 09:00',
  fecha: (texto: string) => texto.slice(0, 10).split('-').reverse().join('/'),
  cantidad: (texto: string) => String(Number(texto)),
};
const datos = { empresa: 'Comedor Los Pinos', titulo: 'Comprobante de venta', venta, reimpresion: false };

describe('el texto del comprobante', () => {
  it('lleva el número impreso, el total, los pagos y la leyenda fija', () => {
    const texto = textoDelComprobante(datos, formato);
    expect(texto).toContain('Comprobante de venta No. CV-000123');
    expect(texto).toContain('Total: Q50.00');
    expect(texto).toContain('Efectivo: Q50.00, recibido Q100.00, vuelto Q50.00');
    expect(texto.at(-1)).toBe(LEYENDA_DE_CONTROL);
  });

  it('anulada sale con todos sus pagos como se recibieron, más la marca', () => {
    const devuelto = {
      fecha: '2026-12-01',
      turnoId: 't2',
      turno: { numero: 16, anioDeNumero: 2026 },
      referencia: null,
    };
    const anulada = {
      ...venta,
      estado: 'anulada' as const,
      pagos: [...venta.pagos, { ...venta.pagos[0]!, id: 'p2', medio: 'Cheque', vigente: false, devuelto }],
    };
    const emitido = textoDelComprobante({ ...datos, venta: { ...anulada, estado: 'vigente' } }, formato);
    const texto = textoDelComprobante({ ...datos, venta: anulada }, formato);
    expect(texto.filter((linea) => linea !== 'ANULADO')).toEqual(emitido);
    expect(texto.join('\n')).toContain('Cheque: Q50.00');
    expect(texto.join('\n')).not.toContain('Devuelto');
  });

  it('muestra solo la línea del combo, no sus componentes', () => {
    const texto = textoDelComprobante(datos, formato).join('\n');
    expect(texto).toContain('Desayuno');
    expect(texto).not.toContain('Café');
  });

  it('muestra la fecha de la venta y, si se anotó otro día, el registro en línea aparte', () => {
    const mismoDia = textoDelComprobante(datos, formato);
    const atrasada = textoDelComprobante({ ...datos, venta: { ...venta, fecha: '2026-11-13' } }, formato);

    expect(mismoDia).toContain('30/11/2026 09:00 · Atendió: Ana Pérez');
    expect(mismoDia.join('\n')).not.toContain('Anotada el');
    expect(atrasada.slice(2, 4)).toEqual(['13/11/2026 · Atendió: Ana Pérez', 'Anotada el 30/11/2026 09:00']);
  });

  it('marca la reimpresión y la anulación', () => {
    const texto = textoDelComprobante({ ...datos, reimpresion: true, venta: { ...venta, estado: 'anulada' } }, formato);
    expect(texto).toContain('Reimpresión');
    expect(texto).toContain('ANULADO');
  });

  it('no dice nada de lo que prohíbe el dictamen, salvo en la leyenda', () => {
    const texto = textoDelComprobante(datos, formato).join('\n');
    expect(palabrasProhibidasEn(texto)).toEqual([]);
  });
});

describe('las cantidades del comprobante', () => {
  it('salen sin los ceros de sobra que manda el servidor', () => {
    const lineas = [{ ...venta.lineas[0]!, cantidad: '90.0000' }];
    const texto = textoDelComprobante({ ...datos, venta: { ...venta, lineas } }, formato).join('\n');

    expect(texto).toContain('Desayuno: 90 x Q27.50');
  });
});

describe('las palabras prohibidas', () => {
  it('encuentra factura, serie, DTE, autorización, certificación, IVA y NIT aunque lleven tilde o mayúsculas', () => {
    expect(palabrasProhibidasEn('Factura serie A, DTE, Autorización, Certificación, IVA 12%, NIT 123')).toEqual([
      'factura',
      'serie',
      'dte',
      'autorizacion',
      'certificacion',
      'iva',
      'nit',
    ]);
  });

  it('la leyenda fija sí puede decir «factura»', () => {
    expect(palabrasProhibidasEn(LEYENDA_DE_CONTROL)).toEqual([]);
  });

  it('dice quién atendió por el nombre de la persona, nunca por el id interno', () => {
    const texto = textoDelComprobante(datos, formato).join('\n');

    expect(atendio(venta)).toBe('Atendió: Ana Pérez');
    expect(texto).toContain('Atendió: Ana Pérez');
    expect(texto).not.toContain(venta.vendidaPor);
  });
});

describe('el comprobante de un precio escrito', () => {
  it('muestra lo cobrado y nunca el precio normal', () => {
    const lineas = [{ ...venta.lineas[0]!, precioDeReferencia: '31.75' }];
    const texto = textoDelComprobante({ ...datos, venta: { ...venta, lineas } }, formato).join('\n');

    expect(texto).toContain('27.50');
    expect(texto).not.toContain('31.75');
  });
});

describe('el comprobante de una venta por monto', () => {
  it('lo dice cuando cantidad por precio no da justo el total', () => {
    const lineas = [{ ...venta.lineas[0]!, cantidad: '0.1667', porMonto: true }];
    const texto = textoDelComprobante({ ...datos, venta: { ...venta, lineas } }, formato).join('\n');

    expect(texto).toContain('(vendido por monto)');
    expect(textoDelComprobante(datos, formato).join('\n')).not.toContain('por monto');
  });
});

describe('lo vendido por peso', () => {
  const formato = {
    ...{ monto: (t: string) => `Q${t}`, fechaHora: (t: string) => t, fecha: (t: string) => t.slice(0, 10) },
    cantidad: (t: string) => t,
  };

  it('el comprobante dice en qué unidad va la cantidad', () => {
    const [primera] = venta.lineas;
    const pesada = { ...venta, lineas: [{ ...primera!, cantidad: '2.5', unidad: 'lb' }] };

    const lineas = textoDelComprobante({ empresa: 'E', titulo: 'C', venta: pesada, reimpresion: false }, formato);

    expect(lineas).toContain('Desayuno: 2.5 lb x Q27.50 = Q50.00 (descuento Q5.00)');
  });
});
