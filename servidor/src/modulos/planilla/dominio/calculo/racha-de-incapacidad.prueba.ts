import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeJornalero,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { AsuetoDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import { calcularRecibo } from './motor.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** Semanas de lunes a domingo desde el 2 de marzo de 2026; el domingo no se anota. */
const DOS_SEMANAS = { desde: '2026-03-02', hasta: '2026-03-15' };
const SEGUNDA = { desde: '2026-03-09', hasta: '2026-03-15' };
const PRIMER_DIA = 'PRIMER_DIA_INCAP';

const asueto = (fecha: string): AsuetoDeCalculo => ({
  fecha,
  nombre: 'Asueto de prueba',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
});

const suspension = (fecha: string, cantidad = '1'): NovedadDeCalculo =>
  novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: 'suspension_igss', conceptoId: null, cantidad });

/** Un día de incapacidad por cada fecha seguida, como los deja la captura. */
const porDia = (desde: number, cuantos: number): NovedadDeCalculo[] =>
  Array.from({ length: cuantos }, (_, i) => suspension(`2026-03-${String(desde + i).padStart(2, '0')}`));

const entradaDe = (periodo: typeof DOS_SEMANAS, cambios: Partial<EntradaDeCalculo>) =>
  entradaDeJornalero({
    periodo,
    tramos: [tramoDe(periodo, CONDICION_DE_JORNAL, [asignadoDe('jornal')])],
    novedadesPrevias: diasDeJornal(6, '2026-02-23'),
    ...cambios,
  });

const lineas = (entrada: EntradaDeCalculo, codigo: string) =>
  reciboDe(entrada).lineas.filter((linea) => linea.codigo === codigo);

const fechasDelPrimerDia = (entrada: EntradaDeCalculo) => lineas(entrada, PRIMER_DIA).map(({ fecha }) => fecha);

describe('la racha anotada de lunes a sábado (SUSP-1)', () => {
  it('en una novedad de 6 días por semana paga un solo primer día', () => {
    const entrada = entradaDe(DOS_SEMANAS, {
      novedades: [suspension('2026-03-02', '6'), suspension('2026-03-09', '6')],
    });

    expect(fechasDelPrimerDia(entrada)).toEqual(['2026-03-02']);
  });

  it('en novedades de un día paga un solo primer día', () => {
    const entrada = entradaDe(DOS_SEMANAS, { novedades: [...porDia(2, 6), ...porDia(9, 6)] });

    expect(fechasDelPrimerDia(entrada)).toEqual(['2026-03-02']);
  });

  it('la segunda semana, en su propia planilla, no paga nada', () => {
    const entrada = entradaDe(SEGUNDA, {
      novedadesPrevias: porDia(2, 6),
      novedades: porDia(9, 6),
    });

    expect(calcularRecibo(entrada)).toMatchObject({ hayRecibo: false });
  });

  it('trabajar el domingo corta la racha', () => {
    const entrada = entradaDe(DOS_SEMANAS, {
      novedades: [...porDia(2, 6), novedadDe({ fecha: '2026-03-08' }), ...porDia(9, 6)],
    });

    expect(fechasDelPrimerDia(entrada)).toEqual(['2026-03-02', '2026-03-09']);
  });

  it('un asueto sin anotar en medio queda dentro: no se paga ni abre otra racha', () => {
    const entrada = entradaDe(DOS_SEMANAS, {
      novedades: [...porDia(4, 2), suspension('2026-03-07')],
      asuetos: [asueto('2026-03-06')],
    });

    expect(fechasDelPrimerDia(entrada)).toEqual(['2026-03-04']);
    expect(lineas(entrada, 'ASUETO')).toEqual([]);
    expect(codigosDeAviso(reciboDe(entrada))).toContain('asueto_en_suspension');
  });

  it('el asueto del lunes, con el sábado anterior y el martes anotados, tampoco', () => {
    const entrada = entradaDe(DOS_SEMANAS, {
      novedades: [...porDia(2, 6), ...porDia(10, 2)],
      asuetos: [asueto('2026-03-09')],
    });

    expect(fechasDelPrimerDia(entrada)).toEqual(['2026-03-02']);
    expect(lineas(entrada, 'ASUETO')).toEqual([]);
  });

  it('el asueto que se paga como primer día pide confirmar la regla', () => {
    const entrada = entradaDe(DOS_SEMANAS, { novedades: porDia(4, 2), asuetos: [asueto('2026-03-04')] });

    expect(codigosDeAviso(reciboDe(entrada))).toContain('asueto_en_incapacidad_pagado');
  });
});

describe('la racha y lo que otras planillas ya hicieron (SUSP-1)', () => {
  const complementaria = (cambios: Partial<EntradaDeCalculo>) =>
    entradaDe(
      { desde: '2026-03-02', hasta: '2026-03-08' },
      { complementaria: true, condicionesDeOtrasFechas: [], ...cambios },
    );

  const tarde = (primerDia: Map<string, number>) =>
    complementaria({
      novedades: [...diasDeJornal(1), suspension('2026-03-03', '6')],
      yaPagado: { ...NADA_PAGADO, novedades: [suspension('2026-03-09', '6')], primerDia },
    });

  it('el comienzo anotado tarde no se paga si la semana siguiente ya pagó el primer día de la racha', () => {
    expect(fechasDelPrimerDia(tarde(new Map([['2026-03-09', 11_000]])))).toEqual([]);
  });

  it('el comienzo anotado tarde se paga si la semana siguiente tomó la racha sin pagar su primer día', () => {
    expect(fechasDelPrimerDia(tarde(new Map()))).toEqual(['2026-03-03']);
  });

  it.each([
    { caso: 'el mismo período', fecha: '2026-03-04', desde: '2026-03-03', cantidad: '3' },
    { caso: 'la semana siguiente', fecha: '2026-03-09', desde: '2026-03-07', cantidad: '2' },
  ])('el comienzo anotado tarde no se paga si el asueto de $caso fue el primer día pagado', (datos) => {
    const { fecha, desde, cantidad } = datos;
    const entrada = complementaria({
      novedades: [...diasDeJornal(1), suspension(desde, cantidad)],
      asuetos: [asueto(fecha)],
      yaPagado: { ...NADA_PAGADO, novedades: [suspension(fecha, '2')], asuetosEnSuspension: new Set([fecha]) },
    });

    expect(fechasDelPrimerDia(entrada)).toEqual([]);
    expect(codigosDeAviso(reciboDe(entrada))).not.toContain('primer_dia_ya_pagado');
  });

  it('avisa si trae trabajo de la fecha que otra planilla pagó como primer día', () => {
    const entrada = complementaria({
      novedades: diasDeJornal(1, '2026-03-03'),
      yaPagado: {
        ...NADA_PAGADO,
        novedades: [suspension('2026-03-03', '2')],
        primerDia: new Map([['2026-03-03', 11_000]]),
      },
    });

    expect(reciboDe(entrada).avisos).toContainEqual({ codigo: 'primer_dia_ya_pagado', detalle: '2026-03-03' });
  });
});
