import { describe, expect, it } from 'vitest';
import { nombreDelArchivoDeFactura } from './nombre-del-archivo.js';

describe('nombre del archivo de una factura', () => {
  it('lleva la serie y el número, y avisa si es de práctica', () => {
    const factura = { serie: 'AB12CD', numero: '45', esDePractica: false };
    expect(nombreDelArchivoDeFactura(factura, 'pdf')).toBe('factura-AB12CD-45.pdf');
    expect(nombreDelArchivoDeFactura({ ...factura, esDePractica: true }, 'xml')).toBe(
      'PRACTICA-SIN-VALIDEZ-FISCAL-factura-AB12CD-45.xml',
    );
  });

  it('no deja caracteres raros en la cabecera de descarga', () => {
    const rara = { serie: 'A"\r\n/..', numero: '1;2', esDePractica: false };
    expect(nombreDelArchivoDeFactura(rara, 'pdf')).toBe('factura-A-12.pdf');
  });
});
