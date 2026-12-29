import { describe, expect, it } from 'vitest';
import type { DatosDeOrdenTerminada } from '../../../../core/contratos/produccion.contratos.js';
import { cuentaDelDestino } from './inventarios-destinos.js';
import { ReglaDeOrdenAnulada, ReglaDeOrdenTerminada } from './produccion.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const consumo = (costoCentavos: number, tipoDeInventario = 'materia_prima') => ({
  ...{ movimientoId: `m${costoCentavos}`, tipo: 'consumo' as const, costoCentavos, tipoDeInventario },
});

/** El lote A2 de la mermelada (`PRODUCCION.md` §14.1): 1,300.00 con 150.00 de mano de obra y 60.00 de gas. */
const A2: DatosDeOrdenTerminada = {
  ...{ empresaId: 'e', ordenId: 'o', fecha: '2026-12-28', numero: 7 },
  movimientos: [
    consumo(84_000),
    consumo(25_000, 'empaques'),
    { movimientoId: 'p', tipo: 'entrada', costoCentavos: 130_000, tipoDeInventario: 'producto_terminado' },
  ],
  manoDeObraCentavos: 15_000,
  gastosIndirectosCentavos: 6_000,
};

const planDe = (datos: object) => new ReglaDeOrdenTerminada().planear(evento('produccion.orden_terminada', datos));

describe('las partidas de Producción', () => {
  it('el lote carga el producto y abona cada ingrediente y lo que sumó de sueldos y gas', () => {
    const plan = planDe(A2);

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toEqual([
      { rol: 'inventario', llave: 'materia_prima', debe: 0, haber: 84_000 },
      { rol: 'inventario', llave: 'empaques', debe: 0, haber: 25_000 },
      { rol: 'inventario', llave: 'producto_terminado', debe: 130_000, haber: 0 },
      { rol: 'costos_pasados_a_produccion', llave: 'mano_de_obra', debe: 0, haber: 15_000 },
      { rol: 'costos_pasados_a_produccion', llave: 'gastos_indirectos', debe: 0, haber: 6_000 },
    ]);
  });

  it('sin sueldos ni gas no hay líneas de costos pasados', () => {
    const datos = {
      ...A2,
      movimientos: [consumo(109_000), { ...A2.movimientos[2]!, costoCentavos: 109_000 }],
      ...{ manoDeObraCentavos: 0, gastosIndirectosCentavos: 0 },
    };

    expect(lineasDe(planDe(datos)).map((linea) => linea.rol)).toEqual(['inventario', 'inventario']);
  });

  it('«Se perdió todo» no tiene partida: lo perdido sale por su ajuste', () => {
    const datos = { ...A2, movimientos: [], manoDeObraCentavos: 0, gastosIndirectosCentavos: 0 };

    expect(planDe(datos)).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-12-28' });
  });

  it('anular el lote reversa su partida', () => {
    const datos = { empresaId: 'e', ordenId: 'o', fecha: '2026-12-28' };

    expect(new ReglaDeOrdenAnulada().planear(evento('produccion.orden_anulada', datos))).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: {
        origen: { modulo: 'produccion.ordenes', documentoId: 'o' },
        cancelacion: { forma: 'reversar' },
      },
    });
  });
});

describe('a qué cuenta va lo que cambia de costo', () => {
  const salida = {
    ...{ movimientoId: 'm', documentoId: 'd', clase: 'salida_a_produccion', fecha: '2026-12-01' },
    ...{ tipoDeInventario: 'materia_prima', destino: null, causa: null, conSoporte: null },
    ...{ conceptoDeGastoId: 'concepto', localidadId: null, departamentoId: null, activoFijoId: null },
  };
  const opciones = { evento: evento('inventarios.costo_ajustado', {}), ajuste: 'segun_destino' as const };

  it('lo que Producción consumió va a su variación', () => {
    const cuenta = cuentaDelDestino({ ...salida, moduloDeOrigen: 'produccion' }, opciones);

    expect(cuenta.rol).toBe('variacion_de_produccion');
  });

  it('lo que Producción ajusta va a la cuenta de la salida, no a la variación', () => {
    const deGanaderia = { ...salida, moduloDeOrigen: 'ganaderia' };

    expect(cuentaDelDestino(deGanaderia, { ...opciones, moduloQueAjusta: 'produccion' }).rol).toBe(
      'gasto_por_concepto',
    );
    expect(cuentaDelDestino(deGanaderia, { ...opciones, moduloQueAjusta: 'cultivos' }).rol).toBe(
      'variacion_de_produccion_agricola',
    );
  });
});
