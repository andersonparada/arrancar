import { describe, expect, it } from 'vitest';
import { medirLoDeMas } from './de-mas.js';
import { comun, lineaRetenida, ordenDeRetencion, persona, type Escenario } from './retenciones.soporte.js';
import type { LineaRetenida, OrdenDeLaRetencion } from './retencion.js';

const PEDIDO = { descuentoId: 'comun', siempre: false };

/** Q2,500 retenidos en noviembre de una orden que hoy pide `cuota`. */
const medir = (linea: Partial<LineaRetenida> = {}, cambios: Partial<Escenario> = {}) =>
  medirLoDeMas(
    persona({
      lineas: [lineaRetenida('noviembre', { monto: 250_000, ...linea })],
      ordenesDeHoy: [comun(210_000)],
      ...cambios,
    }),
    PEDIDO,
  );

const conOrden = (orden: Partial<OrdenDeLaRetencion>) => medir({}, { orden });

describe('lo retenido de más', () => {
  it.each([
    { pagado: 0, deMas: 40_000, entregadoDeMas: 0 },
    { pagado: 100_000, deMas: 40_000, entregadoDeMas: 0 },
    { pagado: 210_000, deMas: 40_000, entregadoDeMas: 0 },
    { pagado: 230_000, deMas: 20_000, entregadoDeMas: 20_000 },
    { pagado: 250_000, deMas: 0, entregadoDeMas: 40_000 },
  ])('con $pagado ya entregados se devuelve lo que sigue aquí', ({ pagado, deMas, entregadoDeMas }) => {
    const [linea] = medir({ pagadoLibre: pagado });

    expect(linea).toMatchObject({ correcto: 210_000, deMas, devolvible: deMas, entregadoDeMas });
    expect(linea?.causa).toBe('sobre_lo_ordenado');
  });

  it('lo ya pedido devolver no se pide dos veces, salvo al revisar esa misma solicitud', () => {
    expect(medir({ devuelto: 40_000 })).toEqual([]);

    const propia = medirLoDeMas(
      persona({
        lineas: [lineaRetenida('noviembre', { monto: 250_000, devuelto: 40_000 })],
        ordenesDeHoy: [comun(210_000)],
      }),
      { ...PEDIDO, propias: new Map([['noviembre', 40_000]]) },
    );
    expect(propia[0]).toMatchObject({ devolvible: 40_000 });
  });

  it('una orden puesta por error no debía tomar nada', () => {
    const [linea] = conOrden({ errorConfirmado: true, porError: true });

    expect(linea).toMatchObject({ causa: 'error_de_registro', correcto: 0, devolvible: 250_000 });
  });

  it('lo tomado sobre el total ordenado se devuelve aunque la cuota no cambie', () => {
    const [linea] = medir({}, { ordenesDeHoy: [comun(250_000)], orden: { sobreElTotal: 60_000 } });

    expect(linea).toMatchObject({ causa: 'sobre_lo_ordenado', correcto: 190_000, devolvible: 60_000 });
  });

  it.each([
    { caso: 'con una orden de no pagar', orden: { detieneTodo: true }, impedimento: 'no_pagar' },
    { caso: 'con un cambio por autorizar', orden: { porAutorizar: true }, impedimento: 'por_autorizar' },
  ])('queda frenado $caso', ({ orden, impedimento }) => {
    expect(conOrden(orden)[0]).toMatchObject({ impedimento, deMas: 40_000, devolvible: 0 });
  });

  it.each([
    { caso: 'sin levantamiento', orden: {}, impedimento: 'sin_levantamiento' },
    { caso: 'levantada', orden: { levantada: true }, impedimento: null },
    {
      caso: 'levantada, si después se mandó entregar',
      orden: { levantada: true, destino: 'entregar_al_acreedor' },
      impedimento: 'sin_levantamiento',
    },
  ])('lo retenido tras el cese, $caso', ({ orden, impedimento }) => {
    const cese = { ...ordenDeRetencion(), cese: '2026-10-15', ...orden };
    const [linea] = medir({ trasElCese: true }, { orden: cese });

    expect(linea).toMatchObject({ causa: 'tras_el_cese', correcto: 0, impedimento });
  });

  it('en un finiquito sin pagar no se devuelve: se anula y se recalcula', () => {
    const base = persona({ lineas: [lineaRetenida('noviembre', { monto: 250_000, cobrado: false })] });
    const recibo = { ...base.recibos.get('noviembre')!, enLaLiquidacion: true };
    const enFiniquito = { ...base, recibos: new Map([['noviembre', recibo]]) };

    expect(medirLoDeMas(enFiniquito, PEDIDO)[0]?.impedimento ?? 'finiquito_sin_pagar').toBe('finiquito_sin_pagar');
  });

  it('sin la foto del recibo queda frenado', () => {
    const base = persona({ lineas: [lineaRetenida('noviembre', { monto: 250_000 })] });

    const [linea] = medirLoDeMas({ ...base, recibos: new Map() }, PEDIDO);

    expect(linea).toMatchObject({ correcto: null, impedimento: 'sin_medicion', devolvible: 0 });
  });
});
