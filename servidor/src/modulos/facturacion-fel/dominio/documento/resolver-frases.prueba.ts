import { describe, expect, it } from 'vitest';
import {
  documentoDePrueba,
  fiscalDePrueba,
  lineaDePrueba,
  ORIGEN_DE_PRUEBA,
} from '../../pruebas/documentos-de-prueba.js';
import { resolverFrases } from './resolver-frases.js';

const claves = (...args: Parameters<typeof resolverFrases>) =>
  resolverFrases(...args).map((frase) => `${frase.tipo}-${frase.escenario}`);

const pagoDirecto = {
  clase: 'pago_directo_isr' as const,
  numero: 'R-1234',
  fecha: '2026-01-05',
  vigenteDesde: '2026-01-01',
  vigenteHasta: '2027-01-04',
};

describe('resolución de frases', () => {
  it('sigue el régimen de ISR del mes, con la resolución solo mientras rige', () => {
    const simplificado = fiscalDePrueba({ regimenIsr: 'opcional_simplificado', resoluciones: [pagoDirecto] });

    expect(claves(documentoDePrueba(), fiscalDePrueba())).toEqual(['1-1']);
    expect(resolverFrases(documentoDePrueba(), simplificado)).toEqual([
      { tipo: 1, escenario: 3, resolucion: { numero: 'R-1234', fecha: '2026-01-05' } },
    ]);
    expect(claves(documentoDePrueba({ emitidoEn: '2027-01-05T08:00:00-06:00' }), simplificado)).toEqual(['1-2']);
    expect(claves(documentoDePrueba(), fiscalDePrueba({ regimenIsr: 'exento' }))).toEqual(['1-4']);
  });

  it('suma la del agente de retención y, en pequeño contribuyente, solo la del crédito fiscal', () => {
    expect(claves(documentoDePrueba(), fiscalDePrueba({ esAgenteDeRetencionIva: true }))).toEqual(['1-1', '2-1']);
    expect(claves(documentoDePrueba({ tipoDte: 'FPEQ' }), fiscalDePrueba())).toEqual(['3-1']);
  });

  it('caso I: cada línea sin IVA aporta su escenario, sin repetir', () => {
    const exenta = lineaDePrueba({ claseFiscal: 'exenta', escenarioDeExencion: 9 });

    expect(claves(documentoDePrueba({ lineas: [lineaDePrueba(), exenta, exenta] }), fiscalDePrueba())).toEqual([
      '1-1',
      '4-9',
    ]);
  });

  it('sin base legal no deja vender y dice de qué producto', () => {
    const exenta = lineaDePrueba({ claseFiscal: 'exenta', descripcion: 'Abono orgánico' });
    const resolver = () => resolverFrases(documentoDePrueba({ lineas: [exenta] }), fiscalDePrueba());

    expect(resolver).toThrow('Abono orgánico');
    expect(resolver).toThrow(expect.objectContaining({ codigo: 'falta_la_base_legal_de_la_exencion' }));
  });

  it('un escenario que no existe se rechaza, también para el simulador', () => {
    const exenta = lineaDePrueba({ claseFiscal: 'exenta', escenarioDeExencion: 99 });

    expect(() => resolverFrases(documentoDePrueba({ lineas: [exenta] }), fiscalDePrueba())).toThrow(
      expect.objectContaining({ codigo: 'falta_la_base_legal_de_la_exencion' }),
    );
  });

  it('una nota de crédito es tardía desde el tercer mes calendario siguiente', () => {
    const nota = (emitidoEn: string) => documentoDePrueba({ tipoDte: 'NCRE', emitidoEn, notaSobre: ORIGEN_DE_PRUEBA });

    expect(claves(nota('2027-03-31T10:00:00-06:00'), fiscalDePrueba())).toEqual([]);
    expect(claves(nota('2027-04-01T10:00:00-06:00'), fiscalDePrueba())).toEqual(['9-22']);
  });
});
