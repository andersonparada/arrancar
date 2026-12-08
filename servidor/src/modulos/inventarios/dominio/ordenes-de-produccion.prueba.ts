import { describe, expect, it } from 'vitest';
import { CLASES_CON_ORIGEN, TIPO_DE_MOVIMIENTO_POR_CLASE, tieneOrigen } from './documento.js';
import { planDeEntradaDeProduccion } from './entrada-de-produccion.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import type { RenglonDePlan } from './plan-de-documento.js';
import { planDeSalidaAProduccion } from './salida-a-produccion.js';

const origen = { modulo: 'cultivos', documentoId: 'aplicacion-1' };

const renglon = (cantidad: bigint, costoTotal = 999n): RenglonDePlan => ({
  articuloId: 'a1',
  loteId: null,
  cantidad,
  cantidadEscrita: cantidad,
  unidadEscritaId: 'u1',
  costoTotal,
});

const datos = (renglones: RenglonDePlan[], moduloDeOrigen = origen.modulo) => ({
  fecha: '2026-09-10',
  bodegaId: 'b1',
  observaciones: null,
  origen: { ...origen, modulo: moduloDeOrigen },
  renglones,
});

describe('clases de producción', () => {
  it('la salida sale, la entrada entra y las dos llevan origen', () => {
    expect(TIPO_DE_MOVIMIENTO_POR_CLASE.salida_a_produccion).toBe('salida');
    expect(TIPO_DE_MOVIMIENTO_POR_CLASE.entrada_de_produccion).toBe('entrada');
    expect(CLASES_CON_ORIGEN).toContain('salida_a_produccion');
    expect(tieneOrigen('entrada_de_produccion')).toBe(true);
  });
});

describe('planDeSalidaAProduccion', () => {
  it('lleva el origen, ningún destino y los renglones sin costo escrito (lo calcula el método)', () => {
    const plan = planDeSalidaAProduccion(datos([renglon(5_0000n)]));

    expect(plan).toMatchObject({
      clase: 'salida_a_produccion',
      bodegaId: 'b1',
      moduloDeOrigen: 'cultivos',
      documentoDeOrigenId: 'aplicacion-1',
      destino: null,
    });
    expect(plan.renglones[0]!.costoTotal).toBe(0n);
  });

  it('rechaza una salida sin renglones, una cantidad que no es positiva y un origen sin módulo', () => {
    expect(() => planDeSalidaAProduccion(datos([]))).toThrow(DocumentoInvalido);
    expect(() => planDeSalidaAProduccion(datos([renglon(0n)]))).toThrow(DocumentoInvalido);
    expect(() => planDeSalidaAProduccion(datos([renglon(1_0000n)], ' '))).toThrow(DocumentoInvalido);
  });
});

describe('planDeEntradaDeProduccion', () => {
  it('conserva el costo fijo que trae el origen y queda ligada a él', () => {
    const plan = planDeEntradaDeProduccion(datos([renglon(5_0000n, 1_250n)]));

    expect(plan).toMatchObject({
      clase: 'entrada_de_produccion',
      moduloDeOrigen: 'cultivos',
      documentoDeOrigenId: 'aplicacion-1',
      causa: null,
      destino: null,
    });
    expect(plan.renglones[0]!.costoTotal).toBe(1_250n);
  });

  it('admite costo cero (el origen aún no lo calcula) pero no negativo', () => {
    expect(() => planDeEntradaDeProduccion(datos([renglon(1_0000n, 0n)]))).not.toThrow();
    expect(() => planDeEntradaDeProduccion(datos([renglon(1_0000n, -1n)]))).toThrow(DocumentoInvalido);
  });

  it('rechaza una entrada sin renglones, una cantidad que no es positiva y un origen sin módulo', () => {
    expect(() => planDeEntradaDeProduccion(datos([]))).toThrow(DocumentoInvalido);
    expect(() => planDeEntradaDeProduccion(datos([renglon(0n)]))).toThrow(DocumentoInvalido);
    expect(() => planDeEntradaDeProduccion(datos([renglon(1_0000n)], ''))).toThrow(DocumentoInvalido);
  });
});
