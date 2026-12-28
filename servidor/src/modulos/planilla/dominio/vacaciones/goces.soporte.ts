import type { AnotacionDeFiniquito, EntradaDeFiniquito, ReciboHistorico } from '../calculo/finiquito/tipos.js';
import { sumarDias } from '../periodos-de-planilla.js';

/** Un recibo semanal de lunes a domingo. */
export const semana = (lunes: string, base: number): ReciboHistorico => ({
  desde: lunes,
  hasta: sumarDias(lunes, 6),
  baseOrdinaria: base,
  baseVacaciones: base,
});

/** Trece semanas desde el 12 de abril de 2027, sin las que se gozaron. */
export const conSemanas = (base: number, gozadas: readonly string[] = []): ReciboHistorico[] =>
  Array.from({ length: 13 }, (_, i) => sumarDias('2027-04-12', 7 * i))
    .filter((lunes) => !gozadas.includes(lunes))
    .map((lunes) => semana(lunes, base));

export const suspendidoUnDia = (fecha: string): AnotacionDeFiniquito => ({
  fecha,
  cantidad: '1',
  suspension: true,
  fechaAncla: '2027-01-04',
});

/** Jornal de empresa agrícola (ventana de 3 meses) que sale el 11 de julio de 2027. */
export function entradaDeGoce(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  return {
    fechaDeFin: '2027-07-11',
    antiguedadDesde: '2026-07-12',
    prestaciones: ['vacaciones'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    historial: conSemanas(89_600),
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
