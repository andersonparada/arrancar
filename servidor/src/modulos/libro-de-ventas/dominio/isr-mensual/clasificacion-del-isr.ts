import { isrPorEscalones, type ConfiguracionDeRetenciones } from '../retenciones/configuracion-de-retenciones.js';
import type { TipoDeDocumento, TipoDte } from '../tipos-de-documento.js';

export type EstadoDeLaRetencionDeIsr = 'esperada' | 'informada' | 'con_constancia';
export type ClasificacionDelIsr = 'sujeta_a_retencion' | 'pago_directo';

/** La factura que corrige una nota: de ella toma su clasificación. */
export interface FacturaAfectadaParaElIsr {
  id: string;
  /** La base sin IVA de la factura, en centavos, sin signo. */
  base: number;
}

/** Un documento del mes de emisión con su base sin IVA, en centavos y con signo (la nota de crédito resta). */
export interface DocumentoParaElIsr {
  id: string;
  tipo: TipoDeDocumento;
  tipoDte: TipoDte | null;
  fecha: string;
  serie: string | null;
  numero: string;
  nombre: string;
  base: number;
  /** Solo en una nota apuntada a una factura del sistema. */
  afectada: FacturaAfectadaParaElIsr | null;
  /** Ventas exentas y no afectas de IVA del documento, con signo (informativo). */
  exentoDeIva: number;
}

export interface FilaDelIsr {
  documentoId: string;
  fecha: string;
  tipoDte: TipoDte | null;
  serie: string | null;
  numero: string;
  nombre: string;
  base: number;
  clasificacion: ClasificacionDelIsr;
  /** La retención de ISR de la factura (o de la que corrige la nota); nulo si no tiene. */
  retencion: EstadoDeLaRetencionDeIsr | null;
}

export interface CifrasDelIsrMensual {
  /** Todo lo facturado del mes sin IVA, con notas (SAT-1311: rentas totales). */
  rentasTotales: number;
  /** Informativo: ventas exentas y no afectas de IVA. Un exento de IVA no siempre lo es de ISR (VC-P29). */
  ventasExentasDeIva: number;
  rentasConRetencion: number;
  rentasDePagoDirecto: number;
  /** 5 % hasta el tramo y 7 % del excedente, sobre el total mensual de pago directo. */
  impuestoDelPagoDirecto: number;
}

export interface IsrMensualDelPeriodo extends CifrasDelIsrMensual {
  filas: FilaDelIsr[];
}

const ESCRITA = new Set<TipoDeDocumento>(['nota_de_credito', 'nota_de_debito']);

/**
 * La factura es «sujeta a retención» si tiene una retención de ISR vigente (esperada, informada o con constancia; no
 * importa si ya se descontó) **y** su base pasa del mínimo; las demás van a pago directo. La nota sigue a la factura que
 * corrige (§7.6, V-6). Una nota sobre una factura del sistema anterior no la conoce: va a pago directo.
 */
function clasificar(documento: DocumentoParaElIsr, contexto: ContextoDeClasificacion): FilaDelIsr {
  const esNota = ESCRITA.has(documento.tipo);
  const origen = esNota ? documento.afectada : { id: documento.id, base: Math.abs(documento.base) };
  const retencion = origen ? (contexto.retenciones.get(origen.id) ?? null) : null;
  const sujeta = retencion !== null && origen !== null && origen.base > contexto.configuracion.minimoIsr;
  return {
    documentoId: documento.id,
    fecha: documento.fecha,
    tipoDte: documento.tipoDte,
    serie: documento.serie,
    numero: documento.numero,
    nombre: documento.nombre,
    base: documento.base,
    clasificacion: sujeta ? 'sujeta_a_retencion' : 'pago_directo',
    retencion,
  };
}

interface ContextoDeClasificacion {
  retenciones: ReadonlyMap<string, EstadoDeLaRetencionDeIsr>;
  configuracion: Pick<ConfiguracionDeRetenciones, 'minimoIsr'>;
}

const sumar = (filas: FilaDelIsr[], clasificacion: ClasificacionDelIsr): number =>
  filas.filter((fila) => fila.clasificacion === clasificacion).reduce((suma, fila) => suma + fila.base, 0);

export interface EntradaDelIsr {
  documentos: DocumentoParaElIsr[];
  retenciones: ReadonlyMap<string, EstadoDeLaRetencionDeIsr>;
  configuracion: ConfiguracionDeRetenciones;
}

/** Clasifica cada documento del mes y calcula las cifras del ISR mensual. Función pura, en centavos. */
export function isrMensualDelPeriodo({ documentos, retenciones, configuracion }: EntradaDelIsr): IsrMensualDelPeriodo {
  const filas = documentos.map((documento) => clasificar(documento, { retenciones, configuracion }));
  const pagoDirecto = sumar(filas, 'pago_directo');
  return {
    filas,
    rentasTotales: filas.reduce((suma, fila) => suma + fila.base, 0),
    ventasExentasDeIva: documentos.reduce((suma, documento) => suma + documento.exentoDeIva, 0),
    rentasConRetencion: sumar(filas, 'sujeta_a_retencion'),
    rentasDePagoDirecto: pagoDirecto,
    impuestoDelPagoDirecto: isrPorEscalones(Math.max(0, pagoDirecto), configuracion),
  };
}
