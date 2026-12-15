import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from '../dominio/calculo/finiquito/finiquito.js';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

const CIFRAS: CifrasLeidasParaElFiniquito = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  vacacionesDiasMinimos: '150.0000',
  periodosAnterioresMaximos: '2.0000',
  mesesDelPromedioAgricola: 3,
  mesesDelPromedioGeneral: 12,
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  diasPorMes: 30,
  vacacionesConMinimoDeDias: false,
  empresaAgricola: 'no',
};

const condicion = (vigenteDesde: string, salarioBase: number) => ({
  vigenteDesde,
  tipoDePago: 'sueldo' as const,
  unidadDelSalario: 'mes' as const,
  salarioBase,
});

/** Recontratada en labor permanente: la relación anterior (Q4,000 desde 2025-03) conserva la antigüedad; hoy gana Q4,500. */
const RELACION = {
  trabajadorId: 't1',
  relacionId: 'r2',
  condicionId: 'c2',
  grupoDePagoId: 'g1',
  localidadId: 'l1',
  departamentoId: null,
  claseDeTrabajo: 'intelectual',
  destinoDelCosto: 'administracion',
  datosIncompletos: false,
  fechaDeInicio: '2026-01-10',
  antiguedadDesde: '2025-03-01',
  fechaDeFin: '2026-02-10',
  causaDeFin: 'renuncia',
  tipoDeContrato: 'indefinido',
  modalidadDelPlazo: null,
  fechaDeFinEstimada: null,
  posibleContratoIndefinido: false,
  relacionAnteriorSinFiniquito: false,
  condiciones: [condicion('2026-01-10', 450_000)],
  condicionesDeLaCadena: [condicion('2025-03-01', 400_000)],
  conceptoIsrEnLaCondicion: false,
  prestacionFijaEnLaCondicion: false,
  tipoDePago: 'sueldo',
  unidadDelSalario: 'mes',
  salarioBase: 450_000,
  actividad: 'no_agricola',
  afiliadoIgss: true,
  esMadre: false,
} satisfies RelacionPorLiquidar;

const MESES = ['2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11'];

/** Recibos mensuales de la relación anterior, a Q4,000. */
const recibos = MESES.map((mes) => ({
  desde: `${mes}-01`,
  hasta: `${mes}-${String(new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate())}`,
  baseOrdinaria: 400_000,
  baseVacaciones: 400_000,
}));

const historial = { recibos, pagos: [], goces: [], provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 } };

describe('finiquito con la cadena de condiciones', () => {
  it('un período cerrado en la relación anterior se mide con su salario, no con el de hoy', () => {
    const entrada = entradaDeFiniquito(RELACION, { historial, politica: POLITICA, cifras: CIFRAS });
    expect(entrada.salariosPorFecha.map((s) => s.salarioMensual)).toEqual([400_000, 450_000]);
    const anterior = calcularFiniquito(entrada).computos.find((c) => c.periodoDePrestacion === '2024-12-01');
    // Q4,000 × 275 de 365 días de la cadena; con el salario de hoy (Q4,500) daría 339,041.
    expect(anterior?.salarioUsado).toBe(301_370);
  });
});
