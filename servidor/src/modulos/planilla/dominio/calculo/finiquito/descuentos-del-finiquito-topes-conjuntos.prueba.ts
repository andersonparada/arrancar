import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../entrada.js';
import {
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  deuda,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';

/** PL-8f, octava revisión: cada porcentaje legal se comprueba sobre la base propia y sobre la unión, y manda el menor. */
const SALARIO = delSistema('vacaciones_compensadas', 100_000);
const INDEMNIZACION = deIndemnizacion(1_000_000);
const AGUINALDO = delSistema('aguinaldo', 100_000);
const TODO = { alcanzaIndemnizacion: true, alcanzaAguinaldoYBono14: true };

const porciento = (porcentaje: string) => ({ enLaLiquidacion: 'porcentaje_de_la_orden' as const, porcentaje });
const a = (porcentaje: string, cambios: Partial<DescuentoDeCalculo> = {}) =>
  deAlimentos('a', { ...TODO, ...porciento(porcentaje), ...cambios });
const b = (porcentaje: string, cambios: Partial<DescuentoDeCalculo> = {}) =>
  deAlimentos('b', { ...porciento(porcentaje), fechaDeNotificacion: '2026-01-20', ...cambios });

const recibo = (descuentos: DescuentoDeCalculo[], lineas = [SALARIO, INDEMNIZACION]) =>
  reciboCon(lineas, datosDe(descuentos));
const monto = (calculado: ReturnType<typeof recibo>, id: string) => deId(calculado, id)?.monto ?? 0;
const anticipo = () => deuda('anticipo', 'anticipo', 500_000);
const delPatrono = () => deuda('patrono', 'deuda_con_el_patrono', 500_000);

describe('topes de embargos con distinto alcance (CT arts. 96 y 97)', () => {
  it('lo que una orden toma de la indemnización no le quita el tope a la que solo alcanza el salario', () => {
    const descuentos = [a('30'), b('20')];
    const conAnticipo = recibo([...descuentos, anticipo()]);
    const conDeuda = recibo([...descuentos, delPatrono()]);

    expect([monto(conAnticipo, 'a'), monto(conAnticipo, 'b'), monto(conAnticipo, 'anticipo')]).toEqual([
      330_000, 20_000, 80_000,
    ]);
    expect(monto(conDeuda, 'patrono')).toBe(15_000);
  });

  it('los alimentos sobre la indemnización dejan al embargo común su porcentaje adicional del salario', () => {
    const descuentos = [a('30'), comun('c', { fechaDeNotificacion: '2026-01-20' })];
    const conAnticipo = recibo([...descuentos, anticipo()]);
    const conDeuda = recibo([...descuentos, delPatrono()]);

    expect([monto(conAnticipo, 'a'), monto(conAnticipo, 'c'), monto(conAnticipo, 'anticipo')]).toEqual([
      330_000, 10_000, 90_000,
    ]);
    expect(monto(conDeuda, 'patrono')).toBe(25_000);
  });

  it('el tope conjunto impide pasar del 50 % aunque la segunda orden tenga margen propio', () => {
    const calculado = recibo([a('50'), b('20')]);

    expect([monto(calculado, 'a'), monto(calculado, 'b')]).toEqual([550_000, 0]);
    expect(codigos(calculado)).toContain('embargo_sin_margen');
    expect(calculado.avisos).toContainEqual({ codigo: 'embargo_sin_margen', detalle: 'b', causa: 'limite_legal' });
  });

  it('notificada antes la orden del salario, el total es el mismo', () => {
    const calculado = recibo([a('50', { fechaDeNotificacion: '2026-01-25' }), b('20')]);

    expect([monto(calculado, 'b'), monto(calculado, 'a')]).toEqual([20_000, 530_000]);
  });

  it('con una indemnización pequeña no se llega al 75 %', () => {
    const calculado = recibo([a('50'), b('50')], [SALARIO, deIndemnizacion(100_000)]);

    expect([monto(calculado, 'a'), monto(calculado, 'b')]).toEqual([100_000, 0]);
  });

  it('dos comunes con alimentos no pasan entre los dos del porcentaje adicional de lo que alcanzan', () => {
    const calculado = recibo(
      [
        b('20'),
        comun('c1', { alcanzaAguinaldoYBono14: true, fechaDeNotificacion: '2026-02-01' }),
        comun('c2', { fechaDeNotificacion: '2026-02-02' }),
      ],
      [SALARIO, AGUINALDO],
    );

    expect([monto(calculado, 'b'), monto(calculado, 'c1'), monto(calculado, 'c2')]).toEqual([20_000, 20_000, 0]);
    expect(deId(calculado, 'c1')?.repartoPorFuente).toMatchObject({ aguinaldo: 20_000, salarial: 0 });
  });

  it('dos comunes sin alimentos: el que solo alcanza el salario conserva su margen sobre la unión', () => {
    const calculado = recibo(
      [
        comun('c1', { alcanzaAguinaldoYBono14: true, ...porciento('20') }),
        comun('c2', { fechaDeNotificacion: '2026-02-02' }),
      ],
      [SALARIO, AGUINALDO],
    );

    expect([monto(calculado, 'c1'), monto(calculado, 'c2')]).toEqual([40_000, 30_000]);
  });
});

describe('embargo fijado a mano: se mide igual que lo calculado y guarda su reparto', () => {
  const fijada = (id: 'a' | 'b', fija: number) => {
    const calculado = recibo([a('30'), b('20')]);
    const lineas = calculado.lineas.map((linea) =>
      linea.descuentoProgramadoId === id ? { ...linea, origen: 'ajuste_manual' as const, monto: fija } : linea,
    );
    return reciboCon(
      lineas.filter((linea) => linea.tipo === 'ingreso' || linea.origen !== 'sistema'),
      datosDe([a('30'), b('20')]),
    );
  };

  it('lo que el sistema calcula no se bloquea al fijarlo a mano', () => {
    const calculado = fijada('b', 20_000);

    expect(codigos(calculado)).not.toContain('embargo_fijado_excede_limite');
    expect(deId(calculado, 'b')?.repartoPorFuente).toMatchObject({ salarial: 20_000 });
    expect(monto(calculado, 'a')).toBe(330_000);
  });

  it('pasar del tope propio sí bloquea', () => {
    expect(codigos(fijada('b', 50_100))).toContain('embargo_fijado_excede_limite');
  });
});
