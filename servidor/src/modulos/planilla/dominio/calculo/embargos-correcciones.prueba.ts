import { describe, expect, it } from 'vitest';
import {
  asignadoDe,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  entradaDeEjemplo,
  codigosDeAviso,
  diasDeJornal,
  entradaDeJornalero,
  montoDe,
  reciboDe,
  SEMANA,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { alimentos, conEmbargos, configuracionDe, descuento, lineaDe } from './embargos.soporte.js';

/* Sueldo de Q4,000.00 menos IGSS 4.83 % (Q193.20): la base embargable es de 380,680 centavos. */

describe('varias órdenes de alimentos (CT art. 97)', () => {
  it('entre todas no pasan del 50 % de la base', () => {
    const recibo = conEmbargos([
      alimentos({ id: 'a1', cuota: 150_000, fechaDeNotificacion: '2026-01-10' }),
      alimentos({ id: 'a2', cuota: 150_000, fechaDeNotificacion: '2026-02-10' }),
    ]);

    expect(lineaDe(recibo, 'a1').monto).toBe(150_000);
    expect(lineaDe(recibo, 'a2').monto).toBe(40_340);
    expect(lineaDe(recibo, 'a2').pendienteNoDescontado).toBe(109_660);
    expect(codigosDeAviso(recibo)).toContain('embargo_excede_limite');
  });

  it('la orden más antigua es la que se atiende primero', () => {
    const recibo = conEmbargos([
      alimentos({ id: 'nueva', cuota: 150_000, fechaDeNotificacion: '2026-02-10' }),
      alimentos({ id: 'vieja', cuota: 150_000, fechaDeNotificacion: '2026-01-10' }),
    ]);

    expect(lineaDe(recibo, 'vieja').monto).toBe(150_000);
    expect(lineaDe(recibo, 'nueva').monto).toBe(40_340);
  });
});

describe('alimentos atrasados: la antigüedad corre desde la notificación', () => {
  it('una deuda de menos de seis meses al notificarse sigue siendo de alimentos aunque pase el tiempo', () => {
    const recibo = conEmbargos([
      alimentos({ id: 'a1', cuota: 300_000, alimentosAtrasadosDesde: '2025-08-01', fechaDeNotificacion: '2026-01-10' }),
    ]);

    expect(lineaDe(recibo, 'a1').monto).toBe(190_340);
  });

  it('una deuda de más de seis meses al notificarse se trata como embargo común', () => {
    const recibo = conEmbargos([
      alimentos({ id: 'a1', cuota: 300_000, alimentosAtrasadosDesde: '2025-06-01', fechaDeNotificacion: '2026-01-10' }),
    ]);

    expect(lineaDe(recibo, 'a1').monto).toBe(133_238);
  });
});

describe('embargos comunes con su propia base (PE-3)', () => {
  const conAguinaldo = (descuentos: ReturnType<typeof descuento>[]) => {
    const { periodo } = entradaDeEjemplo();
    const asignados = [asignadoDe('sueldo_ordinario'), asignadoDe('aguinaldo', { valor: '4000.00' })];
    return conEmbargos(descuentos, { tramos: [tramoDe(periodo, CONDICION_DE_SUELDO, asignados)] });
  };

  it('el que no alcanza el aguinaldo no retiene más de lo que permite su propia base', () => {
    const recibo = conAguinaldo([
      descuento({ id: 'sin', cuota: 1_000_000, fechaDeNotificacion: '2026-01-05' }),
      descuento({ id: 'con', cuota: 1_000_000, alcanzaAguinaldoYBono14: true, fechaDeNotificacion: '2026-02-05' }),
    ]);

    expect(lineaDe(recibo, 'sin').monto).toBe(133_238);
    expect(lineaDe(recibo, 'con').monto).toBe(140_000);
  });

  it('si el que alcanza el aguinaldo va primero, el otro ya no tiene margen', () => {
    const recibo = conAguinaldo([
      descuento({ id: 'con', cuota: 1_000_000, alcanzaAguinaldoYBono14: true, fechaDeNotificacion: '2026-01-05' }),
      descuento({ id: 'sin', cuota: 1_000_000, fechaDeNotificacion: '2026-02-05' }),
    ]);

    expect(lineaDe(recibo, 'con').monto).toBe(273_238);
    expect(lineaDe(recibo, 'sin').monto).toBe(0);
    expect(codigosDeAviso(recibo)).toContain('embargo_sin_margen');
  });
});

describe('quien gana el mínimo o menos (CT art. 96 a)', () => {
  const jornalero = (descuentos: ReturnType<typeof descuento>[], minimoDiario: number | null) =>
    reciboDe(
      entradaDeJornalero({
        tramos: [tramoDe(SEMANA, CONDICION_DE_JORNAL, [asignadoDe('jornal')])],
        novedades: diasDeJornal(5),
        descuentos,
        minimoDiario,
      }),
    );

  it('con el mínimo exacto es inembargable por un embargo común y avisa sin margen', () => {
    const recibo = jornalero([descuento({ id: 'c1', cuota: 5_000 })], 11_000);

    expect(lineaDe(recibo, 'c1').monto).toBe(0);
    expect(codigosDeAviso(recibo)).toContain('embargo_sin_margen');
  });

  it('con el mínimo exacto los alimentos sí se retienen', () => {
    const recibo = jornalero([alimentos({ id: 'a1', cuota: 5_000 })], 11_000);

    expect(lineaDe(recibo, 'a1').monto).toBe(5_000);
  });

  it('si gana más del mínimo, el común se retiene', () => {
    const recibo = jornalero([descuento({ id: 'c1', cuota: 5_000 })], 10_000);

    expect(lineaDe(recibo, 'c1').monto).toBe(5_000);
  });

  it('sin mínimo conocido no se adivina: se retiene y se avisa', () => {
    const recibo = jornalero([descuento({ id: 'c1', cuota: 5_000 })], null);

    expect(lineaDe(recibo, 'c1').monto).toBe(5_000);
    expect(codigosDeAviso(recibo)).toContain('embargo_sin_minimo_conocido');
  });

  it('con total_con_piso la regla literal no aplica (manda el piso)', () => {
    const entrada = entradaDeJornalero({
      tramos: [tramoDe(SEMANA, CONDICION_DE_JORNAL, [asignadoDe('jornal')])],
      novedades: diasDeJornal(5),
      descuentos: [descuento({ id: 'c1', cuota: 5_000 })],
      minimoDiario: 11_000,
      configuracion: configuracionDe({ base: 'total_con_piso' }),
    });

    expect(montoDe(reciboDe(entrada), 'EMB_JUDICIAL')).toBe(0);
  });
});

describe('descuentos voluntarios y el inembargable (§3.10, pasos 4 a 6)', () => {
  const prestamo = (cuota: number) =>
    descuento({ id: 'p1', conceptoId: 'prestamo_de_tercero', clase: 'prestamo_de_tercero', cuota });

  it('un préstamo de tercero solo toma la parte embargable que dejan los embargos', () => {
    const recibo = conEmbargos([descuento({ id: 'c1', cuota: 100_000 }), prestamo(900_000)]);

    expect(montoDe(recibo, 'EMB_JUDICIAL')).toBe(100_000);
    expect(lineaDe(recibo, 'p1').monto).toBe(33_238);
    expect(lineaDe(recibo, 'p1').pendienteNoDescontado).toBe(866_762);
  });

  it('un anticipo no se limita por la parte embargable (CT art. 99)', () => {
    const anticipo = descuento({
      id: 'p2',
      conceptoId: 'anticipo',
      clase: 'anticipo',
      cuota: 200_000,
      saldo: 5_000_000,
    });
    const recibo = conEmbargos([anticipo]);

    expect(lineaDe(recibo, 'p2').monto).toBe(200_000);
  });

  it('una deuda con el patrono sí se limita por la parte embargable (CT art. 99, último párrafo)', () => {
    const deuda = descuento({
      id: 'p3',
      conceptoId: 'anticipo',
      clase: 'deuda_con_el_patrono',
      cuota: 200_000,
      saldo: 5_000_000,
    });
    const recibo = conEmbargos([deuda]);

    expect(lineaDe(recibo, 'p3').monto).toBe(133_238);
    expect(lineaDe(recibo, 'p3').pendienteNoDescontado).toBe(66_762);
  });
});
