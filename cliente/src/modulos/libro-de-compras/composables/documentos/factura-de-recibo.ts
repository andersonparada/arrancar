import { formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DteRecibido } from '../../servicios/dte-recibidos.api';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import type {
  FacturaDeReciboAnotada,
  FacturaDeReciboSolicitada,
  RebajaDeCosto,
} from '../../servicios/respaldo-de-recibos.api';
import { fechaEnTexto } from './edicion-de-documento';
import { familiaDelCodigo, TIPOS_SAT } from './tipos-de-documento-sat';
import { datosFiscalesContestados, type RespuestasFiscales } from './preguntas-fiscales';
import { FACTURA_DE_RECIBO } from '../../textos-de-respaldo';

/** Lo que se escribe (o se llena desde la SAT) de la factura que llegó. */
export interface EdicionDeFactura {
  tipoDte: string;
  serie: string;
  numero: string;
  autorizacionFel: string;
  nitEmisor: string;
  total: string;
  fechaEmision: string;
  fechaRecepcion: string;
  /** `AAAA-MM`; vacío: el que propone el libro. */
  periodo: string;
}

export const edicionVacia = (recibo: Pick<FichaDeDocumento, 'nitEmisor' | 'totales'>): EdicionDeFactura => ({
  tipoDte: 'FACT',
  serie: '',
  numero: '',
  autorizacionFel: '',
  nitEmisor: recibo.nitEmisor ?? '',
  total: recibo.totales.total,
  fechaEmision: '',
  fechaRecepcion: '',
  periodo: '',
});

/** Las facturas vigentes (ni notas ni recibos), por nombre. */
export const OPCIONES_DE_TIPO_DE_FACTURA = TIPOS_SAT.filter(
  ({ familia, derogado }) =>
    !derogado && ['factura', 'factura_pequeno_contribuyente', 'factura_primario_pecuario'].includes(familia),
)
  .map(({ codigo, nombre }) => ({ valor: codigo, texto: nombre }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

const soloNit = (nit: string) => nit.replace(/[\s-]/g, '').toUpperCase();

/** De la bandeja de la SAT, las pendientes que pueden ser la factura: mismo total y, si se sabe, mismo emisor. */
export function dtesQueCalzan(recibo: Pick<FichaDeDocumento, 'nitEmisor' | 'totales'>, dtes: DteRecibido[]) {
  const nit = recibo.nitEmisor ? soloNit(recibo.nitEmisor) : null;
  return dtes.filter(
    (dte) =>
      dte.estadoSat === 'vigente' &&
      dte.total === recibo.totales.total &&
      (!nit || soloNit(dte.nitEmisor) === nit) &&
      OPCIONES_DE_TIPO_DE_FACTURA.some(({ valor }) => valor === dte.tipoDte),
  );
}

export const textoDelDte = (dte: DteRecibido): string =>
  `${dte.serie}-${dte.numero} del ${formatearFecha(dte.fechaEmision)}, ${dte.nombreEmisor}`;

export const edicionDesdeDte = (actual: EdicionDeFactura, dte: DteRecibido): EdicionDeFactura => ({
  ...actual,
  tipoDte: dte.tipoDte,
  serie: dte.serie,
  numero: dte.numero,
  autorizacionFel: dte.autorizacionFel,
  nitEmisor: dte.nitEmisor,
  total: dte.total,
  fechaEmision: dte.fechaEmision,
});

const OBLIGATORIOS: [keyof EdicionDeFactura, string][] = [
  ['numero', 'Escriba el número de la factura.'],
  ['autorizacionFel', 'Escriba la autorización: la trae impresa la factura.'],
  ['nitEmisor', 'Escriba el NIT de quien emitió la factura.'],
  ['total', 'Escriba el total que dice la factura.'],
  ['fechaEmision', 'Escriba la fecha de la factura.'],
];

/** Lo que falta o no puede ser, por campo; vacío si se puede revisar. `hoy` en `AAAA-MM-DD`. */
export function erroresDeLaFactura(edicion: EdicionDeFactura, hoy = fechaEnTexto(new Date())): Record<string, string> {
  const errores = Object.fromEntries(OBLIGATORIOS.filter(([campo]) => !edicion[campo].trim()));
  if (edicion.fechaEmision > hoy) errores.fechaEmision = 'La fecha de la factura no puede ser futura.';
  return errores;
}

/** El cuerpo que espera el servidor. */
export function solicitudDeFactura(
  edicion: EdicionDeFactura,
  respuestas: RespuestasFiscales,
  confirmarCambioDeRegimen: boolean,
): FacturaDeReciboSolicitada {
  return {
    tipo: familiaDelCodigo(edicion.tipoDte)!,
    tipoDte: edicion.tipoDte,
    nitEmisor: edicion.nitEmisor.trim(),
    serie: edicion.serie.trim() || null,
    numero: edicion.numero.trim(),
    autorizacionFel: edicion.autorizacionFel.trim(),
    fechaEmision: edicion.fechaEmision,
    fechaRecepcion: edicion.fechaRecepcion || null,
    periodo: edicion.periodo ? `${edicion.periodo}-01` : null,
    total: edicion.total.trim(),
    datosFiscalesDelProveedor: datosFiscalesContestados(respuestas),
    confirmarCambioDeRegimen,
  };
}

const PARTES: [keyof RebajaDeCosto, string][] = [
  ['enBodega', 'en existencia'],
  ['yaUsado', 'ya usado o vendido'],
  ['sinRecibir', 'por recibir, que entrará sin el IVA'],
  ['gasto', 'en el gasto'],
];

/** Cuánto baja el costo y de dónde; con un solo lugar no se repite el monto. */
function fraseDelCosto(rebaja: RebajaDeCosto): string {
  const partes = PARTES.filter(([clave]) => Number(rebaja[clave]) !== 0);
  const inicio = `El costo baja ${formatearMonto(rebaja.total)}`;
  if (partes.length === 1) return `${inicio} ${partes[0]![1]}.`;
  return `${inicio}: ${partes.map(([clave, texto]) => `${formatearMonto(rebaja[clave])} ${texto}`).join(', ')}.`;
}

/** Lo que va a pasar al confirmar, una línea por cosa; no menciona lo que no cambia de la cuenta. */
export function resumenDeLaFactura({ documento, rebaja }: FacturaDeReciboAnotada): string[] {
  const { deudaIgual, sinCredito } = FACTURA_DE_RECIBO;
  if (Number(rebaja.total) === 0) return [sinCredito, deudaIgual];
  return [
    `El crédito de IVA de ${formatearMonto(rebaja.total)} entra en el libro de ${formatearMes(documento.periodo)}.`,
    fraseDelCosto(rebaja),
    deudaIgual,
  ];
}
