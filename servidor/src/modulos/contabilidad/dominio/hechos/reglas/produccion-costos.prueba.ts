import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas, EventoParaRegla } from '../plan-de-hecho.js';
import { partidasDeAlta, partidasDelPlan } from '../plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../reglas-de-contabilizacion.js';
import { HechoIncompleto } from '../errores-de-hechos.js';

const CONTEXTO = { fechaDeInicio: '2026-01-01', ajusteDeLoSalido: 'segun_destino' } as unknown as ContextoDeReglas;

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  ...{ id: nombre, nombre, version: 1, datos },
  ocurridoEn: new Date('2026-03-05T12:00:00Z'),
});

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

const lineasDe = (uno: EventoParaRegla) =>
  partidasDelPlan(planear(uno)).flatMap((partida) =>
    partida.lineas.map(({ rol, llave, debe, haber }) => [rol, llave ?? null, debe - haber]),
  );

const renglon = (contrapartida: string, diferenciaCentavos: number) => ({
  ...{ tipoDeInventario: 'materia_prima', diferenciaCentavos, contrapartida },
});

const recalculados = (renglones: object[]) =>
  evento('produccion.insumos_recalculados', { ordenId: 'o', fecha: '2026-03-02', renglones });

/** El caso F de `PRODUCCION.md` §14.1: +50.00 en un lote de 100, con 30 vendidos, 10 donados, 20 en otro lote y 2 dañados. */
const actualizados = (diferenciaCentavos: number) => {
  const salida = (montoCentavos: number, resto: object) => ({
    ...{ destino: null, causa: null, conceptoDeGastoId: null, localidadId: null, departamentoId: null },
    ...{
      activoFijoId: null,
      tipoDeInventario: 'producto_terminado',
      moduloDeDestino: null,
      moduloDeOrigen: null,
      montoCentavos,
      ...resto,
    },
  });
  return evento('produccion.costos_actualizados', {
    ...{ actualizacionId: 'u', ordenId: 'o', numero: 7, fecha: '2026-03-05', diferenciaCentavos },
    entradas: [
      {
        ...{ movimientoDeEntradaId: 'm', absorbidoCentavos: 1900, aResultadosCentavos: 3100, sinSalidaCentavos: 0 },
        ...{ tipoDeInventario: 'producto_terminado', tipoDeLaEntrada: 'producto_terminado' },
        porSalida: [
          salida(1500, { clase: 'salida_por_venta', destino: 'venta' }),
          salida(500, { clase: 'salida_especial', causa: 'donacion' }),
          salida(1000, { clase: 'salida_a_produccion', destino: 'otro_modulo', moduloDeOrigen: 'produccion' }),
          salida(100, { clase: 'ajuste', causa: 'perecedero_o_vencimiento' }),
        ],
      },
    ],
  });
};

describe('insumos de un lote que cambian de costo', () => {
  it('lo propio va a la variación contra el inventario; lo de un flete ya lo llevó Inventarios', () => {
    expect(lineasDe(recalculados([renglon('inventario', 3750), renglon('variacion', 900)]))).toEqual([
      ['variacion_de_produccion', null, 3750],
      ['inventario', 'materia_prima', -3750],
    ]);
    // Es un ajuste del lote, no su alta: la apertura no lo toma como tal.
    expect(partidasDeAlta(planear(recalculados([renglon('inventario', 100)])))).toEqual([]);
    expect(planear(recalculados([renglon('variacion', 900)])).tipo).toBe('sin_partida');
  });
});

describe('poner al día un lote', () => {
  it('reparte entre la bodega y la cuenta de cada salida, contra la variación', () => {
    const lineas = lineasDe(actualizados(5000));

    expect(lineas).toContainEqual(['inventario', 'producto_terminado', 1900]);
    expect(lineas).toContainEqual(['variacion_de_produccion', null, 1000]);
    expect(lineas).toContainEqual(['variacion_de_produccion', null, -5000]);
    expect(lineas.reduce((total, [, , monto]) => total + (monto as number), 0)).toBe(0);
  });

  it('no arma una partida si el desglose no suma la diferencia', () => {
    expect(() => planear(actualizados(4000))).toThrow(HechoIncompleto);
  });
});
