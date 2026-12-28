import { describe, expect, it } from 'vitest';
import { medirLoDeMas } from './de-mas.js';
import {
  comun,
  lineaRetenida,
  oficio,
  ordenDeRetencion,
  paraMedir,
  persona,
  posteriores,
  recibo,
  type Escenario,
  type Mes,
} from './retenciones.soporte.js';
import { alimentos, descuento } from '../calculo/embargos.soporte.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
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
      caso: 'levantada por una resolución que manda entregar lo retenido antes',
      orden: { levantada: true, destino: 'entregar_al_acreedor' },
      impedimento: null,
    },
    {
      caso: 'levantada, si una resolución posterior mandó entregar',
      orden: { levantada: true, destino: 'entregar_al_acreedor', entregaPosterior: true },
      impedimento: 'sin_levantamiento',
    },
  ])('lo retenido tras el cese, $caso', ({ orden, impedimento }) => {
    const cese = { ...ordenDeRetencion(), cese: '2026-10-15', ...orden };
    const [linea] = medir({ trasElCese: true }, { orden: cese });

    expect(linea).toMatchObject({ causa: 'tras_el_cese', correcto: 0, impedimento });
  });

  it('en un finiquito sin pagar no se devuelve: se anula y se recalcula', () => {
    const base = persona({
      lineas: [lineaRetenida('noviembre', { monto: 250_000, cobrado: false })],
      ordenesDeHoy: [comun(210_000)],
    });
    const recibo = { ...base.recibos.get('noviembre')!, enLaLiquidacion: true };
    const enFiniquito = { ...base, recibos: new Map([['noviembre', recibo]]) };

    const lineas = medirLoDeMas(enFiniquito, PEDIDO);

    expect(lineas).toMatchObject([{ impedimento: 'finiquito_sin_pagar', devolvible: 0 }]);
    expect(lineas[0]!.deMas).toBeGreaterThan(0);
  });

  it('sin la foto del recibo queda frenado', () => {
    const base = persona({ lineas: [lineaRetenida('noviembre', { monto: 250_000 })] });

    const [linea] = medirLoDeMas({ ...base, recibos: new Map() }, PEDIDO);

    expect(linea).toMatchObject({ correcto: null, impedimento: 'sin_medicion', devolvible: 0 });
  });
});

describe('una orden cerrada por error, con alimentos que llegaron después', () => {
  const cerrada = (cambios: Parameters<typeof oficio>[0]) =>
    medir(
      {},
      { orden: { errorConfirmado: true, porError: true }, ordenesDeHoy: [posteriores()], oficios: [oficio(cambios)] },
    )[0];

  it.each([
    { caso: 'rigen desde ese período', cambios: { rigeDesde: '2026-11-15' } },
    { caso: 'alcanzan lo retenido', cambios: { alcanzaLoRetenido: 'si' as const } },
    { caso: 'traen atrasos', cambios: { traeAtrasos: 'si' as const, montoDeAtrasos: 10_000 } },
  ])('no se devuelve nada de la línea si $caso', ({ cambios }) => {
    expect(cerrada(cambios)).toMatchObject({ impedimento: 'alimentos_posteriores', deMas: 250_000, devolvible: 0 });
  });

  it('si no lo alcanzan, se devuelve', () => {
    expect(cerrada({})).toMatchObject({ impedimento: null, devolvible: 250_000 });
  });
});

describe('cuota y total corregidos a la vez', () => {
  /** Q2,500 retenidos en noviembre y en diciembre; la orden pide hoy Q2,100 y en total Q4,000. */
  const dosMeses = (noviembre: Partial<LineaRetenida> = {}, diciembre: Partial<LineaRetenida> = {}, sobre = 100_000) =>
    persona({
      lineas: [
        lineaRetenida('noviembre', { monto: 250_000, ...noviembre }),
        lineaRetenida('diciembre', { monto: 250_000, ...diciembre }),
      ],
      ordenesDeHoy: [comun(210_000)],
      orden: { sobreElTotal: sobre },
    });
  const porMes = (dato: ReturnType<typeof dosMeses>) =>
    Object.fromEntries(
      medirLoDeMas(dato, PEDIDO).map(({ lineaId, correcto, devolvible, entregadoDeMas }) => [
        lineaId,
        [correcto, devolvible, entregadoDeMas],
      ]),
    );

  it('el exceso del total no se cuenta dos veces: a la orden le quedan Q4,000', () => {
    expect(porMes(dosMeses())).toEqual({ noviembre: [210_000, 40_000, 0], diciembre: [190_000, 60_000, 0] });
  });

  it('con diciembre ya entregado, lo que pasa del total sale de noviembre y no queda nada de más', () => {
    const dato = dosMeses({}, { pagadoLibre: 250_000 });

    expect(porMes(dato)).toEqual({ noviembre: [150_000, 100_000, 0] });
    expect(medirRetenciones(dato, PEDIDO).get('noviembre')?.enDisputa).toBe(100_000);
  });

  it('con los dos meses entregados solo se informa lo que pasó, sin contarlo dos veces', () => {
    const entregado = { pagadoLibre: 250_000 };

    expect(porMes(dosMeses(entregado, entregado))).toEqual({
      noviembre: [210_000, 0, 40_000],
      diciembre: [190_000, 0, 60_000],
    });
  });

  it('el freno deja entregar lo mismo que se calcula: Q4,000', () => {
    const medidas = medirRetenciones(dosMeses(), PEDIDO);

    expect([medidas.get('noviembre')?.enDisputa, medidas.get('diciembre')?.enDisputa]).toEqual([40_000, 60_000]);
  });

  it('seis meses de Q1,000 con cuota Q500 y total Q3,000: se devuelven Q3,000', () => {
    const meses: Mes[] = ['octubre', 'noviembre', 'diciembre'];
    const lineas = [0, 1].flatMap((vez) =>
      meses.map((mes) => lineaRetenida(mes, { lineaId: `${mes}-${vez}`, monto: 100_000 })),
    );
    const dato = persona({ lineas, ordenesDeHoy: [comun(50_000)], orden: { sobreElTotal: 300_000 } });

    const devolvible = medirLoDeMas(dato, PEDIDO).reduce((suma, linea) => suma + linea.devolvible, 0);

    expect(devolvible).toBe(300_000);
  });
});

describe('un tope por mes corregido', () => {
  /** Dos quincenas de noviembre de Q1,000; la orden pide Q1,500 al mes. */
  const quincenas = () => {
    const primera = lineaRetenida('noviembre', { monto: 100_000, periodoHasta: '2026-11-15' });
    const segunda = lineaRetenida('noviembre', { lineaId: 'segunda', monto: 100_000 });
    const mensual = comun(150_000);
    return persona({
      lineas: [primera, segunda],
      ordenesDeHoy: [{ ...mensual, descuento: { ...mensual.descuento, forma: 'monto_mensual' } }],
    });
  };

  it('devuelve lo que pasa del mes y lo deja sin entregar', () => {
    expect(medirLoDeMas(quincenas(), PEDIDO)).toMatchObject([{ lineaId: 'segunda', devolvible: 50_000 }]);
    expect(medirRetenciones(quincenas(), PEDIDO).get('segunda')?.enDisputa).toBe(50_000);
  });
});

describe('el total corregido y otra orden en el recibo', () => {
  interface Orden {
    id: string;
    cuota: number;
    tomo: number[];
    saldo?: number;
  }
  const MESES_DE_LA_PRUEBA: Mes[] = ['noviembre', 'diciembre'];

  /** Cada orden con lo que tomó en noviembre y diciembre; `comun` es la que se revisa, con `sobre` de más. */
  function conOtras(ordenes: Orden[], sobre: number, clase = descuento) {
    const lineas = ordenes.flatMap(({ id, tomo }) =>
      tomo.map((monto, i) => {
        const mes = MESES_DE_LA_PRUEBA[i]!;
        return lineaRetenida(mes, { lineaId: `${id}-${mes}`, descuentoId: id, monto, huboOtro: true });
      }),
    );
    const deHoy = ordenes.map(({ id, cuota, saldo = null }, i) =>
      paraMedir(clase({ id, cuota, saldo, registradoEn: `2026-01-10 08:00:0${i}.000000` })),
    );
    const base = persona({ lineas: [], orden: { sobreElTotal: sobre } });
    const pidieron = Object.fromEntries(ordenes.map(({ id, cuota }) => [id, cuota]));
    return {
      ...base,
      lineas,
      ordenes: new Map(ordenes.map(({ id }) => [id, ordenDeRetencion({ descuentoId: id, sobreElTotal: sobre })])),
      recibos: new Map(MESES_DE_LA_PRUEBA.map((mes) => [mes, recibo(mes, pidieron)])),
      paraMedir: new Map(MESES_DE_LA_PRUEBA.map((mes) => [mes, deHoy])),
    };
  }

  const frenos = (dato: ReturnType<typeof conOtras>) =>
    Object.fromEntries(
      medirLoDeMas(dato, PEDIDO).map(({ lineaId, impedimento, devolvible }) => [lineaId, [impedimento, devolvible]]),
    );

  it.each([
    { caso: 'comunes', clase: descuento, cuota: 200_000, pide: 200_000, tomo: 150_000 },
    { caso: 'pensiones', clase: alimentos, cuota: 400_000, pide: 150_000, tomo: 100_000 },
  ])('entre $caso, lo que pasa del total no se devuelve si la otra lo habría tomado', (datos) => {
    const { clase, cuota, pide, tomo } = datos;
    const revisada = { id: 'comun', cuota, tomo: [cuota, cuota] };

    const medido = conOtras([revisada, { id: 'otra', cuota: pide, tomo: [tomo, tomo] }], cuota, clase);

    expect(frenos(medido)).toEqual({ 'comun-diciembre': ['otra_orden', 0] });
  });

  it('si a la otra no le faltó nada, se devuelve', () => {
    const medido = conOtras(
      [
        { id: 'comun', cuota: 200_000, tomo: [200_000, 200_000] },
        { id: 'otra', cuota: 100_000, tomo: [100_000, 100_000] },
      ],
      200_000,
    );

    expect(frenos(medido)).toEqual({ 'comun-diciembre': [null, 200_000] });
  });

  it('una tercera con saldo negativo no tapa lo que le falta a la otra', () => {
    const medido = conOtras(
      [
        { id: 'comun', cuota: 100_000, tomo: [150_000] },
        { id: 'otra', cuota: 100_000, tomo: [50_000] },
        { id: 'pasada', cuota: 100_000, tomo: [100_000], saldo: -50_000 },
      ],
      0,
    );

    expect(frenos(medido)).toEqual({ 'comun-noviembre': ['otra_orden', 0] });
  });
});
