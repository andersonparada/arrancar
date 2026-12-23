import { describe, expect, it } from 'vitest';
import type { PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeCicloCerrado } from './cultivos-ciclo-cerrado.js';
import { contexto } from './pruebas-de-costos.soporte.js';
import { evento } from './pruebas-de-reglas.soporte.js';

const entrada = (datos: object = {}) => ({
  ...{ movimientoDeEntradaId: 'e1', documentoDeAjusteId: 'doc-a', tipoDeInventario: 'producto_terminado' },
  ...{ tipoDeLaEntrada: 'producto_terminado', absorbidoCentavos: 0, sinSalidaCentavos: 0, deterioroCentavos: 0 },
  ...datos,
});

const salida = (datos: object = {}) => ({
  ...{ movimientoDeEntradaId: 'e1', movimientoId: 's1', documentoId: 'doc-s', fecha: '2026-05-05' },
  ...{ clase: 'salida_por_consumo', tipoDeInventario: 'producto_terminado', destino: 'otro_modulo', causa: null },
  ...{ conSoporte: null, conceptoDeGastoId: 'alimento', localidadId: 'loc-1', departamentoId: null },
  ...{ activoFijoId: null, moduloDeOrigen: 'ganaderia', montoCentavos: 0, deterioroCentavos: 0 },
  ...datos,
});

/** Entraron a Q10.00 y el ciclo costó Q500.00 más; caben Q200.00 y Q300.00 son deterioro; ya habían salido 60 de 100. */
const cierre = (salidas: object[], cambios: object = {}) => ({
  ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'c1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
  ...{ fecha: '2026-05-10', cierreId: 'ci-1', diferenciaCentavos: 50_000, ajustadoCentavos: 20_000 },
  ...{ absorbidoCentavos: 8_000, aResultadosCentavos: 12_000, deterioroCentavos: 30_000 },
  ...{ documentosDeInventarioIds: ['doc-a'], obrasEnUso: [] },
  entradas: [entrada({ absorbidoCentavos: 8_000, deterioroCentavos: 12_000 })],
  salidas,
  ...cambios,
});

const planear = (datos: object) =>
  new ReglaDeCicloCerrado().planear({ ...evento('cultivos.ciclo_cerrado', datos), version: 2 }, contexto);

const lineas = (plan: PlanDeHecho) => {
  if (plan.tipo !== 'partida' && plan.tipo !== 'en_espera') throw new Error(plan.tipo);
  return (plan.tipo === 'partida' ? plan.partida : plan.partidas[0]!).lineas;
};

const consumida = salida({ montoCentavos: 12_000, deterioroCentavos: 18_000 });

describe('el cierre de un ciclo, versión 2 (§9.2)', () => {
  it('lo que otro módulo consumió va a la variación de producción y todo su deterioro a la cuenta de deterioro', () => {
    const plan = planear(cierre([consumida]));

    expect(plan.tipo).toBe('partida');
    expect(lineas(plan)).toMatchObject([
      { rol: 'inventario', llave: 'producto_terminado', debe: 8_000 },
      { rol: 'variacion_de_produccion_agricola', debe: 12_000 },
      { rol: 'deterioro_de_produccion_agricola', debe: 30_000 },
      { rol: 'cultivos_en_proceso', llave: 'maiz', haber: 50_000 },
    ]);
  });

  it.each([
    ['la cuenta del destino', consumida, { rol: 'gasto_por_concepto', llave: 'alimento' }],
    ['la variación si no trae concepto', salida({ montoCentavos: 12_000, conceptoDeGastoId: null }), {}],
    ['la variación si la sacó Cultivos', salida({ montoCentavos: 12_000, moduloDeOrigen: 'cultivos' }), {}],
  ])('con la opción del destino, va a %s', (_nombre, una, cuenta) => {
    const ajustada = { ...una, deterioroCentavos: 18_000 };

    const plan = planear(cierre([ajustada], { ajusteDeLoProducido: 'cuenta_del_destino' }));

    expect(lineas(plan)[1]).toMatchObject({ rol: 'variacion_de_produccion_agricola', ...cuenta, debe: 12_000 });
  });

  it('si algo se vendió, la partida completa espera y lleva el deterioro de lo vendido al costo de ventas', () => {
    const vendida = salida({
      clase: 'salida_por_venta',
      destino: null,
      moduloDeOrigen: null,
      montoCentavos: 12_000,
      deterioroCentavos: 18_000,
    });

    const plan = planear(cierre([vendida]));

    expect(plan).toMatchObject({ tipo: 'en_espera', codigo: 'regla_de_venta_pendiente' });
    expect(lineas(plan)).toMatchObject([
      { rol: 'inventario', debe: 8_000 },
      { rol: 'costo_de_ventas', debe: 12_000 },
      { rol: 'costo_de_ventas', debe: 18_000, descripcion: 'Deterioro del cierre de lo ya vendido' },
      { rol: 'deterioro_de_produccion_agricola', debe: 12_000 },
      { rol: 'cultivos_en_proceso', haber: 50_000 },
    ]);
  });

  it('una diferencia negativa invierte los lados', () => {
    const rebaja = cierre([salida({ montoCentavos: -12_000 })], {
      ...{ diferenciaCentavos: -20_000, absorbidoCentavos: -8_000, aResultadosCentavos: -12_000 },
      ...{ deterioroCentavos: 0, entradas: [entrada({ absorbidoCentavos: -8_000 })] },
    });

    expect(lineas(planear(rebaja))).toMatchObject([
      { rol: 'inventario', haber: 8_000 },
      { rol: 'variacion_de_produccion_agricola', haber: 12_000 },
      { rol: 'cultivos_en_proceso', debe: 20_000 },
    ]);
  });

  it('sin entradas, todo el deterioro va a su cuenta', () => {
    const sinEntradas = cierre([], {
      ...{ diferenciaCentavos: 700, absorbidoCentavos: 0, aResultadosCentavos: 0, deterioroCentavos: 700 },
      entradas: [],
    });

    expect(lineas(planear(sinEntradas))).toMatchObject([
      { rol: 'deterioro_de_produccion_agricola', debe: 700 },
      { rol: 'cultivos_en_proceso', haber: 700 },
    ]);
  });

  it.each([
    ['lo absorbido', { absorbidoCentavos: 7_999 }],
    ['lo que fue a resultados', { aResultadosCentavos: 1 }],
    ['el deterioro', { deterioroCentavos: 29_999, diferenciaCentavos: 49_999 }],
    ['la diferencia', { diferenciaCentavos: 1 }],
  ])('si no cuadra %s, el hecho queda incompleto', (_nombre, cambios) => {
    expect(() => planear(cierre([consumida], cambios))).toThrow('entradas');
  });

  it('una versión mayor no se conoce', () => {
    const futura = { ...evento('cultivos.ciclo_cerrado', cierre([])), version: 3 };

    expect(() => new ReglaDeCicloCerrado().planear(futura, contexto)).toThrow();
  });
});
