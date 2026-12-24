/** Medir otra vez lo retenido en un finiquito: cada orden pide allí lo que manda para la liquidación (PL-8f). */
import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../calculo/entrada.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
import { comun, lineaRetenida, oficio, paraMedir, persona, posteriores, recibo } from './retenciones.soporte.js';

/** El común con su medida para la liquidación. */
const enLaLiquidacion = (cambios: Partial<DescuentoDeCalculo>) => paraMedir({ ...comun().descuento, ...cambios });

/** Q300 retenidos en el finiquito de diciembre; al calcular el común pidió `pidio`. */
function disputaEnFiniquito(cambios: Partial<DescuentoDeCalculo>, { pidio = 30_000, conAlimentos = false } = {}) {
  const escena = persona({
    lineas: [lineaRetenida('diciembre')],
    ordenesDeHoy: [enLaLiquidacion(cambios), ...(conAlimentos ? [posteriores({ enLaLiquidacion: 'no_alcanza' })] : [])],
    oficios: conAlimentos ? [oficio({ traeAtrasos: 'si' })] : [],
  });
  const delFiniquito = { ...recibo('diciembre', { comun: pidio }), enLaLiquidacion: true };
  const recibos = new Map([['diciembre', delFiniquito]]);
  return medirRetenciones({ ...escena, recibos }, { siempre: false }).get('diciembre')?.enDisputa;
}

const MEDIDAS: Array<[string, Partial<DescuentoDeCalculo>]> = [
  ['porcentaje_de_la_orden', { enLaLiquidacion: 'porcentaje_de_la_orden', porcentaje: '3' }],
  ['hasta_el_limite', { enLaLiquidacion: 'hasta_el_limite' }],
  ['monto_ordenado', { enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 30_000 }],
  ['lo_que_falta_del_mes', { enLaLiquidacion: 'lo_que_falta_del_mes' }],
];

describe('al pagar lo retenido en un finiquito', () => {
  it.each(MEDIDAS)('el único embargo no queda en disputa: %s', (_medida, cambios) => {
    expect(disputaEnFiniquito(cambios)).toBe(0);
  });

  it.each(MEDIDAS)('unos alimentos posteriores con atrasos frenan el común: %s', (_medida, cambios) => {
    expect(disputaEnFiniquito(cambios, { conAlimentos: true })).toBe(30_000);
  });

  it('con «no alcanza» la orden no pide nada de la liquidación: todo queda en disputa', () => {
    expect(disputaEnFiniquito({ enLaLiquidacion: 'no_alcanza' })).toBe(30_000);
  });

  it('de la que se mide cuenta lo menos entre lo que pidió al calcular y lo que pide hoy', () => {
    const orden = { enLaLiquidacion: 'monto_ordenado' as const, montoEnLaLiquidacion: 30_000 };
    expect(disputaEnFiniquito(orden, { pidio: 20_000 })).toBe(10_000);
  });
});
