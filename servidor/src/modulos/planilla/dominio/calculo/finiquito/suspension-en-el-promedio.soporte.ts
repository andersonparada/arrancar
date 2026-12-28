import { sumarDias } from '../../periodos-de-planilla.js';
import { calcularFiniquito } from './finiquito.js';
import type {
  AnotacionDeFiniquito,
  ComputoDeFiniquito,
  EntradaDeFiniquito,
  ReciboHistorico,
  SaldoInicialDeFiniquito,
} from './tipos.js';

/** El lunes con el que se anclan las semanas de las pruebas. */
export const ANCLA = '2027-01-04';

export const recibo = (desde: string, hasta: string, base: number): ReciboHistorico => ({
  desde,
  hasta,
  baseOrdinaria: base,
  baseVacaciones: base,
});

/** Recibos semanales iguales a partir de un lunes. */
export const semanas = (desde: string, cuantas: number, base: number): ReciboHistorico[] =>
  Array.from({ length: cuantas }, (_, i) => recibo(sumarDias(desde, i * 7), sumarDias(desde, i * 7 + 6), base));

export const suspendido = (fecha: string, cantidad = '1'): AnotacionDeFiniquito => ({
  fecha,
  cantidad,
  suspension: true,
  fechaAncla: ANCLA,
});

export const pagado = (fecha: string): AnotacionDeFiniquito => ({ ...suspendido(fecha), suspension: false });

export const SALDO_AL_CIERRE_DE_2026: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2026-12-31',
  diasDeVacacionesPendientes: '0.00',
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 2_193_464,
  promedioDiarioDeVacaciones: 0,
};

/** Un jornalero de la finca, con el jornal agrícola de 2027 (Q126.36). */
export function entradaDePrueba(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  return {
    fechaDeFin: '2027-06-30',
    antiguedadDesde: '2025-01-06',
    prestaciones: ['bono_14'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    salarioPactado: { unidad: 'dia', monto: 12_636 },
    historial: [],
    pagos: [],
    goces: [],
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: {
      baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
      periodoAnterior: 'ventana_o_historial',
      divisorAnual: 365,
      mesesDelPromedioDeVacaciones: 3,
    },
    cifras: {
      aguinaldoPct: '100.0000',
      bono14Pct: '100.0000',
      vacacionesDiasPorAnio: '15.0000',
      periodosAnterioresMaximos: '2.0000',
    },
    ...cambios,
  };
}

/** El Bono 14 del período que empieza el 1 de julio de 2026, salvo que se pida otro. */
export const bono14 = (entrada: EntradaDeFiniquito, periodo = '2026-07-01'): ComputoDeFiniquito =>
  calcularFiniquito(entrada).computos.find((c) => c.periodoDePrestacion === periodo) as ComputoDeFiniquito;

export const avisosDe = (entrada: EntradaDeFiniquito): string[] =>
  calcularFiniquito(entrada).avisos.map(({ codigo }) => codigo);
