import { llaveDeSaldo } from '../../../dominio/provisiones/cargo-a-provisiones.js';
import { parteDelPeriodoCerrado, type PeriodoDeLaPlanilla } from '../../../dominio/provisiones/devengo-por-periodos.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import { cierreDelPeriodoCerrado, esAnual } from '../../../dominio/provisiones/periodos-de-prestacion.js';
import type { SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';
import type { MovimientoDeLaPlanilla } from './reparto-de-provisiones.js';

/** Lo de una provisión en el período de cómputo cerrado a la fecha de devengo, con el devengo de la misma planilla. */
export interface PeriodoCerrado {
  relacionId: string;
  tipo: TipoDeProvision;
  saldoCentavos: number;
  /** Lo que Planilla calculó para el período: sus devengos y lo que declaró el saldo inicial. */
  devengadoCentavos: number;
  /** Lo cargado de ese período después de su cierre. */
  pagadoCentavos: number;
}

/**
 * Parte los devengos de aguinaldo y Bono 14 de la planilla entre el período cerrado y el nuevo (§34, 2026-12-16, punto 1):
 * el día del cierre pertenece al período que cierra, y una planilla que lo cruza se reparte por días calendario. La parte
 * del período cerrado se guarda con la fecha del cierre, para que el saldo de ese período la cuente aunque la planilla
 * termine después.
 */
export function repartirDevengosEnPeriodos(
  devengos: readonly MovimientoDeLaPlanilla[],
  datos: { fechaDeDevengo: string; periodo: PeriodoDeLaPlanilla },
): MovimientoDeLaPlanilla[] {
  const { fechaDeDevengo, periodo } = datos;
  return devengos.flatMap((devengo) => {
    if (!esAnual(devengo.tipo)) return [devengo];
    const cierre = cierreDelPeriodoCerrado(devengo.tipo, fechaDeDevengo);
    const cerrado = parteDelPeriodoCerrado(devengo.montoCentavos, { periodo, cierre });
    if (cerrado === 0 || cierre >= fechaDeDevengo) return [devengo];
    const nuevo = devengo.montoCentavos - cerrado;
    const delCerrado = { ...devengo, montoCentavos: cerrado, fecha: cierre };
    return nuevo === 0 ? [delCerrado] : [delCerrado, { ...devengo, montoCentavos: nuevo }];
  });
}

/** Lo que de los devengos de la misma planilla es del período cerrado de cada aguinaldo y Bono 14, por relación y tipo. */
export function devengosDelPeriodoCerrado(
  devengos: readonly MovimientoDeLaPlanilla[],
  fechaDeDevengo: string,
): Map<string, number> {
  const propios = new Map<string, number>();
  for (const { relacionId, tipo, montoCentavos, fecha } of devengos) {
    if (!esAnual(tipo) || (fecha ?? fechaDeDevengo) > cierreDelPeriodoCerrado(tipo, fechaDeDevengo)) continue;
    const llave = llaveDeSaldo(relacionId, tipo);
    propios.set(llave, (propios.get(llave) ?? 0) + montoCentavos);
  }
  return propios;
}

const SIN_PERIODO = { saldoCentavos: 0, devengadoCentavos: 0, pagadoCentavos: 0 } as const;

function delSaldo(saldo: SaldoDeProvision): PeriodoCerrado {
  const { relacionId, tipo, saldoCentavos } = saldo;
  const { devengadoDelPeriodoCentavos: devengadoCentavos, pagadoDelPeriodoCentavos: pagadoCentavos } = saldo;
  return { relacionId, tipo, saldoCentavos, devengadoCentavos, pagadoCentavos };
}

/**
 * El período cerrado de cada provisión con el devengo de la misma planilla que le corresponde (A8 sigue excluyendo solo el
 * del período nuevo): lo que se paga hoy cancela también lo que esta planilla devenga de ese período.
 */
export function periodoCerradoConElDevengoPropio(
  delPeriodo: readonly SaldoDeProvision[],
  propios: ReadonlyMap<string, number>,
): Map<string, PeriodoCerrado> {
  const periodos = new Map(delPeriodo.map((saldo) => [llaveDeSaldo(saldo.relacionId, saldo.tipo), delSaldo(saldo)]));
  for (const [llave, monto] of propios) {
    const [relacionId = '', tipo = ''] = llave.split('|');
    const actual = periodos.get(llave) ?? { relacionId, tipo: tipo as TipoDeProvision, ...SIN_PERIODO };
    const saldoCentavos = actual.saldoCentavos + monto;
    periodos.set(llave, { ...actual, saldoCentavos, devengadoCentavos: actual.devengadoCentavos + monto });
  }
  return periodos;
}
