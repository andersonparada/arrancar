import type { MedicionDeLaLinea } from './orden-para-medir.js';
import type { Afectaciones, Naturaleza, TipoDeConcepto } from '../naturalezas.js';

/** De dónde sale una línea del recibo (`lineas_de_recibo.origen`; `ajuste_manual` lo pone PL-6 y `descuento_programado`, el descuento programado). */
export type OrigenDeLinea = 'condicion' | 'novedad' | 'sistema' | 'ajuste_manual' | 'descuento_programado';

/** Una línea del recibo con la foto de las afectaciones del concepto (cambiar el concepto después no la altera). */
export interface LineaCalculada {
  conceptoId: string;
  codigo: string;
  claveDeSistema: string | null;
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  afectaciones: Afectaciones;
  /** Días, horas o unidades con dos decimales. */
  cantidad: string | null;
  /** La tarifa o el porcentaje usado, en texto. */
  valor: string | null;
  /** Lo sobre lo que se calculó (porcentajes, séptimo): centavos. */
  base: number | null;
  /** Centavos, nunca negativo. */
  monto: number;
  origen: OrigenDeLinea;
  /** De una línea ajustada a mano, quién la había pagado: con eso un goce sabe si lo de la condición ya se pagó. */
  origenAntesDelAjuste?: OrigenDeLinea | null;
  novedadId: string | null;
  /** El descuento programado que la originó (embargo, anticipo, préstamo…); con él se calcula su saldo. */
  descuentoProgramadoId: string | null;
  /** El tercero al que se acreditó lo retenido; solo en las líneas de un descuento programado con beneficiario. */
  beneficiarioAcreditadoId?: string | null;
  /** Lo que se midió de un embargo (§43.5). No sale en el recibo ni en ningún informe. */
  medicionDeEmbargo?: MedicionDeLaLinea;
  /** Inicio de la semana de trabajo de una línea de séptimo o de asueto. */
  semanaDesde: string | null;
  /** El día que paga una línea de asueto; ausente o nulo en las demás. */
  fechaDelAsueto?: string | null;
  /** La fecha trabajada que completa; solo la llevan los dos complementos. */
  fecha?: string | null;
  /** De un complemento, lo que se paga porque la empresa cortó el día (centavos): es costo de tiempo perdido. */
  tiempoPerdido?: number | null;
  /** Primer día del período de aguinaldo o Bono 14 que paga la línea. */
  periodoDePrestacion?: string | null;
  /** Lo que no cupo en el neto y queda pendiente (descuentos). */
  pendienteNoDescontado: number;
  /** Lo que alguien fijó a mano en la línea de un descuento programado; el finiquito pide eso aunque lo aplicado sea menos (PL-8f). */
  montoAjustado?: number | null;
  /** Solo en los embargos del finiquito: de qué fuente salió lo retenido (PL-8f, §37.11). */
  repartoPorFuente?: RepartoPorFuente | null;
}

/**
 * Lo que un embargo del finiquito tomó de cada fuente (centavos): lo salarial, la indemnización, el aguinaldo y el Bono 14.
 * La suma es el monto de la línea; cada prestación tiene su propia exención del ISR (Decreto 10-2012, art. 70).
 */
export interface RepartoPorFuente {
  salarial: number;
  indemnizacion: number;
  aguinaldo: number;
  bono14: number;
}

/** Algo que el usuario debe saber del recibo: un código y, si hace falta, un dato corto. Nunca lleva cifras de dinero (§15). */
export interface AvisoDeRecibo {
  codigo: string;
  detalle: string | null;
  /** Con `saldo_de_deuda_sin_cubrir`: la clase del descuento (anticipo, deuda con el patrono, préstamo de tercero…). */
  clase?: string;
  /** Con `saldo_de_deuda_sin_cubrir`: por qué quedó el saldo (`limite_legal`, `sin_disponible`, `sin_autorizacion_aguinaldo_bono14`, `monto_desconocido`, `conservado_por_la_empresa`, `ajustado_por_la_empresa` o `saldo_del_descuento`). */
  causa?: string;
  /** Con `cuota_del_mes_con_faltante`: lo que falta de la cuota, en texto de dinero; sin ver embargos o montos no sale. */
  monto?: string;
}

/** Las bases del recibo (`recibos.base_*`), en centavos. */
export interface BasesDelRecibo {
  seguridadSocial: number;
  isr: number;
  ordinaria: number;
  indemnizacion: number;
  vacaciones: number;
}

export interface ReciboCalculado {
  /** Con dos decimales (`numeric(5,2)`). */
  diasPagados: string;
  diasLaborados: string;
  afiliadoIgss: boolean;
  /** Afiliado y con la empresa `inscrita` o `en_tramite` (D22-19). */
  cotizaIgss: boolean;
  sinDocumento: boolean;
  bases: BasesDelRecibo;
  devengado: number;
  /** Lo devengado en especie: no sale en el neto (B1). */
  especie: number;
  descuentos: number;
  neto: number;
  aportes: number;
  provisiones: number;
  lineas: LineaCalculada[];
  avisos: AvisoDeRecibo[];
}

/** Un jornalero sin nada devengado no recibe recibo: la planilla lo lista en sus avisos (§21.4, art. 88). */
export interface SinRecibo {
  hayRecibo: false;
  aviso: AvisoDeRecibo;
}

export interface ConRecibo {
  hayRecibo: true;
  recibo: ReciboCalculado;
}

export type ResultadoDelCalculo = SinRecibo | ConRecibo;
