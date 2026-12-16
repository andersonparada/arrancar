import { TIPOS_DE_PROVISION, type TipoDeProvision } from './movimiento-de-provision.js';
import { llaveDeSaldo, type SaldosDeProvision } from './cargo-a-provisiones.js';
import { TIPOS_ANUALES, type TipoAnual } from './periodos-de-prestacion.js';

/** Lo que queda de una provisión y se libera: el saldo después de lo cargado, nunca uno deudor. */
export interface LiberacionDeRelacion {
  relacionId: string;
  tipo: TipoDeProvision;
  montoCentavos: number;
}

/** Una relación que termina y las provisiones que se le liberan (por omisión las cuatro). */
export interface RelacionALiberar {
  relacionId: string;
  tipos?: readonly TipoDeProvision[];
}

/**
 * Al terminar una relación con su finiquito (P-33) lo que sobra de las provisiones se libera: ya no hay a quién pagárselo.
 * `saldos` es el de toda la cadena de antigüedad y `cargados` lo que esa misma planilla cargó contra cada provisión. Un
 * saldo deudor (se pagó de más) no se libera: lo muestra la cuadratura (C6).
 */
export function liberarAlTerminar(
  relaciones: readonly RelacionALiberar[],
  datos: { saldos: SaldosDeProvision; cargados: ReadonlyMap<string, number> },
): LiberacionDeRelacion[] {
  const liberaciones: LiberacionDeRelacion[] = [];
  for (const { relacionId, tipos } of relaciones) {
    for (const tipo of tipos ?? TIPOS_DE_PROVISION) {
      const llave = llaveDeSaldo(relacionId, tipo);
      const restante = (datos.saldos.get(llave) ?? 0) - (datos.cargados.get(llave) ?? 0);
      if (restante > 0) liberaciones.push({ relacionId, tipo, montoCentavos: restante });
    }
  }
  return liberaciones;
}

/** El aguinaldo o el Bono 14 de una relación que se paga en la planilla, con lo que Planilla sabe de su período cerrado. */
export interface AnualPagado {
  relacionId: string;
  tipo: TipoAnual;
  /** El saldo del período cerrado antes de esta planilla. */
  saldoDelPeriodoCentavos: number;
  /** Lo que esta planilla le carga. */
  cargadoAhoraCentavos: number;
  /** Lo devengado de ese período que Planilla calculó. */
  devengadoDelPeriodoCentavos: number;
  /** Lo cargado de ese período en pagos anteriores. */
  pagadoAntesCentavos: number;
}

/**
 * El sobrante de aguinaldo o Bono 14 con `sobrante_de_provision = liberar_al_pagar`: solo del período cerrado y solo si
 * lo pagado de ese período (antes y ahora) ya iguala lo que Planilla calculó. Con un pago parcial, como la mitad en
 * diciembre y la otra en enero (Decreto 76-78, art. 2), no se libera nada: el pasivo es lo que falta pagar. Sin un devengo
 * calculado por Planilla (solo saldo inicial) no se sabe si el pago es completo y tampoco se libera.
 */
export function sobranteDeAnuales(pagados: readonly AnualPagado[]): LiberacionDeRelacion[] {
  return pagados.flatMap((pago) => {
    const completo =
      pago.devengadoDelPeriodoCentavos > 0 &&
      pago.pagadoAntesCentavos + pago.cargadoAhoraCentavos >= pago.devengadoDelPeriodoCentavos;
    const sobrante = pago.saldoDelPeriodoCentavos - pago.cargadoAhoraCentavos;
    if (!completo || sobrante <= 0 || !TIPOS_ANUALES.includes(pago.tipo)) return [];
    return [{ relacionId: pago.relacionId, tipo: pago.tipo, montoCentavos: sobrante }];
  });
}
