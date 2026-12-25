export const ESTADOS_DE_DECLARACION = ['preparada', 'presentada', 'pagada', 'anulada'] as const;
export type EstadoDeDeclaracion = (typeof ESTADOS_DE_DECLARACION)[number];

export const ESTADOS_DE_PAGO_DE_ISR = ['vigente', 'anulado'] as const;
export type EstadoDelPagoDeIsr = (typeof ESTADOS_DE_PAGO_DE_ISR)[number];

/** Lo que se paga y se declara de un mes, en centavos: la base y las cuatro cuotas. */
export interface CuotasDelMes {
  baseCentavos: number;
  laboralCentavos: number;
  patronalCentavos: number;
  irtraCentavos: number;
  intecapCentavos: number;
}

/** Lo que las planillas aprobadas de un mes suman para declarar, más lo que conviene revisar antes de presentar. */
export interface ResumenDelMes extends CuotasDelMes {
  trabajadores: number;
  /** Personas declaradas cuya relación empezó en el mes. */
  altas: number;
  /** Personas declaradas cuya relación terminó en el mes (con la `fecha_de_fin` de su finiquito o planilla). */
  bajas: number;
  afiliadosSinNumero: number;
  /** Planillas del mes todavía en borrador o calculadas: no suman hasta que se aprueben. */
  planillasSinAprobar: number;
}

/** La declaración mensual del IGSS (`docs/modulos/diseno-planilla.md` §3.13 y §5.21). */
export interface DeclaracionDeIgss extends CuotasDelMes {
  id: string;
  /** Primer día del mes que se declara. */
  mes: string;
  estado: EstadoDeDeclaracion;
  trabajadores: number;
  /** Laboral + patronal + IRTRA + INTECAP más el ajuste confirmado a la cuota mínima. */
  totalCentavos: number;
  /** El estimado de la cuota mínima, congelado al preparar; `null` si faltaban planillas del mes. */
  ajusteEstimadoCentavos: number | null;
  /** Lo que el IGSS podría pedir con la base del mes completo. */
  ajusteMaximoCentavos: number | null;
  /** El ajuste que dice el portal, desde que se presenta. */
  ajusteCentavos: number;
  /** La parte del ajuste que es mano de obra de producción. */
  ajusteDeProduccionCentavos: number;
  /** El total de la boleta del portal, con sus recargos. */
  boletaCentavos: number | null;
  recargosCentavos: number;
  recargosPagadosCentavos: number | null;
  motivoDelAjuste: string | null;
  numeroDePlanillaIgss: string | null;
  fechaDePresentacion: string | null;
  pagoMovimientoId: string | null;
  fechaDePago: string | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}

/** El pago a la SAT del ISR retenido de un mes (un pago por mes con el total retenido, C9). */
export interface PagoDeIsrRetenido {
  id: string;
  mes: string;
  montoCentavos: number;
  fecha: string;
  movimientoId: string;
  estado: EstadoDelPagoDeIsr;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
}
