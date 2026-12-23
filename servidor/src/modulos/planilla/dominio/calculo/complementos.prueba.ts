import { describe, expect, it } from 'vitest';
import { calcularComplementos } from './complementos.js';
import { crearContexto } from './contexto.js';
import {
  DIAS,
  LUNES,
  MINIMO_2026,
  dia,
  entradaDelCaso,
  horas,
  jornalDe,
  tarea,
  type Caso,
} from './complementos.soporte.js';
import { codigosDeAviso, montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';

/** Los casos de `docs/modulos/diseno-dia-de-la-cuadrilla.md` §17 que son de los complementos (PL-DIA-2a). */
const recibo = (caso: Caso) => reciboDe(entradaDelCaso(caso));

const lineas = (caso: Caso, codigo: string) => recibo(caso).lineas.filter((linea) => linea.codigo === codigo);

const complementosDe = (caso: Caso) => calcularComplementos(crearContexto(entradaDelCaso(caso)));

/** Un día a destajo de Q80 y cinco de Q150. */
const semanaDeDestajo = (minimoDiario: number) =>
  DIAS.map((fecha, i) => tarea(i === 0 ? '80.0000' : '150.0000', { fecha, minimoDiario }));

const montos = (caso: Caso, ...codigos: string[]) => {
  const calculado = recibo(caso);
  return codigos.map((codigo) => montoDe(calculado, codigo));
};

describe('motor: complemento al salario mínimo por fecha', () => {
  it('caso 1 (2026): complemento Q39.21, base de la semana Q869.21 y séptimo Q144.87', () => {
    const caso = { novedades: semanaDeDestajo(MINIMO_2026) };

    expect(montos(caso, 'COMPL_MINIMO', 'SEPTIMO')).toEqual([3_921, 14_487]);
    expect(lineas(caso, 'SEPTIMO')[0]?.base).toBe(86_921);
    expect(lineas(caso, 'COMPL_MINIMO')).toMatchObject([{ fecha: LUNES, tiempoPerdido: null, cantidad: null }]);
  });

  it('caso 2 (2027): complemento Q46.36, base Q876.36 y séptimo Q146.06', () => {
    const caso = { novedades: semanaDeDestajo(12_636) };

    expect(montos(caso, 'COMPL_MINIMO', 'SEPTIMO')).toEqual([4_636, 14_606]);
    expect(lineas(caso, 'SEPTIMO')[0]?.base).toBe(87_636);
  });

  it('caso 3: la semana que cruza el año usa el mínimo de su fecha cada día, también al revisar el promedio', () => {
    const periodo = { desde: '2026-12-28', hasta: '2027-01-03' };
    const caso = {
      novedades: [
        tarea('80.0000', { fecha: '2026-12-30', minimoDiario: MINIMO_2026 }),
        tarea('80.0000', { fecha: '2027-01-02' }),
      ],
      cambios: { periodo, fechaAncla: '2026-12-28', minimoDiario: 12_636 },
    };

    expect(lineas(caso, 'COMPL_MINIMO').map(({ fecha, monto }) => [fecha, monto])).toEqual([
      ['2026-12-30', 3_921],
      ['2027-01-02', 4_636],
    ]);
    expect(codigosDeAviso(recibo(caso))).not.toContain('salario_bajo_el_minimo');
  });

  it('caso 4: 8 horas a Q12 cuentan un día (Q96.00 + Q30.36); seis días dan séptimo de Q126.36', () => {
    const novedades = DIAS.map((fecha) => horas('8.00', { fecha, precio: '12.0000' }));
    const calculado = recibo({ novedades });

    expect(calculado.diasLaborados).toBe('6.00');
    expect(montos({ novedades: novedades.slice(0, 1) }, 'HORA_ORD', 'COMPL_MINIMO')).toEqual([9_600, 3_036]);
    expect(montoDe(calculado, 'SEPTIMO')).toBe(12_636);
  });

  it('caso 10: medio día acordado, Q50 a destajo: complemento Q13.18 y medio día', () => {
    const caso = { novedades: [tarea('50.0000', { fecha: LUNES, parteDelDia: '0.5000' })] };

    expect(montos(caso, 'COMPL_MINIMO')).toEqual([1_318]);
    expect(recibo(caso).diasLaborados).toBe('0.50');
  });

  const cortado = [tarea('50.0000', { fecha: LUNES, parteDelDia: '0.5000', parteGarantizada: '1.0000' })];

  it('caso 11: el mismo, cortado por la empresa: Q76.36, un día y Q63.18 de tiempo perdido', () => {
    const caso = { novedades: cortado };

    expect(lineas(caso, 'COMPL_MINIMO')).toMatchObject([{ monto: 7_636, tiempoPerdido: 6_318 }]);
    expect(recibo(caso).diasLaborados).toBe('1.00');
  });

  it('caso 26: con las dos variables apagadas se pagan los Q63.18 del tiempo perdido y quedan Q13.18', () => {
    const caso: Caso = { novedades: cortado, reglas: { complementoAlMinimo: 'apagado', pisoDelJornal: false } };

    expect(montos(caso, 'COMPL_MINIMO')).toEqual([6_318]);
    expect(complementosDe(caso).sinPagar).toEqual([
      { fecha: LUNES, clave: 'complemento_salario_minimo', monto: 1_318 },
    ]);
  });

  it('caso 16: apagado, el caso 1 no lleva línea y quedan Q39.21 sin pagar', () => {
    const caso: Caso = { novedades: semanaDeDestajo(MINIMO_2026), reglas: { complementoAlMinimo: 'apagado' } };

    expect(lineas(caso, 'COMPL_MINIMO')).toEqual([]);
    expect(complementosDe(caso).sinPagar).toEqual([
      { fecha: LUNES, clave: 'complemento_salario_minimo', monto: 3_921 },
    ]);
  });

  it('las bases del recibo incluyen los complementos (caso 18, para liquidar después)', () => {
    const { bases } = recibo({ novedades: semanaDeDestajo(MINIMO_2026) });
    const todo = 8_000 + 5 * 15_000 + 3_921 + 14_487;

    expect([bases.seguridadSocial, bases.ordinaria, bases.indemnizacion, bases.vacaciones]).toEqual([
      todo,
      todo,
      todo,
      todo,
    ]);
  });

  it('sin el mínimo de la fecha no se adivina: avisa y no completa', () => {
    const caso = { novedades: [tarea('80.0000', { fecha: LUNES, minimoDiario: null })] };

    expect(lineas(caso, 'COMPL_MINIMO')).toEqual([]);
    expect(recibo(caso).avisos).toContainEqual({ codigo: 'sin_minimo_para_la_fecha', detalle: LUNES });
  });

  it('a quien cobra sueldo no se le completa por fecha', () => {
    const condicion = { ...jornalDe(100_000), tipoDePago: 'sueldo' as const, unidadDelSalario: 'mes' as const };

    expect(lineas({ condicion, novedades: [tarea('1.0000', { fecha: LUNES })] }, 'COMPL_MINIMO')).toEqual([]);
  });

  it.each([
    { nombre: 'mixta de 7 horas: 3.5 h son medio día', jornada: 'mixta' as const, cantidad: '3.50', falta: 2_818 },
    { nombre: 'nocturna de 6 horas: 3 h son medio día', jornada: 'nocturna' as const, cantidad: '3.00', falta: 3_318 },
  ])('jornada $nombre', ({ jornada, cantidad, falta }) => {
    const caso = {
      condicion: { ...jornalDe(0), tipoDePago: 'destajo' as const, salarioBase: null, jornada },
      novedades: [horas(cantidad, { fecha: LUNES, precio: '10.0000' })],
    };

    expect(recibo(caso).diasLaborados).toBe('0.50');
    expect(montos(caso, 'COMPL_MINIMO')).toEqual([falta]);
  });

  it('en jornada parcial de 22 horas el mínimo del día es la mitad', () => {
    const condicion = {
      ...jornalDe(0),
      tipoDePago: 'destajo' as const,
      salarioBase: null,
      jornada: 'parcial' as const,
      horasSemanales: '22.0',
    };
    const caso = { condicion, novedades: [tarea('50.0000', { fecha: LUNES })] };

    expect(montos(caso, 'COMPL_MINIMO')).toEqual([1_318]);
  });
});

describe('motor: complemento al jornal pactado', () => {
  const jornal130 = jornalDe(13_000);

  it('caso 9: hace tareas por Q90: Q36.36 al mínimo y Q3.64 al jornal, Q130.00', () => {
    const caso = { condicion: jornal130, novedades: [tarea('90.0000', { fecha: LUNES })] };

    expect(montos(caso, 'DESTAJO', 'COMPL_MINIMO', 'COMPL_JORNAL')).toEqual([9_000, 3_636, 364]);
  });

  const jornalBajo = { condicion: jornalDe(11_921), novedades: [dia({ fecha: LUNES })] };

  it('caso 20: jornal de Q119.21 en 2027: con todos, Q7.15 más', () => {
    expect(montos(jornalBajo, 'JORNAL', 'COMPL_MINIMO', 'COMPL_JORNAL')).toEqual([11_921, 715, 0]);
  });

  it('caso 20: con destajo_y_horas, el aviso de siempre y ninguna línea', () => {
    const caso = {
      ...jornalBajo,
      reglas: { complementoAlMinimo: 'destajo_y_horas' as const },
      cambios: { minimoDiario: 12_636 },
    };

    expect(lineas(caso, 'COMPL_MINIMO')).toEqual([]);
    expect(codigosDeAviso(recibo(caso))).toContain('salario_bajo_el_minimo');
  });

  const porDiaMasBarata = { condicion: jornal130, novedades: [dia({ fecha: LUNES, precio: '100.0000' })] };

  it.each([
    ['destajo_y_horas' as const, [0, 3_000]],
    ['todos' as const, [2_636, 364]],
  ])('caso 21 (%s): labor por día de Q100 con jornal de Q130: siempre Q130.00', (complementoAlMinimo, esperado) => {
    const caso = { ...porDiaMasBarata, reglas: { complementoAlMinimo } };

    expect(montos(caso, 'COMPL_MINIMO', 'COMPL_JORNAL')).toEqual(esperado);
    expect(montos(caso, 'JORNAL')).toEqual([10_000]);
  });

  const cortadoConJornal = {
    condicion: jornal130,
    novedades: [tarea('50.0000', { fecha: LUNES, parteDelDia: '0.5000', parteGarantizada: '1.0000' })],
  };

  it.each([
    { nombre: 'todo encendido', reglas: {}, total: 13_000 },
    { nombre: 'el piso apagado', reglas: { pisoDelJornal: false }, total: 12_818 },
    {
      nombre: 'los dos apagados',
      reglas: { complementoAlMinimo: 'apagado' as const, pisoDelJornal: false },
      total: 11_500,
    },
  ])('caso 35: medio día por lluvia con $nombre', ({ reglas, total }) => {
    const pagado = montos({ ...cortadoConJornal, reglas }, 'DESTAJO', 'COMPL_MINIMO', 'COMPL_JORNAL');

    expect(pagado.reduce((suma, monto) => suma + monto, 0)).toBe(total);
  });

  it('caso 35: el tiempo perdido son los Q63.18 del mínimo y Q1.82 del jornal', () => {
    const calculado = recibo(cortadoConJornal);
    const perdido = calculado.lineas.flatMap(({ tiempoPerdido }) => tiempoPerdido ?? []);

    expect(perdido).toEqual([6_318, 182]);
  });

  it('lo que se suma al día no rebaja el complemento al jornal', () => {
    const novedades = [dia({ fecha: LUNES }), tarea('20.0000', { fecha: LUNES, parteDelDia: '0.0000' })];

    expect(montos({ condicion: jornalDe(13_000), novedades }, 'COMPL_JORNAL')).toEqual([0]);
  });

  it('con el complemento apagado y sin labores, hacer tareas bajo el jornal no cambia: como hoy', () => {
    const novedades = [tarea('90.0000', { fecha: LUNES, precio: null })];
    const caso: Caso = { condicion: jornal130, novedades, reglas: { complementoAlMinimo: 'apagado' } };

    expect(recibo(caso).lineas.filter(({ codigo }) => codigo.startsWith('COMPL'))).toEqual([]);
  });
});

describe('motor: complementos con horas ordinarias', () => {
  it.each([
    ['caso 22, acordado', {}, [8_000, 0]],
    ['caso 22, cortado por la empresa', { parteGarantizada: '1.0000' }, [8_000, 4_636]],
  ])('%s: 5 de 8 horas a Q16', (_nombre, cambios, esperado) => {
    const novedad = horas('5.00', { fecha: LUNES, precio: '16.0000', parteDelDia: '0.6250', ...cambios });

    expect(montos({ novedades: [novedad] }, 'HORA_ORD', 'COMPL_MINIMO')).toEqual(esperado);
  });

  it('caso 23: 4 de 8 horas a Q12, acordado: Q48.00 + Q15.18 = Q63.18', () => {
    const caso = { novedades: [horas('4.00', { fecha: LUNES, precio: '12.0000' })] };

    expect(montos(caso, 'HORA_ORD', 'COMPL_MINIMO')).toEqual([4_800, 1_518]);
  });

  it('un recibo solo de horas ordinarias lleva el IGSS y las prestaciones sobre todo lo ordinario', () => {
    const calculado = recibo({ novedades: DIAS.map((fecha) => horas('8.00', { fecha, precio: '16.0000' })) });
    const ordinario = 6 * 12_800 + 12_800;

    expect([calculado.bases.seguridadSocial, calculado.bases.ordinaria]).toEqual([ordinario, ordinario]);
    expect(
      montos({ novedades: DIAS.map((fecha) => horas('8.00', { fecha, precio: '16.0000' })) }, 'IGSS_LABORAL'),
    ).toEqual([4_328]);
    expect(calculado.provisiones).toBeGreaterThan(0);
  });
});
