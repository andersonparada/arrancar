import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { Venta } from './venta.js';

const nueva = (): Venta =>
  Venta.registrar(Identificador.nuevo(), {
    fecha: '2026-03-01',
    localidadId: 'finca',
    clienteId: null,
    cliente: 'Coyote Pérez',
    cabezas: 1,
    pesoTotalKg: null,
    precioPorKg: null,
    precioTotal: null,
    moneda: null,
    guiaDeMovilizacion: null,
    fechaDeLaGuia: null,
    observaciones: null,
    numero: 1,
    anioDeNumero: 2026,
  });

const documento = {
  modulo: 'cuentas-por-cobrar',
  documentoId: 'doc-1',
  facturaId: null,
  por: 'usuario',
  en: new Date(),
} as const;

describe('ligar y desligar el documento de una venta', () => {
  it('una venta vigente se liga y se desliga', () => {
    const venta = nueva();
    venta.ligar(documento);
    expect(venta.tieneDocumentoVigente()).toBe(true);
    venta.desligar();
    expect(venta.tieneDocumentoVigente()).toBe(false);
  });

  it('una venta anulada no se liga ni se desliga', () => {
    const venta = nueva();
    venta.anular({ por: 'usuario', en: new Date(), motivo: 'Error de registro' });
    expect(() => venta.ligar(documento)).toThrow(CambioSinEfecto);
    expect(() => venta.desligar()).toThrow(CambioSinEfecto);
  });
});
