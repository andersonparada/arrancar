import { describe, expect, it } from 'vitest';
import { conMontoDeLaComision, type DetalleDeComision } from './comision-de-novedad.js';
import type { DatosDeNovedad } from './datos-de-novedad.js';

const datos = (comision: Partial<DetalleDeComision>): DatosDeNovedad => ({
  trabajadorId: 't',
  fecha: '2027-03-31',
  clase: 'monto',
  motivoDeAusencia: null,
  conceptoId: 'comision',
  cantidad: null,
  monto: null,
  observaciones: null,
  comision: {
    bruta: '3000',
    devoluciones: '250',
    netaPorContrato: true,
    ganadaEn: '2027-03',
    por: 'venta',
    ...comision,
  },
});

describe('el detalle de una comisión (PL-COM)', () => {
  it('lo que se paga es lo ganado menos las devoluciones', () => {
    expect(conMontoDeLaComision(datos({})).monto).toBe('2750.00');
  });

  it('no resta devoluciones si el contrato no lo dice', () => {
    expect(() => conMontoDeLaComision(datos({ netaPorContrato: false }))).toThrow(/contrato/);
  });

  it('no deja la comisión en cero ni negativa', () => {
    expect(() => conMontoDeLaComision(datos({ devoluciones: '3000' }))).toThrow(/nunca se descuentan/i);
  });
});
