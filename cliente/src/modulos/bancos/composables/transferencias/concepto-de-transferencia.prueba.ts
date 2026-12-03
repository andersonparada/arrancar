import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import {
  actividadDelConcepto,
  conceptoPropuesto,
  conceptoVigenteDeTransferencia,
  debeCargarConceptos,
  nombreDelPropuesto,
  movimientoDeTarjeta,
  opcionesDeConceptoDeTransferencia,
} from './concepto-de-transferencia';

const concepto = (id: string, nombre: string, extra: Partial<Concepto> = {}): Concepto => ({
  id,
  nombre,
  aplicaA: 'debito',
  actividadDeFlujo: 'operacion',
  grupoDeFlujo: null,
  esCargoBancario: false,
  pideDatosDeIntereses: false,
  admiteFactura: false,
  noAsignableAProduccion: false,
  activo: true,
  claveDeSistema: null,
  ...extra,
});

const catalogo = [
  concepto('p', 'Pago de tarjetas de crédito', { aplicaA: 'ambos', claveDeSistema: 'pago_de_tarjeta_de_credito' }),
  concepto('a', 'Adelantos de efectivo de tarjetas', {
    aplicaA: 'ambos',
    actividadDeFlujo: 'financiamiento',
    claveDeSistema: 'adelanto_de_tarjeta_de_credito',
  }),
  concepto('l', 'Pago de préstamo', { actividadDeFlujo: 'financiamiento' }),
  concepto('i', 'Aporte', { aplicaA: 'credito' }),
  concepto('m', 'Movimiento mixto', { aplicaA: 'ambos' }),
  concepto('x', 'Inactivo', { activo: false }),
  concepto('s', 'Transferencias', { aplicaA: 'ambos', claveDeSistema: 'transferencia' }),
];

describe('transferencia con tarjeta', () => {
  it('hacia una tarjeta es un pago; desde ella, un adelanto; con ninguna o con las dos no aplica', () => {
    expect(movimientoDeTarjeta('monetaria', 'tarjeta_de_credito')).toBe('pago');
    expect(movimientoDeTarjeta('tarjeta_de_credito', 'ahorro')).toBe('adelanto');
    expect(movimientoDeTarjeta('monetaria', 'ahorro')).toBeNull();
    expect(movimientoDeTarjeta('tarjeta_de_credito', 'tarjeta_de_credito')).toBeNull();
    expect(movimientoDeTarjeta(null, null)).toBeNull();
  });

  it('el pago ofrece primero el propuesto y luego los débitos de la empresa por nombre, sin otros de sistema', () => {
    const textos = opcionesDeConceptoDeTransferencia(catalogo, 'pago').map((opcion) => opcion.texto);
    expect(textos).toEqual(['Pago de tarjetas de crédito', 'Movimiento mixto', 'Pago de préstamo']);
  });

  it('el adelanto solo ofrece conceptos «ambos» porque se anota en las dos patas', () => {
    const textos = opcionesDeConceptoDeTransferencia(catalogo, 'adelanto').map((opcion) => opcion.texto);
    expect(textos).toEqual(['Adelantos de efectivo de tarjetas', 'Movimiento mixto']);
  });

  it('el propuesto es el de sistema; sin él en el catálogo no hay propuesto', () => {
    expect(conceptoPropuesto(catalogo, 'pago')?.id).toBe('p');
    expect(conceptoPropuesto([], 'adelanto')).toBeNull();
  });

  it('conserva lo elegido si sigue en la lista y si no vuelve al propuesto', () => {
    const opciones = opcionesDeConceptoDeTransferencia(catalogo, 'pago');
    const propuesto = conceptoPropuesto(catalogo, 'pago');
    expect(conceptoVigenteDeTransferencia(opciones, 'l', propuesto)).toBe('l');
    expect(conceptoVigenteDeTransferencia(opciones, 'zzz', propuesto)).toBe('p');
    expect(conceptoVigenteDeTransferencia(opciones, null, null)).toBeNull();
  });

  it('dice la actividad del flujo del concepto elegido', () => {
    expect(actividadDelConcepto(catalogo, 'l')).toBe('Financiamiento');
    expect(actividadDelConcepto(catalogo, 'p')).toBe('Operación');
    expect(actividadDelConcepto(catalogo, null)).toBeNull();
  });
});

describe('carga del catálogo en transferencias', () => {
  it('solo se trae con la ventana abierta, una tarjeta y permiso', () => {
    expect(debeCargarConceptos(true, 'pago', true)).toBe(true);
    expect(debeCargarConceptos(false, 'pago', true)).toBe(false);
    expect(debeCargarConceptos(true, null, true)).toBe(false);
    expect(debeCargarConceptos(true, 'adelanto', false)).toBe(false);
  });

  it('sin permiso se dice qué concepto se usará', () => {
    expect(nombreDelPropuesto('pago')).toBe('Pago de tarjetas de crédito');
    expect(nombreDelPropuesto('adelanto')).toBe('Adelantos de efectivo de tarjetas');
  });
});
