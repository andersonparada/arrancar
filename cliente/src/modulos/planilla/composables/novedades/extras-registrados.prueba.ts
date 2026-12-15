import { describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import { claveParaElEnvio } from './clave-de-envio';
import { extrasYaRegistrados, textoDeExtrasRegistrados } from './extras-registrados';
import { avisoDeSueldo, cobraPorDia, marcasQueAplican, pincelAplica } from './cobro-por-dia';

describe('extras ya registrados', () => {
  it('suma horas y unidades por persona y deja fuera lo anulado y lo que no es extra', () => {
    const novedades = [
      { trabajadorId: 'a', estado: 'vigente', clase: 'horas', cantidad: '0.10' },
      { trabajadorId: 'a', estado: 'vigente', clase: 'horas', cantidad: '0.20' },
      { trabajadorId: 'a', estado: 'vigente', clase: 'dias', cantidad: '1.00' },
      { trabajadorId: 'b', estado: 'anulada', clase: 'unidades', cantidad: '5.00' },
    ] as Novedad[];
    expect(extrasYaRegistrados(novedades)).toEqual({ a: { horas: '0.3', unidades: '' } });
  });

  it('se lee en una frase corta', () => {
    expect(textoDeExtrasRegistrados({ horas: '2', unidades: '3' })).toBe('2 horas extra y 3 unidades');
    expect(textoDeExtrasRegistrados({ horas: '1', unidades: '' })).toBe('1 hora extra');
    expect(textoDeExtrasRegistrados({ horas: '', unidades: '' })).toBe('');
    expect(textoDeExtrasRegistrados(undefined)).toBe('');
  });
});

describe('quién cobra por día', () => {
  it('el sueldo y lo desconocido no cobran por día', () => {
    expect(cobraPorDia({ tipoDePagoActual: 'sueldo' })).toBe(false);
    expect(cobraPorDia({ tipoDePagoActual: null })).toBe(false);
    expect(cobraPorDia({})).toBe(false);
    for (const tipo of ['jornal', 'destajo', 'mixto'] as const)
      expect(cobraPorDia({ tipoDePagoActual: tipo })).toBe(true);
  });

  it('a quien no cobra por día solo se le ofrece la falta', () => {
    expect(marcasQueAplican(false)).toEqual(['ausencia']);
    expect(marcasQueAplican(true)).toEqual(['dia', 'medio', 'ausencia']);
    expect(pincelAplica('dia', false)).toBe(false);
    expect(pincelAplica('medio', false)).toBe(false);
    expect(pincelAplica('ausencia', false)).toBe(true);
    expect(pincelAplica('borrar', false)).toBe(true);
    expect(avisoDeSueldo('Ana')).toContain('Ana tiene sueldo');
  });
});

describe('clave de envío', () => {
  const lote = [{ trabajadorId: 'a', fecha: '2026-03-02', clase: 'horas' as const, cantidad: '2' }];

  it('el reintento del mismo contenido reusa la clave', () => {
    const primero = claveParaElEnvio(null, lote, () => 'k1');
    expect(claveParaElEnvio(primero, lote, () => 'k2').clave).toBe('k1');
  });

  it('si el contenido cambió, es un envío nuevo con clave nueva', () => {
    const primero = claveParaElEnvio(null, lote, () => 'k1');
    const cambiado = [{ ...lote[0]!, cantidad: '3' }];
    expect(claveParaElEnvio(primero, cambiado, () => 'k2').clave).toBe('k2');
  });
});
