import { describe, expect, it } from 'vitest';
import { admiteNotas, esDeControl, tieneFactura } from './clase-del-cargo.js';

describe('las tres preguntas sobre un cargo, por su tipo', () => {
  it.each([
    { tipo: 'factura', control: false, factura: true, notas: true },
    { tipo: 'factura_cambiaria', control: false, factura: true, notas: true },
    { tipo: 'nota_de_debito', control: false, factura: true, notas: true },
    { tipo: 'comprobante_interno', control: true, factura: false, notas: true },
    { tipo: 'otro_cargo', control: true, factura: false, notas: false },
    { tipo: 'devolucion_por_cobrar', control: false, factura: false, notas: false },
    { tipo: 'devolucion_por_cobrar_de_control', control: true, factura: false, notas: false },
  ])('$tipo: de control $control, con factura $factura, admite notas $notas', (caso) => {
    const respuestas = { control: esDeControl(caso), factura: tieneFactura(caso), notas: admiteNotas(caso) };
    expect({ tipo: caso.tipo, ...respuestas }).toEqual(caso);
  });
});
