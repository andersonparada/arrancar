import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import type { EstadoDeFactura, FacturaAAnotar } from '../../servicios/soporte-de-ajuste.api';

export const ETIQUETAS_DE_FACTURA: Record<EstadoDeFactura, string> = {
  anotada: 'Factura anotada',
  pendiente: 'Factura pendiente',
  no_se_factura: 'No se factura',
  no_aplica: 'Factura no aplica',
};

export const TONO_DE_FACTURA: Record<EstadoDeFactura, 'campo' | 'trigo' | 'tierra'> = {
  anotada: 'campo',
  pendiente: 'trigo',
  no_se_factura: 'tierra',
  no_aplica: 'tierra',
};

export const AVISO_DE_COSTO_CERO =
  'Este faltante tiene costo Q0.00. Confirme que el producto no costó nada; si falta anotar su costo, anótelo antes de responder.';
export const AVISO_DE_REGIMEN_CORREGIDO =
  'Se indicó que no se factura porque la empresa no generaba débito fiscal, pero sus datos fiscales de hoy dicen que sí en esa fecha. Revíselo con su contador.';
export const TEXTO_DE_NO_ADMITIDAS =
  'Solo se puede indicar que no se factura un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto con su soporte completo; el de una empresa que no generaba débito fiscal en esa fecha; o el que tiene costo Q0.00, si responde quien puede ver los costos.';

/** Las líneas marcadas sobre las que todavía se puede responder. */
export const lineasFacturables = (ajuste: Ajuste): LineaDeAjuste[] =>
  ajuste.estado === 'aprobado'
    ? ajuste.lineas.filter((linea) => linea.requiereFactura && linea.factura.estado !== 'no_aplica')
    : [];

export const lineasSinFactura = (ajuste: Ajuste): LineaDeAjuste[] =>
  lineasFacturables(ajuste).filter((linea) => linea.admiteNoFacturarse);

export const pendientes = (lineas: readonly LineaDeAjuste[]): string[] =>
  lineas.filter((linea) => linea.factura.estado === 'pendiente').map((linea) => linea.id);

/** T-5: lo dicho por falta de débito fiscal ya no concuerda con los datos fiscales de hoy. */
export const conRegimenCorregido = (ajuste: Ajuste, linea: LineaDeAjuste): boolean =>
  linea.factura.porque === 'sin_debito_fiscal' && ajuste.generaDebitoFiscal && !ajuste.sinDatosFiscales;

/** Qué se anotó o se respondió, en una frase; vacío si nadie ha respondido. */
export function textoDeLaRespuesta({ factura }: LineaDeAjuste): string {
  if (!factura.resueltaEn) return '';
  const numero = [factura.serieFel, factura.numeroFel].filter(Boolean).join(' ');
  const que = numero ? `Factura ${numero}` : `Motivo: ${factura.motivo ?? ''}`;
  const quien = factura.resueltaPorNombre ? ` por ${factura.resueltaPorNombre}` : '';
  return `${que} · Anotado${quien} el ${formatearFechaHora(factura.resueltaEn)}`;
}

export const costoPorFacturarDe = ({ costoPorFacturar }: LineaDeAjuste): string =>
  costoPorFacturar === null ? '' : `Costo por facturar: ${formatearMonto(costoPorFacturar)}`;

export interface EdicionDeFactura {
  abierta: boolean;
  lineas: string[];
  serieFel: string;
  numeroFel: string;
  autorizacionFel: string;
  motivo: string;
}

export const facturaVacia = (): EdicionDeFactura => ({
  abierta: false,
  lineas: [],
  serieFel: '',
  numeroFel: '',
  autorizacionFel: '',
  motivo: '',
});

const sinDatosDeFactura = (e: EdicionDeFactura) => ![e.serieFel, e.numeroFel, e.autorizacionFel].some((v) => v.trim());

const distinta = ({ factura }: LineaDeAjuste, edicion: EdicionDeFactura): boolean =>
  factura.estado !== 'anotada' ||
  (factura.serieFel ?? '') !== edicion.serieFel.trim() ||
  (factura.numeroFel ?? '') !== edicion.numeroFel.trim() ||
  (factura.autorizacionFel ?? '').toLowerCase() !== edicion.autorizacionFel.trim().toLowerCase();

/** Las elegidas que ya tenían respuesta y cambian o se vacían: piden motivo. */
export function cambiaUnaRespuesta(edicion: EdicionDeFactura, lineas: readonly LineaDeAjuste[]): boolean {
  return lineas.some(
    (linea) =>
      edicion.lineas.includes(linea.id) &&
      linea.factura.resueltaEn !== null &&
      (sinDatosDeFactura(edicion) || distinta(linea, edicion)),
  );
}

export const vuelveAPendiente = (edicion: EdicionDeFactura, lineas: readonly LineaDeAjuste[]): boolean =>
  sinDatosDeFactura(edicion) && cambiaUnaRespuesta(edicion, lineas);

export function erroresDeFactura(edicion: EdicionDeFactura, lineas: readonly LineaDeAjuste[]) {
  const errores: Record<string, string> = {};
  if (!edicion.lineas.length) errores.lineas = 'Elija al menos un faltante.';
  if (!vuelveAPendiente(edicion, lineas)) {
    if (!edicion.numeroFel.trim()) errores.numeroFel = 'Escriba el número de la factura.';
    if (!edicion.autorizacionFel.trim()) errores.autorizacionFel = 'Escriba la autorización que trae la factura.';
  }
  if (cambiaUnaRespuesta(edicion, lineas) && !edicion.motivo.trim()) {
    errores.motivo = 'Escriba el motivo: cambia o quita una respuesta que ya se había dado.';
  }
  return errores;
}

export const datosDeFactura = (edicion: EdicionDeFactura): FacturaAAnotar => ({
  lineas: edicion.lineas,
  serieFel: textoONulo(edicion.serieFel),
  numeroFel: textoONulo(edicion.numeroFel),
  autorizacionFel: textoONulo(edicion.autorizacionFel),
  motivo: textoONulo(edicion.motivo),
});

export interface EdicionSinFactura {
  abierta: boolean;
  lineas: string[];
  motivo: string;
}

export const sinFacturaVacia = (): EdicionSinFactura => ({ abierta: false, lineas: [], motivo: '' });

export function erroresSinFactura({ lineas, motivo }: EdicionSinFactura): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!lineas.length) errores.lineas = 'Elija al menos un faltante.';
  if (!motivo.trim()) errores.motivo = 'Escriba el motivo: queda registrado en la auditoría.';
  return errores;
}
