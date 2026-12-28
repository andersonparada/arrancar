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
   * La relación de la persona que estaba vigente en algún día entre `desde` y `hasta`; `null` si no hubo ninguna. Con
   * `relacionId` (un pago ya puesto en un recibo), solo esa; sin él (la captura), la vigente en la fecha del pago y, si
   * ninguna lo está, la más reciente.
   */
  queCubre(datos: RelacionBuscada): Promise<RelacionParaLoDebido | null>;
}

/** Lo que la empresa decide de los avisos de pagos de aguinaldo y Bono 14. */
export interface PoliticaDePrestaciones {
  /** ¿Un pago del último mes del período se compara con el período completo? (`planilla.prestaciones.tolerar_ultimo_mes_del_periodo`). */
  tolerarUltimoMes(operador: Operador): Promise<boolean>;
}
