import { describe, expect, it } from 'vitest';
import { calcularComplementos } from './complementos.js';
import { DIAS, dia, entradaDelCaso, jornalDe, tarea, type Caso } from './complementos.soporte.js';
import { crearContexto } from './contexto.js';
import { diasDeLosTramos } from './dias.js';
import { SEMANA, asignadoDe, codigosDeAviso, montoDe, reciboDe, tramoDe } from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo, ConceptoAsignado } from './entrada.js';
import { noSuperaElMinimo } from './minimo.js';

/** Lo que la condición ya paga por día: el dictamen del contador sobre especie y montos (PL-DIA §19.3). */
const complementos = (caso: Caso) =>
  calcularComplementos(crearContexto(entradaDelCaso(caso))).lineas.map(({ fecha, monto }) => [fecha, monto]);

const soloMontos = (caso: Caso) => complementos(caso).map(([, monto]) => monto);

const fijo = (valor: string, proporcional = false) => asignadoDe('sueldo_ordinario', { valor }, { proporcional });

const destajoConMontos: CondicionDeCalculo = {
  ...jornalDe(0),
  tipoDePago: 'destajo',
  salarioBase: null,
  unidadDelSalario: null,
};

const tareasDe = (precio: string, fechas: readonly string[] = DIAS) => fechas.map((fecha) => tarea(precio, { fecha }));

describe('parte diaria de la condición: lo contado nunca pasa de lo pagado', () => {
  it('cambio de condición a media semana: cada día cuenta el valor que se paga, el del último tramo', () => {
    const tramos = [
      tramoDe({ desde: SEMANA.desde, hasta: '2026-03-04' }, destajoConMontos, [fijo('420.00')]),
      tramoDe({ desde: '2026-03-05', hasta: SEMANA.hasta }, destajoConMontos, [fijo('210.00')]),
    ];
    const caso = { novedades: tareasDe('90.0000'), cambios: { tramos } };

    expect(soloMontos(caso)).toEqual(Array<number>(6).fill(636));
    expect(montoDe(reciboDe(entradaDelCaso(caso)), 'SUELDO')).toBe(21_000);
  });

  it('con dos días trabajados el bono de Q210 sigue siendo de Q30 por día', () => {
    const tramos = [tramoDe(SEMANA, destajoConMontos, [fijo('210.00')])];

    expect(soloMontos({ novedades: tareasDe('90.0000', DIAS.slice(0, 2)), cambios: { tramos } })).toEqual([636, 636]);
  });

  it('un sueldo semanal no proporcional en quincena se reparte entre los días del período', () => {
    const periodo = { desde: '2026-03-01', hasta: '2026-03-15' };
    const mixto: CondicionDeCalculo = {
      ...jornalDe(70_000),
      tipoDePago: 'mixto',
      unidadDelSalario: 'semana',
    };
    const sueldo = asignadoDe('sueldo_ordinario', {}, { proporcional: false });
    const caso = {
      novedades: tareasDe('50.0000', ['2026-03-02']),
      cambios: { periodo, periodicidad: 'quincenal' as const, tramos: [tramoDe(periodo, mixto, [sueldo])] },
    };

    // Q700 entre 15 días son Q46.66; Q126.36 − Q50.00 − Q46.66.
    expect(soloMontos(caso)).toEqual([2_970]);
  });

  it('con mes comercial, el día 31 no hace que se cuente más de lo que se paga', () => {
    const periodo = { desde: '2026-03-16', hasta: '2026-03-31' };
    const tramos = [tramoDe(periodo, destajoConMontos, [fijo('160.00')])];
    const fechas = Array.from({ length: 16 }, (_, i) => `2026-03-${16 + i}`);
    const caso = {
      novedades: tareasDe('100.0000', fechas),
      cambios: { periodo, periodicidad: 'quincenal' as const, tramos },
    };

    expect(soloMontos(caso).every((monto) => monto === 1_636)).toBe(true);
  });

  it('la parte diaria se redondea hacia abajo: Q98.25 no produce un «bajo el mínimo» falso', () => {
    const condicion = jornalDe(10_000);
    const tramos = [tramoDe(SEMANA, condicion, [asignadoDe('jornal'), fijo('98.25', true)])];
    const caso = {
      novedades: DIAS.map((fecha) => dia({ fecha })),
      cambios: { tramos, minimoDiario: 12_636 },
    };
    const recibo = reciboDe(entradaDelCaso(caso));

    expect(soloMontos(caso)).toEqual(Array<number>(6).fill(1_233));
    expect(montoDe(recibo, 'SUELDO')).toBe(8_421);
    expect(codigosDeAviso(recibo)).not.toContain('salario_bajo_el_minimo');
  });
});

const alimentos = (valor: string, consentimientoEn = '2026-01-01'): ConceptoAsignado =>
  asignadoDe('especie_alimentos_campo', { valor, consentimientoEn });

const agricola = (condicion: CondicionDeCalculo): CondicionDeCalculo => ({ ...condicion, actividad: 'agricola' });

describe('parte diaria de la condición: alimentos en especie', () => {
  it('antes del consentimiento los alimentos no cuentan', () => {
    const tramos = [
      tramoDe(SEMANA, agricola(jornalDe(10_000)), [asignadoDe('jornal'), alimentos('200.00', '2026-03-05')]),
    ];
    const caso = { novedades: DIAS.map((fecha) => dia({ fecha, minimoDiario: 12_464 })), cambios: { tramos } };

    expect(complementos(caso)).toEqual(DIAS.slice(0, 3).map((fecha) => [fecha, 2_464]));
  });

  const completado = () => {
    const tramos = [tramoDe(SEMANA, agricola(destajoConMontos), [alimentos('245.00')])];
    return entradaDelCaso({ novedades: tareasDe('90.0000', DIAS.slice(0, 1)), cambios: { tramos } });
  };

  it('quien fue completado justo al mínimo sigue ganando el mínimo ante un embargo: el tope va antes de complementos', () => {
    const entrada = completado();
    const contexto = crearContexto(entrada);
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'COMPL_MINIMO')).toBe(936);
    expect(noSuperaElMinimo(contexto, diasDeLosTramos(contexto), recibo.lineas)).toBe(true);
    expect(codigosDeAviso(recibo)).not.toContain('salario_bajo_el_minimo');
  });

  it('avisa sin bloquear cuando los alimentos pasan del tope', () => {
    expect(codigosDeAviso(reciboDe(completado()))).toContain('especie_sobre_el_tope');
  });
});
