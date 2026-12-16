import { describe, expect, it } from 'vitest';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { HistorialDeLaPersona, PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const CIFRAS: CifrasLeidasParaElFiniquito = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  periodosAnterioresMaximos: '2.0000',
  mesesDelPromedioAgricola: 3,
  mesesDelPromedioGeneral: 12,
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  empresaAgricola: 'no',
};

const relacion = (antiguedadDesde: string): RelacionPorLiquidar =>
  ({
    trabajadorId: 't1',
    relacionId: 'r1',
    fechaDeInicio: antiguedadDesde,
    antiguedadDesde,
    fechaDeFin: '2026-10-15',
    condiciones: [],
    condicionesDeLaCadena: [],
    tipoDePago: 'sueldo',
    unidadDelSalario: 'mes',
    salarioBase: 420_000,
    actividad: 'no_agricola',
  }) as unknown as RelacionPorLiquidar;

const SALDO = {
  fechaDeCorte: '2025-12-31',
  diasDeVacacionesPendientes: '0.00',
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 0,
  promedioDiarioDeVacaciones: 0,
};

const historial = (cambios: Partial<HistorialDeLaPersona> = {}): HistorialDeLaPersona => ({
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [{ concepto: 'vacaciones', efecto: 'suma', monto: 20_000, hasta: '2026-03-31' }],
  saldoInicial: SALDO,
  provisionesDelSaldo: { aguinaldo: 30_000, bono_14: 20_000, vacaciones: 10_000 },
  ...cambios,
});

const provisionado = (antiguedadDesde: string, cambios: Partial<HistorialDeLaPersona> = {}) =>
  entradaDeFiniquito(relacion(antiguedadDesde), { historial: historial(cambios), politica: POLITICA, cifras: CIFRAS })
    .provisionado;

describe('el armador del finiquito y lo provisionado', () => {
  it('con el saldo dentro de la cadena, suma sus tres provisiones a las de los recibos', () => {
    expect(provisionado('2024-01-10')).toEqual({ aguinaldo: 30_000, bono_14: 20_000, vacaciones: 30_000 });
  });

  it('con el saldo descartado (su corte es anterior a la antigüedad), sus provisiones no suman', () => {
    expect(provisionado('2026-01-10')).toEqual({ aguinaldo: 0, bono_14: 0, vacaciones: 20_000 });
  });
});
