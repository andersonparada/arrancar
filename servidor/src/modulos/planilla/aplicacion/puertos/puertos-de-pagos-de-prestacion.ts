import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PrestacionAnual } from '../../dominio/periodo-de-prestacion.js';
import type { RelacionParaElArmador } from '../armador-de-finiquito.js';

/** Un pago de aguinaldo o de Bono 14 tal como se compara con los que ya hay. */
export interface PagoDePrestacionBuscado {
  trabajadorId: string;
  conceptoId: string;
  fecha: string;
  monto: string;
  periodoDePrestacion: string;
}

/** Lo que las novedades dicen de los pagos de aguinaldo y Bono 14 de la empresa. */
export interface ConsultasDePagosDePrestacion {
  /** ¿Hay una novedad vigente con la misma persona, concepto, período de la prestación, fecha y monto? */
  existeIgual(pago: PagoDePrestacionBuscado): Promise<boolean>;
  /**
   * Lo que suman, en centavos, las novedades vigentes de esa persona, prestación y período que ninguna planilla
   * aprobada o pagada tomó todavía (las que sí, ya están en el historial de recibos).
   */
  pendientesDelPeriodo(datos: { trabajadorId: string; prestacion: PrestacionAnual; periodo: string }): Promise<number>;
  /** El número y el estado de las planillas que tomaron novedades, por id de planilla. */
  planillasDe(planillaIds: string[]): Promise<Map<string, { numero: number; estado: string }>>;
}

/** La relación de la persona que cubre un período, con lo que hace falta para calcular lo que le corresponde. */
export type RelacionParaLoDebido = Omit<RelacionParaElArmador, 'fechaDeFin'> & { fechaDeFin: string | null };

/** Qué relación de la persona se busca para un período. */
export interface RelacionBuscada {
  trabajadorId: string;
  desde: string;
  hasta: string;
  fechaDelPago: string;
  relacionId?: string | undefined;
}

export interface LectorDeRelacionDeLaPersona {
  /**
   * La relación de la persona con que se mide el período de `desde` a `hasta`. Con `relacionId` (un pago ya puesto en un
   * recibo), esa si toca el período; si no, y sin él (la captura), la vigente en la fecha del pago o la más reciente de
   * las que lo tocan. Si ninguna lo toca, la del recibo o una posterior, para ver lo ya pagado; `null` si no hay. Su
   * `cadena` incluye además la del recibo. Lo pagado por una posterior al período ya llega marcado para la que toca.
   */
  queCubre(datos: RelacionBuscada): Promise<RelacionParaLoDebido | null>;
}

/** Lo que la empresa decide de los avisos de pagos de aguinaldo y Bono 14. */
export interface PoliticaDePrestaciones {
  /** ¿Un pago del último mes del período se compara con el período completo? (`planilla.prestaciones.tolerar_ultimo_mes_del_periodo`). */
  tolerarUltimoMes(operador: Operador): Promise<boolean>;
  /** El porcentaje que se paga de más sin motivo (`planilla.aprobacion.tolerancia_prestacion_de_mas`). */
  toleranciaDeMas(operador: Operador): Promise<number>;
}
