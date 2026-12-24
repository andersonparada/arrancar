import { describe, expect, it } from 'vitest';
import { NATURALEZAS } from '../naturalezas.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { conLaDisputaMedida } from './disputa-de-embargos.js';
import { fechasPosibles } from './dudas-de-la-orden.js';
import { alimentos, descuento } from './embargos.soporte.js';
import { calcularEmbargos } from './embargos.js';
import { embargosFijadosDe, sinLosYaFijados } from './embargos-fijados.js';
import { CATALOGO, conceptoDe } from './entrada-de-ejemplo.soporte.js';
import type { DescuentoDeCalculo, ReglasDeEmbargo } from './entrada.js';
import { lineaDe } from './lineas.js';
import type { OrdenParaMedir } from './orden-para-medir.js';
import type { LineaCalculada } from './salida.js';

/* Devengado Q10,000.00 y 10 % de embargo común: entre los comunes caben Q1,000.00. */
const SUELDO: LineaCalculada = lineaDe(
  conceptoDe('vacaciones_compensadas', {
    naturaleza: 'salario_ordinario',
    afectaciones: NATURALEZAS.salario_ordinario.afectaciones,
  }),
  { monto: 1_000_000, origen: 'sistema' },
);
const MARGEN = { lineas: [SUELDO], disponible: 1_000_000, retenido: 0, noSuperaElMinimo: false };
const PARAMETROS = {
  embargoAlimentosMaxPct: '50',
  embargoComunMaxPct: '10',
  embargoAdicionalConAlimentosPct: '10',
  embargoTotalMaxConAlimentosPct: '50',
};

const orden = (id: string, dia: string, cambios: Partial<DescuentoDeCalculo> = {}): DescuentoDeCalculo =>
  descuento({ id, cuota: 70_000, fechaDeNotificacion: dia, registradoEn: `${dia} ${id}`, ...cambios });

const medida = (dato: DescuentoDeCalculo, dudas: Partial<OrdenParaMedir> = {}): OrdenParaMedir => ({
  descuento: dato,
  pediria: null,
  sinLugar: false,
  otrasFechas: [],
  sinEfectoDesde: null,
  ...dudas,
});

function contextoDe(
  descuentos: DescuentoDeCalculo[],
  ordenesDeEmbargo: OrdenParaMedir[],
  embargos: ReglasDeEmbargo,
): ContextoDeEmbargos {
  return {
    entrada: {
      periodo: { desde: '2026-12-01', hasta: '2026-12-31' },
      complementaria: false,
      minimoDiario: null,
      descuentos,
      ordenesDeEmbargo,
      parametros: PARAMETROS,
      configuracion: { embargos },
    },
    conceptoPorId: new Map(CATALOGO.map((concepto) => [concepto.id, concepto])),
  };
}

/** Lo retenido y lo que de ello está en disputa, por orden; `ajustes` son líneas fijadas a mano. */
function medir(
  descuentos: DescuentoDeCalculo[],
  {
    ordenes = [] as OrdenParaMedir[],
    ajustes = {} as Record<string, number>,
    margen = MARGEN,
    parametros = PARAMETROS,
  } = {},
) {
  const contexto = contextoDe(descuentos, ordenes, {
    base: 'literal',
    combinacion: 'adicional',
    fueraDeLoPermitido: false,
  });
  contexto.entrada.parametros = parametros;
  const fijas = descuentos.flatMap((d) => {
    const monto = ajustes[d.id];
    if (monto === undefined) return [];
    const linea = lineaDe(conceptoDe('embargo_judicial'), {
      monto,
      origen: 'ajuste_manual',
      descuentoProgramadoId: d.id,
    });
    return [linea];
  });
  const fijados = embargosFijadosDe(contexto, fijas);
  const { lineas } = calcularEmbargos(sinLosYaFijados(contexto, fijas), { margen, fijados });
  const medidas = conLaDisputaMedida(contexto, { margen, lineas: [...fijas, ...lineas] });
  return Object.fromEntries(medidas.map((l) => [l.descuentoProgramadoId!, [l.monto, l.medicionDeEmbargo!.enDisputa]]));
}

describe('lo que está en disputa al calcular (§43.5)', () => {
  it('dos órdenes del mismo día: a cada una, yendo de última, le queda lo seguro', () => {
    expect(medir([orden('a', '2026-01-10'), orden('b', '2026-01-10')])).toEqual({
      a: [70_000, 40_000],
      b: [30_000, 0],
    });
  });

  it('con fechas distintas y confirmadas no hay disputa', () => {
    expect(medir([orden('a', '2026-01-05'), orden('b', '2026-01-10')])).toEqual({ a: [70_000, 0], b: [30_000, 0] });
  });

  it('subir a mano frena la diferencia y bajar no libera', () => {
    const dos = [orden('a', '2026-01-05'), orden('b', '2026-01-10')];
    expect(medir(dos, { ajustes: { a: 90_000 } })).toEqual({ a: [90_000, 20_000], b: [10_000, 0] });
    expect(medir(dos, { ajustes: { a: 50_000 } })).toEqual({ a: [50_000, 0], b: [50_000, 20_000] });
  });

  it('tres órdenes del mismo día frenan lo que no le toca seguro a ninguna', () => {
    const tres = ['a', 'b', 'c'].map((id) => orden(id, '2026-01-10', { cuota: 40_000 }));
    expect(medir(tres)).toEqual({ a: [40_000, 20_000], b: [40_000, 20_000], c: [20_000, 0] });
  });

  it('una orden anterior sin confirmar se frena también ella, y no toca lo de la primera', () => {
    const [a, b] = [orden('a', '2026-01-10'), orden('b', '2026-01-05')];
    expect(medir([a, b], { ordenes: [medida(a), medida(b, { sinLugar: true })] })).toEqual({
      a: [30_000, 0],
      b: [70_000, 40_000],
    });
  });

  it('una fecha en duda que mueve la clase cuenta en las dos y la orden se mide en la peor', () => {
    const x = alimentos({
      id: 'x',
      cuota: 70_000,
      fechaDeNotificacion: '2026-06-20',
      alimentosAtrasadosDesde: '2026-01-01',
    });
    const y = orden('y', '2026-01-10');
    const otrasFechas = fechasPosibles(['2026-12-01'], [x.alimentosAtrasadosDesde]);
    const ordenes = [medida(x, { sinLugar: true, otrasFechas }), medida(y)];

    expect(medir([x, y], { ordenes })).toEqual({ x: [70_000, 40_000], y: [70_000, 40_000] });
  });

  it('terminar por autorizar frena lo que la orden retiene desde que dejaría de retener', () => {
    const dos = [orden('a', '2026-01-05'), orden('b', '2026-01-10')];
    const ordenes = [medida(dos[0]!, { sinEfectoDesde: '2026-12-15' }), medida(dos[1]!)];

    expect(medir(dos, { ordenes })).toEqual({ a: [70_000, 70_000], b: [30_000, 0] });
    const despues = [medida(dos[0]!, { sinEfectoDesde: '2027-01-15' }), ordenes[1]!];
    expect(medir(dos, { ordenes: despues })).toEqual({ a: [70_000, 0], b: [30_000, 0] });
  });

  it('bajar la cuota o correr el inicio, antes de calcular, frena lo que dejaría de retener', () => {
    const a = orden('a', '2026-01-05');
    const conPedido = (pediria: DescuentoDeCalculo) => medir([a], { ordenes: [medida(a, { pediria })] });

    expect(conPedido({ ...a, cuota: 20_000 })).toEqual({ a: [70_000, 50_000] });
    expect(conPedido({ ...a, fechaDeInicio: '2027-01-01' })).toEqual({ a: [70_000, 70_000] });
  });

  it('con un cambio de los alimentos pendiente, el común frena lo que retendría de más', () => {
    const x = alimentos({ id: 'x', cuota: 10_000, fechaDeNotificacion: '2026-01-05' });
    const y = orden('y', '2026-01-10');
    const sinCambio = medir([x, y]);
    const ordenes = [medida(x, { pediria: { ...x, cuota: 500_000 } }), medida(y)];

    expect(sinCambio).toEqual({ x: [10_000, 0], y: [70_000, 0] });
    expect(medir([x, y], { ordenes })).toEqual({ x: [10_000, 0], y: [70_000, 70_000] });
  });

  it('una orden cerrada que todavía cuenta va delante aunque ya no retenga', () => {
    const cerrada = orden('z', '2026-01-02');
    const a = orden('a', '2026-01-05');

    expect(medir([a], { ordenes: [medida(cerrada), medida(a)] })).toEqual({ a: [70_000, 40_000] });
  });
});

describe('un cambio pendiente que solo toca lo que la orden alcanza', () => {
  const BONIFICACION: LineaCalculada = lineaDe(
    conceptoDe('vacaciones_compensadas', {
      naturaleza: 'bonificacion_incentivo',
      afectaciones: NATURALEZAS.bonificacion_incentivo.afectaciones,
    }),
    { monto: 100_000, origen: 'sistema' },
  );
  const margen = { ...MARGEN, lineas: [SUELDO, BONIFICACION], disponible: 1_100_000 };

  it('si lo amplía, frena en las de atrás lo que la de delante tomaría', () => {
    const a = orden('a', '2026-01-05', { cuota: 500_000 });
    const b = orden('b', '2026-01-10', { cuota: 500_000, incluyeBonificacion: true });
    const ordenes = [medida(a, { pediria: { ...a, incluyeBonificacion: true } }), medida(b)];

    expect(medir([a, b], { ordenes, margen })).toEqual({ a: [100_000, 0], b: [10_000, 10_000] });
  });

  it('si sube lo pedido y reduce el alcance, se mide con la versión que menos retendría', () => {
    const a = orden('a', '2026-01-05', { cuota: 500_000, incluyeBonificacion: true });
    const pediria = { ...a, cuota: 600_000, incluyeBonificacion: false };

    expect(medir([a], { ordenes: [medida(a, { pediria })], margen })).toEqual({ a: [110_000, 10_000] });
  });
});

describe('dudas en varias órdenes: cada solicitud se autoriza sola (§43.5)', () => {
  const parametros = { ...PARAMETROS, embargoComunMaxPct: '35' };
  const RECIENTES = '2026-01-01';
  const VIEJOS = '2020-01-01';

  /** Unos alimentos con atrasos que una solicitud pendiente puede pasar a los `otros`, y por eso de clase. */
  function conAtrasos(id: string, cambios: { cuota: number; hoy: string; otros: string }) {
    const { cuota, hoy, otros } = cambios;
    const dato = alimentos({ id, cuota, fechaDeNotificacion: '2026-01-05', alimentosAtrasadosDesde: hoy });
    return { dato, dudosa: medida(dato, { otrasFechas: fechasPosibles(['2026-01-05'], [otros]) }) };
  }

  it('una segunda solicitud, en otra orden, no baja la disputa del común', () => {
    const cambios = { cuota: 50_000, hoy: VIEJOS, otros: RECIENTES };
    const [x, y] = [conAtrasos('x', cambios), conAtrasos('y', cambios)];
    const z = orden('z', '2026-01-10', { cuota: 300_000 });
    const descuentos = [x.dato, y.dato, z];

    const una = medir(descuentos, { ordenes: [x.dudosa, medida(y.dato), medida(z)], parametros });
    const dos = medir(descuentos, { ordenes: [x.dudosa, y.dudosa, medida(z)], parametros });

    expect(una['z']).toEqual([250_000, 200_000]);
    expect(dos['z']).toEqual([250_000, 200_000]);
  });

  it('una orden queda en alimentos y la otra pasa delante del común', () => {
    const cambios = { cuota: 100_000, hoy: RECIENTES, otros: VIEJOS };
    const [p, q] = [conAtrasos('p', cambios), conAtrasos('q', cambios)];
    const m = orden('m', '2026-01-10', { cuota: 350_000 });
    const ordenes = [p.dudosa, q.dudosa, medida(m)];

    expect(medir([p.dato, q.dato, m], { ordenes, parametros })['m']).toEqual([100_000, 100_000]);
  });
});

describe('el tope de combinaciones', () => {
  /** Órdenes del mismo día, cada una con un cambio de cuota por autorizar. */
  function pendientes(cuantas: number) {
    const descuentos = Array.from({ length: cuantas }, (_, i) => orden(`o${i}`, '2026-01-10', { cuota: 10_000 }));
    const ordenes = descuentos.map((d) => medida(d, { pediria: { ...d, cuota: 5_000 } }));
    return medir(descuentos, { ordenes });
  }

  it('hasta el tope se miden todas', () => {
    expect(pendientes(6)['o0']).toEqual([10_000, 5_000]);
  });

  it('pasado el tope no se enumeran y todo lo retenido queda en disputa', () => {
    const medidas = Object.values(pendientes(24));

    expect(medidas).toHaveLength(24);
    expect(medidas.every(([monto, enDisputa]) => enDisputa === monto)).toBe(true);
    expect(medidas.some(([monto]) => monto! > 0)).toBe(true);
  });
});
