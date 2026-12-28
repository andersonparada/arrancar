import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { SaldoInicialDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import { LoDebidoDeLaPrestacion, type DependenciasDeLoDebido } from './lo-debido-de-la-prestacion.js';
import type { HistorialDeLaPersona, PoliticaDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { RelacionParaLoDebido } from './puertos/puertos-de-pagos-de-prestacion.js';

/**
 * Un jornalero de la finca entró el 2023-03-01 y el sistema empezó el 2025-07-01 (corte 2025-06-30). Sus recibos son de
 * julio a noviembre de 2025 (Q3,000 cada uno) y el saldo inicial declara lo ordinario de diciembre a junio y Q1,000
 * pagados a cuenta del período (el que corría al corte: del 2024-12-01 al 2025-11-30).
 */
const TRABAJADOR = crypto.randomUUID();
const PERIODO = '2024-12-01';
const operador = operadorDePrueba();

const SALDO: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2025-06-30',
  diasDeVacacionesPendientes: '10.00',
  aguinaldoPagadoDelPeriodo: 100_000,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 2_100_000,
  ordinarioDesdeJul: 3_600_000,
  promedioDiarioDeVacaciones: 10_000,
};

const RELACION: RelacionParaLoDebido = {
  relacionId: 'relacion',
  antiguedadDesde: '2023-03-01',
  fechaDeFin: null,
  actividad: 'agricola',
  tipoDePago: 'jornal',
  unidadDelSalario: null,
  salarioBase: null,
  condiciones: [{ vigenteDesde: '2023-03-01', tipoDePago: 'jornal', unidadDelSalario: null, salarioBase: null }],
  condicionesDeLaCadena: [],
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  empresaAgricola: 'no',
};

const RECIBOS = ['2025-07', '2025-08', '2025-09', '2025-10', '2025-11'].map((mes) => ({
  desde: `${mes}-01`,
  hasta: `${mes}-${mes.endsWith('09') || mes.endsWith('11') ? '30' : '31'}`,
  baseOrdinaria: 300_000,
  baseVacaciones: 300_000,
}));

const VALORES: Record<string, string> = {
  aguinaldo_pct: '100.0000',
  bono_14_pct: '100.0000',
  vacaciones_dias_por_anio: '15.0000',
  finiquito_periodos_anteriores_max: '2.0000',
  vacaciones_meses_promedio_agricola: '3',
  vacaciones_meses_promedio_general: '12',
};

function calculador(cambios: Partial<DependenciasDeLoDebido> & { relacion?: RelacionParaLoDebido | null } = {}) {
  const historial: HistorialDeLaPersona = {
    recibos: RECIBOS,
    pagos: [],
    goces: [],
    provisiones: [],
    saldoInicial: SALDO,
  };
  const { relacion = RELACION, ...resto } = cambios;
  return new LoDebidoDeLaPrestacion({
    relaciones: { queCubre: async () => relacion },
    historial: { historial: async () => new Map([[TRABAJADOR, historial]]) },
    politicas: { leer: async () => POLITICA },
    cifras: { parametro: async (clave: string) => ({ valor: VALORES[clave] }) as never },
    prestaciones: { tolerarUltimoMes: async () => true, toleranciaDeMas: async () => 1 },
    ...resto,
  });
}

const pedir = (calc: LoDebidoDeLaPrestacion, fecha = '2026-01-15') =>
  calc.ejecutar(operador, {
    trabajadorId: TRABAJADOR,
    prestacion: 'aguinaldo',
    periodo: PERIODO,
    planillaId: crypto.randomUUID(),
    fechaDelPago: fecha,
  });

/** El aguinaldo anterior al que corría al corte: el saldo inicial lo declara sin nada pendiente. */
const pedirElAnterior = (calc: LoDebidoDeLaPrestacion) =>
  calc.ejecutar(operador, {
    trabajadorId: TRABAJADOR,
    prestacion: 'aguinaldo',
    periodo: '2023-12-01',
    planillaId: crypto.randomUUID(),
    fechaDelPago: '2025-07-15',
  });

describe('LoDebidoDeLaPrestacion', () => {
  it('lo que corresponde sale del cálculo del finiquito y lo ya pagado incluye el saldo inicial', async () => {
    const debido = await pedir(calculador());

    expect(debido).toEqual({ corresponde: 300_000, yaPagado: 100_000, abierto: false, finDelPeriodo: '2025-11-30' });
  });

  it('sin una relación que cubra el período no hay con qué calcular', async () => {
    expect(await pedir(calculador({ relacion: null }))).toBeNull();
  });

  it('si falta una cifra de la ley no estorba: no hay aviso', async () => {
    const sinCifra = calculador({
      cifras: {
        parametro: async () => {
          throw new ParametroSinVigencia('aguinaldo_pct', '2025-11-30');
        },
      },
    });

    expect(await pedir(sinCifra)).toBeNull();
  });

  it('sin historial ni saldo no hay base y no se puede decir cuánto corresponde', async () => {
    const vacio = calculador({ historial: { historial: async () => new Map() } });

    expect(await pedir(vacio)).toMatchObject({ corresponde: null, yaPagado: 0 });
  });

  it('con una relación posterior al período no se leen cifras y lo ya pagado se sigue viendo', async () => {
    const relacion = { ...RELACION, antiguedadDesde: '2026-01-05' };
    const pago = { prestacion: 'aguinaldo' as const, periodo: PERIODO, monto: 50_000, hasta: '2026-01-11' };
    const conPago = calculador({
      relacion,
      cifras: {
        parametro: async () => {
          throw new ParametroSinVigencia('aguinaldo_pct', '2025-11-30');
        },
      },
      historial: {
        historial: async () => new Map([[TRABAJADOR, { recibos: [], pagos: [pago], goces: [], provisiones: [] }]]),
      },
    });

    expect(await pedir(conPago)).toMatchObject({
      corresponde: 0,
      yaPagado: 50_000,
      ingresoPosterior: '2026-01-05',
    });
  });

  it('un período que el saldo inicial cerró sin nada pendiente corresponde Q0, que sí es un dato', async () => {
    const debido = await pedirElAnterior(calculador());

    expect(debido).toMatchObject({ corresponde: 0, yaPagado: 0 });
  });
});
