/** Los casos del dictamen laboral de PL-20, por el recorrido de la planilla de Bono 14 (PL-20c). */
import { describe, expect, it } from 'vitest';
import { PeriodoDePrestacionAbierto } from '../dominio/bono-14.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import {
  recibo,
  SALDO_AL_CIERRE_DE_2026,
  semanas,
  suspendido,
  pagado,
} from '../dominio/calculo/finiquito/suspension-en-el-promedio.soporte.js';
import {
  calculadorDePrueba,
  OPERADOR,
  PLANILLA,
  type PersonaDeLaPrueba,
} from './calculador-de-prestacion-anual.soporte.js';

const calcular = (personas: PersonaDeLaPrueba[], opciones?: Parameters<typeof calculadorDePrueba>[1]) =>
  calculadorDePrueba(personas, opciones).calcular(OPERADOR, PLANILLA);

const netoDe = async (persona: PersonaDeLaPrueba) => (await calcular([persona])).recibos[0]!.recibo.neto;

const SEMANA_DE_JORNAL = 88_452;
const DE_TEMPORADA: PersonaDeLaPrueba = {
  id: 'jornalero',
  historial: { recibos: semanas('2027-01-04', 26, SEMANA_DE_JORNAL) },
};
const sueldo = (salarioBase: number) => ({
  tipoDePago: 'sueldo' as const,
  unidadDelSalario: 'mes' as const,
  salarioBase,
  condiciones: [
    { vigenteDesde: '2027-01-01', tipoDePago: 'sueldo' as const, unidadDelSalario: 'mes' as const, salarioBase },
  ],
});
const ANTIGUA = { fechaDeInicio: '2025-01-06', antiguedadDesde: '2025-01-06' };
const yaPagado = (monto: number) => [
  { prestacion: 'bono_14' as const, periodo: '2026-07-01', monto, hasta: '2027-03-31' },
];

describe('planilla de Bono 14: casos de referencia', () => {
  it('1: jornalero desde el 4 de enero, Q1,874.34', async () => {
    expect(await netoDe(DE_TEMPORADA)).toBe(187_434);
  });

  it('2: con saldo al 31 de diciembre, Q3,733.82; con Q500 pagados al corte, Q3,233.82', async () => {
    const con = (bono14PagadoDelPeriodo: number): PersonaDeLaPrueba => ({
      id: 'antiguo',
      relacion: ANTIGUA,
      historial: {
        recibos: [recibo('2027-01-01', '2027-06-30', 2_287_116)],
        saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, bono14PagadoDelPeriodo },
      },
    });

    expect(await netoDe(con(0))).toBe(373_382);
    expect(await netoDe(con(50_000))).toBe(323_382);
  });

  it('3: a sueldo, con «el mayor», la suspensión no lo baja: Q4,600.00', async () => {
    const persona: PersonaDeLaPrueba = {
      id: 'secretaria',
      relacion: { ...ANTIGUA, ...sueldo(460_000) },
      historial: {
        recibos: [recibo('2026-07-01', '2026-12-31', 2_400_000), recibo('2027-01-01', '2027-06-30', 2_760_000)],
        anotaciones: [suspendido('2027-02-01', '60')],
      },
    };

    expect(await netoDe(persona)).toBe(460_000);
  });

  it('4: destajo con 84 días de maternidad, Q3,650.00', async () => {
    const persona: PersonaDeLaPrueba = {
      id: 'destajista',
      relacion: { ...ANTIGUA, tipoDePago: 'destajo', unidadDelSalario: null, salarioBase: null },
      historial: {
        recibos: [recibo('2026-07-01', '2027-06-30', 3_372_000)],
        anotaciones: [suspendido('2027-01-01', '84'), pagado('2027-03-26')],
      },
    };

    expect(await netoDe(persona)).toBe(365_000);
  });
});

const CADENA = [
  { relacionId: 'primera', desde: '2027-01-04', hasta: '2027-03-31' },
  { relacionId: 'relacion-temporal', desde: '2027-05-03', hasta: null },
];
const DOS_TEMPORADAS = [recibo('2027-01-04', '2027-03-31', 1_099_332), recibo('2027-05-03', '2027-06-30', 745_524)];

describe('planilla de Bono 14: en cadena y después de pagar', () => {
  it('5: segunda temporada después del finiquito, Q621.27 a jornal y Q646.58 a sueldo', async () => {
    const temporal = { fechaDeInicio: '2027-05-03', cadena: CADENA };
    const aJornal: PersonaDeLaPrueba = {
      id: 'temporal',
      relacion: temporal,
      historial: { recibos: DOS_TEMPORADAS, pagos: yaPagado(91_611) },
    };
    const aSueldo: PersonaDeLaPrueba = {
      id: 'temporal',
      relacion: { ...temporal, ...sueldo(400_000) },
      historial: { pagos: yaPagado(95_342) },
    };

    expect(await netoDe(aJornal)).toBe(62_127);
    expect(await netoDe(aSueldo)).toBe(64_658);
  });

  it('6: con Q4,600 ya aprobados no queda nada del período: sin recibo, y los demás se pagan', async () => {
    const yaCobro: PersonaDeLaPrueba = {
      id: 'cobrado',
      relacion: { ...ANTIGUA, ...sueldo(460_000) },
      historial: { recibos: [recibo('2026-07-01', '2027-06-30', 5_520_000)], pagos: yaPagado(460_000) },
    };

    const { recibos, sinRecibo } = await calcular([yaCobro, DE_TEMPORADA]);

    expect(sinRecibo).toEqual([{ trabajadorId: 'cobrado', codigo: 'prestacion_ya_pagada' }]);
    expect(recibos.map(({ persona }) => persona.trabajadorId)).toEqual(['jornalero']);
  });
});

describe('planilla de Bono 14: el recibo', () => {
  it('quien tiene datos incompletos entra con lo comprobado y con aviso', async () => {
    const { recibos } = await calcular([DE_TEMPORADA], { sinOrdinaria: ['jornalero'] });

    expect(recibos[0]!.recibo.avisos.map(({ codigo }) => codigo)).toEqual([
      'ordinaria_sin_aprobar',
      'calculado_con_datos_disponibles',
    ]);
  });

  it('no paga días ni cuotas, guarda el cómputo del período y el fin real de la relación', async () => {
    const [primero] = (await calcular([DE_TEMPORADA])).recibos;

    expect(primero!.recibo).toMatchObject({ diasPagados: '0.00', aportes: 0, descuentos: 0 });
    expect(primero!.recibo.lineas.map(({ naturaleza }) => naturaleza)).toEqual(['bono_14']);
    expect(primero!.computos![0]).toMatchObject({ prestacion: 'bono_14', periodoDePrestacion: '2026-07-01' });
    expect(primero!.persona.trabajador.finDeLaRelacion).toBeNull();
  });

  it('sin nadie a quien le falte algo, no hay planilla', async () => {
    await expect(
      calcular([{ id: 'sin-datos', relacion: { salarioBase: null, tipoDePago: 'destajo' } }]),
    ).rejects.toThrow(PlanillaSinRecibos);
  });
});

const avisosDe = async (persona: PersonaDeLaPrueba, opciones?: Parameters<typeof calculadorDePrueba>[1]) =>
  (await calcular([persona], opciones)).recibos[0]!.recibo.avisos.map(({ codigo }) => codigo);

describe('planilla de Bono 14: lo que le falta al comienzo del período', () => {
  const DE_MEDIO_PERIODO: PersonaDeLaPrueba = {
    id: 'jornalero',
    relacion: ANTIGUA,
    historial: { recibos: semanas('2027-01-04', 26, SEMANA_DE_JORNAL) },
  };

  it('avisa sin fecha de inicio de la empresa y con una anterior al período', async () => {
    for (const inicio of [undefined, '2025-01-01']) {
      expect(await avisosDe(DE_MEDIO_PERIODO, { ...(inicio && { inicio }) })).toContain('falta_ordinario_del_saldo');
    }
  });

  it('no avisa si los recibos empiezan con su antigüedad', async () => {
    expect(await avisosDe(DE_TEMPORADA)).toEqual([]);
  });
});

describe('planilla de Bono 14: sin recibos ni saldo del período', () => {
  const FIJA: PersonaDeLaPrueba = { id: 'fija', relacion: { ...ANTIGUA, ...sueldo(460_000) } };

  it('a sueldo fijo se calcula, pero avisa sin fecha de inicio y con una anterior al cierre', async () => {
    for (const inicio of [undefined, '2025-01-01']) {
      expect(await avisosDe(FIJA, { ...(inicio && { inicio }) })).toEqual([
        'sin_prueba_del_periodo',
        'calculado_con_datos_disponibles',
      ]);
    }
  });

  it('con recibos solo del final del período avisa que faltan los del comienzo, sin pedir motivo', async () => {
    const tardia = { ...FIJA, historial: { recibos: [recibo('2027-06-16', '2027-06-30', 230_000)] } };

    expect(await avisosDe(tardia)).toEqual(['recibos_no_cubren_el_comienzo']);
  });

  it('con recibos del período no avisa', async () => {
    const conRecibos = { ...FIJA, historial: { recibos: [recibo('2026-07-01', '2027-06-30', 5_520_000)] } };

    expect(await avisosDe(conRecibos)).toEqual([]);
  });
});

describe('planilla de Bono 14: períodos viejos y abiertos', () => {
  const FIJA: PersonaDeLaPrueba = { id: 'fija', relacion: { ...ANTIGUA, ...sueldo(460_000) } };
  const delPeriodo = (periodo: string, pago: string) => ({
    ...PLANILLA,
    periodoDePrestacion: periodo,
    desde: pago,
    hasta: pago,
  });

  it('no calcula un período cerrado antes del inicio de la empresa sin saldo que lo declare', async () => {
    for (const periodo of ['2024-07-01', '2025-07-01']) {
      const calculador = calculadorDePrueba([FIJA], { inicio: '2027-01-01', hoy: '2027-02-15' });
      await expect(calculador.calcular(OPERADOR, delPeriodo(periodo, '2027-02-15'))).rejects.toThrow(
        PlanillaSinRecibos,
      );
    }
  });

  it('sin fecha de inicio tampoco calcula uno anterior al último cerrado sin recibos de él', async () => {
    const calculador = calculadorDePrueba([FIJA]);
    await expect(calculador.calcular(OPERADOR, delPeriodo('2024-07-01', '2025-07-09'))).rejects.toThrow(
      PlanillaSinRecibos,
    );
  });

  it('con el período abierto no calcula', async () => {
    for (const hoy of ['2027-02-15', '2027-06-30']) {
      await expect(calcular([DE_TEMPORADA], { hoy })).rejects.toThrow(PeriodoDePrestacionAbierto);
    }
  });
});

describe('planilla de Bono 14: el alcance se compara por personas', () => {
  it('no calcula si las que se ven suman lo mismo pero no son las de la planilla', async () => {
    await expect(calcular([DE_TEMPORADA], { todas: ['relacion-de-otra-persona'] })).rejects.toThrow(
      PlanillaFueraDeAlcance,
    );
  });

  it('no calcula si falta alguien por ver', async () => {
    const todas = ['relacion-jornalero', 'relacion-de-otra-persona'];

    await expect(calcular([DE_TEMPORADA], { todas })).rejects.toThrow(PlanillaFueraDeAlcance);
  });
});

describe('planilla de Bono 14: lo provisionado', () => {
  it('se lee como el cargo: devengos al cierre y cargos hasta la fecha de pago', async () => {
    const consultas: NonNullable<Parameters<typeof calculadorDePrueba>[1]>['consultas'] = [];
    const saldos = [{ relacionId: 'relacion-jornalero', tipo: 'bono_14' as const, saldoCentavos: 187_334 }];

    const { recibos } = await calcular([DE_TEMPORADA], { consultas, saldos: saldos as never });

    expect(consultas![0]).toMatchObject({ al: '2027-07-09', cortes: { bono14: '2027-06-30' }, soloContables: true });
    expect(recibos[0]!.computos![0]!.provisionado).toBe(187_334);
  });
});
