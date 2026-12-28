import type { LoRestado } from '../../dominio/errores-de-prestacion.js';
import type { PrestacionAnual } from '../../dominio/periodo-de-prestacion.js';
import type { LineaDePrestacion } from '../../dominio/pagos-de-mas-de-prestacion.js';
import type { ReciboHistorico } from '../../dominio/calculo/finiquito/tipos.js';

/** Lo que el recibo dice que calculó de un período de aguinaldo o Bono 14 (centavos). */
export interface ComputoDePrestacion {
  trabajadorId: string;
  relacionId: string;
  prestacion: PrestacionAnual;
  periodo: string;
  calculado: number;
  yaPagado: number;
}

/** Los goces que restó el cómputo de vacaciones de un recibo (`huellaDeGoces`); vacía si no había. */
export interface GocesRestados {
  trabajadorId: string;
  relacionId: string;
  huella: string;
}

/** Otra planilla aprobada después que ya restó un pago de la que se quiere anular. */
export interface PagoYaRestado {
  planillaId: string;
  numero: number;
  tipo: string;
  trabajadorId: string;
  prestacion: LoRestado;
}

/** Lo de aguinaldo y Bono 14 de una planilla, para que no se paguen dos veces. */
export interface PrestacionesDeLaPlanilla {
  /**
   * Toma el candado de las personas de la planilla, en orden de `id` y `for no key update`, hasta el fin de la
   * transacción: dos aprobaciones (o una aprobación y una anulación) de la misma persona no corren a la vez.
   */
  bloquearPersonas(planillaId: string): Promise<void>;
  computos(planillaId: string): Promise<ComputoDePrestacion[]>;
  gocesRestados(planillaId: string): Promise<GocesRestados[]>;
  /** Las novedades que la planilla tomó al calcularse: las únicas que sus cómputos cuentan como pagado a cuenta. */
  novedadesTomadas(planillaId: string): Promise<Set<string>>;
  lineas(planillaId: string): Promise<LineaDePrestacion[]>;
  /** Los recibos de sueldos de la propia planilla por persona: lo ganado que todavía no está aprobado. */
  recibosPropios(planillaId: string): Promise<Map<string, ReciboHistorico[]>>;
  /** Las planillas aprobadas después que restaron un pago de esta, sin limitar por alcance. */
  yaRestadosPorOtras(planillaId: string): Promise<PagoYaRestado[]>;
  /** ¿Cambió lo pagado del séptimo desde que se calculó, por una planilla de vacaciones o para una de vacaciones? */
  septimoCambiado(planillaId: string): Promise<boolean>;
  /** El número de otra planilla vigente que restó el séptimo que esta de vacaciones pagó; `null` si ninguna. */
  planillaQueRestoElSeptimo(planillaId: string): Promise<number | null>;
  /** El número de la complementaria vigente de esta ordinaria que completó el séptimo de un goce o de una falta arreglada después de su cálculo. */
  complementariaQueCompletoElSeptimo(planillaId: string): Promise<number | null>;
  /** ¿Una planilla de vacaciones completó el séptimo de alguna semana de esta? */
  septimoCompletadoEnVacaciones(planillaId: string): Promise<boolean>;
}
