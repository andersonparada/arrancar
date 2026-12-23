import { describe, expect, it } from 'vitest';
import { estadoDeLaFactura, razonParaNoFacturar, type SituacionDeFactura } from './factura-del-faltante.js';

const marcada: SituacionDeFactura = {
  estadoDelAjuste: 'aprobado',
  requiereFactura: true,
  resolucion: null,
  sinFacturaPor: null,
  corregidoPorCompleto: false,
  sinCostoPorFacturar: false,
};

const estado = (cambios: Partial<SituacionDeFactura>) => estadoDeLaFactura({ ...marcada, ...cambios });

describe('lo que dice cada línea sobre su factura', () => {
  it('anotada aunque el ajuste se anule después', () => {
    expect(estado({ resolucion: 'facturado' })).toBe('anotada');
    expect(estado({ resolucion: 'facturado', estadoDelAjuste: 'anulado' })).toBe('anotada');
  });

  it('no aplica sin marca, sin aprobar o corregida por completo', () => {
    expect(estado({ requiereFactura: false })).toBe('no_aplica');
    expect(estado({ estadoDelAjuste: 'por_aprobar' })).toBe('no_aplica');
    expect(estado({ estadoDelAjuste: 'anulado' })).toBe('no_aplica');
    expect(estado({ corregidoPorCompleto: true })).toBe('no_aplica');
  });

  it('pendiente hasta que alguien responde', () => {
    expect(estado({})).toBe('pendiente');
    expect(estado({ resolucion: 'no_se_factura', sinFacturaPor: 'causa_exceptuada' })).toBe('no_se_factura');
  });

  it('la de costo cero vuelve a pendiente si le llega un costo', () => {
    const sinCosto = { resolucion: 'no_se_factura', sinFacturaPor: 'sin_costo' } as const;

    expect(estado({ ...sinCosto, sinCostoPorFacturar: true })).toBe('no_se_factura');
    expect(estado(sinCosto)).toBe('pendiente');
  });
});

describe('en qué se apoya «No se factura»', () => {
  const datos = { regimenDeIva: 'general', causa: 'robo_o_hurto', conSoporte: true, sinCostoComprobado: true };

  it('toma la primera razón que se cumple', () => {
    expect(razonParaNoFacturar({ ...datos, regimenDeIva: 'pequeno_contribuyente' })).toBe('sin_debito_fiscal');
    expect(razonParaNoFacturar(datos)).toBe('causa_exceptuada');
    expect(razonParaNoFacturar({ ...datos, conSoporte: false })).toBe('sin_costo');
  });

  it('sin datos fiscales se asume el general', () => {
    const sinDatos = { ...datos, regimenDeIva: null, causa: 'sin_causa_exceptuada', sinCostoComprobado: false };

    expect(razonParaNoFacturar(sinDatos)).toBeNull();
  });
});
