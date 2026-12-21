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
  novedadId: string | null;
  /** El descuento programado que la originó (embargo, anticipo, préstamo…); con él se calcula su saldo. */
  descuentoProgramadoId: string | null;
  /** Inicio de la semana de trabajo de una línea de séptimo o de asueto. */
  semanaDesde: string | null;
  /** Primer día del período de aguinaldo o Bono 14 que paga la línea. */
  periodoDePrestacion?: string | null;
  /** Lo que no cupo en el neto y queda pendiente (descuentos). */
  pendienteNoDescontado: number;
}

/** Algo que el usuario debe saber del recibo: un código y, si hace falta, un dato corto. Nunca lleva cifras de dinero (§15). */
export interface AvisoDeRecibo {
  codigo: string;
  detalle: string | null;
  /** Con `saldo_de_deuda_sin_cubrir`: la clase del descuento (anticipo, deuda con el patrono, préstamo de tercero…). */
  clase?: string;
  /** Con `saldo_de_deuda_sin_cubrir`: por qué quedó el saldo (`limite_legal`, `sin_disponible` o `conservado_por_la_empresa`). */
  causa?: string;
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
