import { describe, expect, it } from 'vitest';
import { NATURALEZAS } from '../naturalezas.js';
import { lineasMedidas, MARGEN, medida, medir, orden, PARAMETROS, SUELDO } from './disputa-de-embargos.soporte.js';
import { fechasPosibles } from './dudas-de-la-orden.js';
import { alimentos } from './embargos.soporte.js';
import { conceptoDe } from './entrada-de-ejemplo.soporte.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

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

  it('la orden continuada no compite con su continuación ni se suma a ella frente a otras', () => {
    const [a, reducida] = [orden('a', '2026-01-10'), orden('r', '2026-01-10', { cuota: 50_000 })];
    const b = orden('b', '2026-02-01');
    const ordenes = [medida(a), medida(reducida, { antecesoras: ['a'] }), medida(b)];

    expect(medir([reducida, b], { ordenes })).toEqual({ r: [50_000, 0], b: [50_000, 0] });
  });

  it('mientras la continuación no rige, la continuada sigue contando', () => {
    const [a, reducida] = [
      orden('a', '2026-01-10'),
      orden('r', '2026-01-10', { cuota: 50_000, fechaDeInicio: '2027-01-01' }),
    ];
    const b = orden('b', '2026-02-01');
    const ordenes = [medida(a), medida(reducida, { antecesoras: ['a'] }), medida(b)];

    expect(medir([b], { ordenes })).toEqual({ b: [70_000, 40_000] });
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

describe('alimentos que corren y en este recibo no piden nada (§43.5)', () => {
  const parametros = { ...PARAMETROS, embargoComunMaxPct: '35' };
  const cubiertos = alimentos({ id: 'x', forma: 'monto_mensual', cuota: 200_000, descontadoEnElMes: 200_000 });
  const comunes = [orden('a', '2026-01-10'), orden('b', '2026-01-10')];
  const DEL_MISMO_DIA = { a: [70_000, 40_000], b: [30_000, 0] };

  it.each([
    ['el mensual ya está cubierto', cubiertos],
    ['el saldo está en cero', alimentos({ id: 'x', cuota: 200_000, saldo: 0 })],
  ])('los comunes se miden con el tope adicional si %s', (_, x) => {
    expect(medir([x, ...comunes], { parametros })).toEqual(DEL_MISMO_DIA);
  });

  it('la orden anterior sin confirmar tampoco cobra completa', () => {
    const [a, b] = [orden('a', '2026-01-05'), orden('b', '2026-01-10')];
    const ordenes = [medida(a, { sinLugar: true }), medida(b)];

    expect(medir([cubiertos, a, b], { ordenes, parametros })).toEqual({ a: [70_000, 40_000], b: [30_000, 0] });
  });

  it('si no se sabe si son de alimentos o atrasos viejos, se toma el caso que menos deja seguro', () => {
    const x = { ...cubiertos, alimentosAtrasadosDesde: '2020-01-01' };
    const otrasFechas = fechasPosibles([x.fechaDeNotificacion], ['2026-01-01']);
    const ordenes = [medida(x, { otrasFechas }), ...comunes.map((d) => medida(d))];

    const lineas = lineasMedidas([x, ...comunes], { ordenes, parametros });

    expect(lineas.map((l) => [l.monto, l.medicionDeEmbargo!.enDisputa])).toEqual([
      [70_000, 40_000],
      [70_000, 40_000],
    ]);
    expect(lineas[0]!.medicionDeEmbargo!.datos.ordenes[0]).toEqual({
      descuentoId: 'x',
      pidio: 0,
      corrio: true,
      alimentos: 'en_duda',
    });
  });

  it('una orden de alimentos que todavía no empieza no cambia el tope', () => {
    const x = alimentos({ id: 'x', fechaDeInicio: '2027-01-01' });

    expect(medir([x, ...comunes], { parametros })).toEqual({ a: [70_000, 0], b: [70_000, 0] });
  });
});
