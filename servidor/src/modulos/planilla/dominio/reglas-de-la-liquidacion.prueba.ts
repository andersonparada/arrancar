import { describe, expect, it } from 'vitest';
import type { DatosDeDescuento } from './datos-de-descuento.js';
import {
  DescuentoEnLaLiquidacionRequerido,
  DescuentoEnLaLiquidacionSoloDeEmbargos,
  DescuentoIndemnizacionSoloDeAlimentos,
  DescuentoMontoEnLaLiquidacionInvalido,
  DescuentoPorcentajeDeLaOrdenSinPorcentaje,
} from './errores-de-descuento-en-la-liquidacion.js';
import { validarDescuento } from './reglas-de-descuento.js';

const alimentos = (cambios: Partial<DatosDeDescuento> = {}): DatosDeDescuento => ({
  trabajadorId: 't1',
  conceptoId: 'c1',
  clase: 'embargo_alimentos',
  forma: 'cuota',
  cuotaCentavos: 20_000,
  porcentaje: null,
  montoTotalCentavos: 100_000,
  fechaDeInicio: '2026-03-01',
  juzgado: 'Juzgado Primero de Familia',
  expediente: '01234-2026-00001',
  fechaDeNotificacion: '2026-02-20',
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  enLaLiquidacion: 'hasta_el_limite',
  montoEnLaLiquidacionCentavos: null,
  alcanzaIndemnizacion: false,
  subtipoDeDeuda: null,
  constancia: null,
  periodosMinimosDelPlan: null,
  ...cambios,
});

describe('lo que la orden manda retener del finiquito', () => {
  it('un embargo sin la medida se rechaza: nunca se propone una', () => {
    expect(() => validarDescuento(alimentos({ enLaLiquidacion: null }))).toThrow(DescuentoEnLaLiquidacionRequerido);
  });

  it('la medida es solo de los embargos', () => {
    const anticipo = alimentos({
      clase: 'anticipo',
      juzgado: null,
      expediente: null,
      fechaDeNotificacion: null,
      autorizacionEscrita: true,
      periodosMinimosDelPlan: 5,
    });
    expect(() => validarDescuento(anticipo)).toThrow(DescuentoEnLaLiquidacionSoloDeEmbargos);
  });

  it('el monto solo va con «monto ordenado», es positivo y no pasa del total de la orden', () => {
    const ordenado = (monto: number | null) =>
      alimentos({ enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacionCentavos: monto });
    expect(validarDescuento(ordenado(50_000)).montoEnLaLiquidacionCentavos).toBe(50_000);
    for (const invalido of [null, 0, 100_001]) {
      expect(() => validarDescuento(ordenado(invalido))).toThrow(DescuentoMontoEnLaLiquidacionInvalido);
    }
    expect(() => validarDescuento(alimentos({ montoEnLaLiquidacionCentavos: 1_000 }))).toThrow(
      DescuentoMontoEnLaLiquidacionInvalido,
    );
  });

  it('«porcentaje de la orden» exige que la orden sea un porcentaje', () => {
    const cuota = alimentos({ enLaLiquidacion: 'porcentaje_de_la_orden' });
    expect(() => validarDescuento(cuota)).toThrow(DescuentoPorcentajeDeLaOrdenSinPorcentaje);
    const porcentaje = alimentos({
      enLaLiquidacion: 'porcentaje_de_la_orden',
      forma: 'porcentaje',
      cuotaCentavos: null,
      porcentaje: '25',
    });
    expect(validarDescuento(porcentaje).enLaLiquidacion).toBe('porcentaje_de_la_orden');
  });

  it('solo la orden de alimentos que alcanza la liquidación alcanza la indemnización', () => {
    expect(validarDescuento(alimentos({ alcanzaIndemnizacion: true })).alcanzaIndemnizacion).toBe(true);
    expect(() => validarDescuento(alimentos({ enLaLiquidacion: 'no_alcanza', alcanzaIndemnizacion: true }))).toThrow(
      DescuentoIndemnizacionSoloDeAlimentos,
    );
    expect(() => validarDescuento(alimentos({ clase: 'embargo_comun', alcanzaIndemnizacion: true }))).toThrow(
      DescuentoIndemnizacionSoloDeAlimentos,
    );
  });
});
