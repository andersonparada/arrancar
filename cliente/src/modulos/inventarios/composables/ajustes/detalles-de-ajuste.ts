import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { avisoAlAnularUnaReclasificacion } from '../compartido/reclasificacion-anulable';
import {
  AVISO_SIN_DATOS_FISCALES,
  esCausaExceptuada,
  ETIQUETAS_DE_ESTADO_DE_AJUSTE,
  RESUMEN_DE_ANULACION,
  RESUMEN_DE_APROBACION,
} from './textos-de-ajuste';

export const tituloDeAjuste = (ajuste: Pick<Ajuste, 'numero'>): string => `Ajuste n.º ${ajuste.numero}`;

/** «3 faltantes y 1 sobrante»: lo que el ajuste dice de un vistazo. */
export function resumenDeLineas(lineas: Pick<LineaDeAjuste, 'cantidad'>[]): string {
  const faltantes = lineas.filter((linea) => linea.cantidad.startsWith('-')).length;
  const sobrantes = lineas.length - faltantes;
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const partes = [
    faltantes ? plural(faltantes, 'faltante', 'faltantes') : '',
    sobrantes ? plural(sobrantes, 'sobrante', 'sobrantes') : '',
  ].filter(Boolean);
  return partes.join(' y ');
}

const ETIQUETAS_DE_ORIGEN: Record<Ajuste['origen'], string> = {
  manual: 'Manual',
  conteo: 'Inventario físico',
  venta_anulada: 'Por venta anulada',
  produccion: 'Pérdida de producción',
};

/** Quien lo aprobó; en una venta anulada es quien autorizó la anulación. */
function detalleDeLaAprobacion(ajuste: Ajuste): [string, string | null] {
  const { origen, aprobadoPorNombre, autoaprobada, aprobadoPorElDueno } = ajuste;
  const etiqueta = origen === 'venta_anulada' ? 'Autorizó' : 'Aprobado por';
  if (!aprobadoPorNombre) return [etiqueta, null];
  if (aprobadoPorElDueno) return [etiqueta, `${aprobadoPorNombre}. Aprobado por el dueño, sin otra persona`];
  return [etiqueta, autoaprobada ? `${aprobadoPorNombre} (autoaprobada)` : aprobadoPorNombre];
}

/** Lo que muestra la tarjeta de la lista. */
export const detallesDeLaTarjetaDeAjuste = (ajuste: Ajuste): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(ajuste.fecha) },
  { etiqueta: 'Bodega', valor: formatearTexto(ajuste.bodegaNombre) },
  { etiqueta: 'Contenido', valor: resumenDeLineas(ajuste.lineas) },
  ...(ajuste.origen === 'manual' ? [] : [{ etiqueta: 'Origen', valor: ETIQUETAS_DE_ORIGEN[ajuste.origen] }]),
  ...(ajuste.facturasPendientes ? [{ etiqueta: 'Facturas pendientes', valor: String(ajuste.facturasPendientes) }] : []),
];

/** Lo que muestra la ficha: solo lo que el ajuste tiene. */
export function detallesDeLaFichaDeAjuste(ajuste: Ajuste): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(ajuste.fecha) },
    { etiqueta: 'Bodega', valor: formatearTexto(ajuste.bodegaNombre) },
    { etiqueta: 'Estado', valor: ETIQUETAS_DE_ESTADO_DE_AJUSTE[ajuste.estado] },
  ];
  const opcionales: [string, string | null, boolean?][] = [
    ['Origen', ajuste.origen === 'manual' ? null : ETIQUETAS_DE_ORIGEN[ajuste.origen]],
    detalleDeLaAprobacion(ajuste),
    ['Aprobado el', ajuste.aprobadoEn ? formatearFechaHora(ajuste.aprobadoEn) : null],
    ['Rechazado el', ajuste.rechazadoEn ? formatearFechaHora(ajuste.rechazadoEn) : null],
    ['Motivo del rechazo', ajuste.motivoDeRechazo, true],
    ['Motivo de la anulación', ajuste.motivoDeAnulacion, true],
    ['Observaciones', ajuste.observaciones, true],
  ];
  for (const [etiqueta, valor, largo] of opcionales) if (valor) detalles.push({ etiqueta, valor, largo });
  if (ajuste.facturasPendientes) {
    detalles.push({ etiqueta: 'Facturas pendientes', valor: String(ajuste.facturasPendientes) });
  }
  return detalles;
}

/** ¿Se pueden subir soportes? Solo mientras el ajuste espera su aprobación (lo dice el estado que manda el servidor). */
export const admiteSoportes = (ajuste: Pick<Ajuste, 'estado'>): boolean => ajuste.estado === 'por_aprobar';

/** Las líneas de un faltante sin archivo de soporte, para recordar adjuntarlo antes de aprobar. */
export const lineasSinArchivo = (ajuste: Ajuste): LineaDeAjuste[] =>
  ajuste.lineas.filter((linea) => linea.soporteNumero && !linea.tieneArchivo);

/** Un faltante de causa exceptuada: solo con número y archivo de soporte queda exento de IVA (lo decide el servidor). */
const esFaltanteExceptuado = (linea: LineaDeAjuste): boolean =>
  linea.cantidad.startsWith('-') && esCausaExceptuada(linea.causa);

/** Faltantes exceptuados sin número de acta o denuncia: se anota en la ficha antes de aprobar. */
export const lineasSinNumeroDeSoporte = (ajuste: Ajuste): LineaDeAjuste[] =>
  ajuste.lineas.filter((linea) => esFaltanteExceptuado(linea) && !linea.soporteNumero);

/** Aviso de la ficha para las líneas sin número de soporte, o `null` si no hay. */
export function avisoDeSoporteSinNumero(ajuste: Ajuste): string | null {
  const cuantas = lineasSinNumeroDeSoporte(ajuste).length;
  if (!cuantas) return null;
  const marca = ajuste.generaDebitoFiscal ? ' y, en el régimen general del IVA, marcadas «Requiere factura»' : '';
  return `Falta el número del acta o de la denuncia en ${cuantas} línea(s). Anótelo antes de aprobar; si no, quedan «sin soporte»${marca}.`;
}

/** Aviso de las líneas con número de soporte pero sin su archivo, mientras el ajuste espera, o `null`. */
export function avisoDeSoporteSinArchivo(ajuste: Ajuste): string | null {
  const cuantas = admiteSoportes(ajuste) ? lineasSinArchivo(ajuste).length : 0;
  if (!cuantas) return null;
  return `Hay ${cuantas} línea(s) con número de soporte pero sin su archivo. Adjúntelo antes de aprobar; si no, quedan «sin soporte».`;
}

function avisoDeAprobarSinSoporte(ajuste: Ajuste): string {
  const cuantas = ajuste.lineas.filter(
    (linea) => esFaltanteExceptuado(linea) && !(linea.soporteNumero && linea.tieneArchivo),
  ).length;
  if (!cuantas) return '';
  const marca = ajuste.generaDebitoFiscal
    ? ' En el régimen general del IVA quedarán marcadas «Requiere factura», y completar el soporte después no quita la marca.'
    : '';
  return ` ${cuantas} línea(s) por vencimiento, caso fortuito o robo se aprobarán sin soporte.${marca}`;
}

/** Lo que se confirma al aprobar: el resumen, los faltantes sin soporte y, en un inventario físico, las causas. */
export function mensajeDeAprobacion(ajuste: Ajuste): string {
  const causas =
    ajuste.origen === 'conteo' ? ' Revise la causa de cada faltante: después de aprobar ya no se puede cambiar.' : '';
  return `${RESUMEN_DE_APROBACION}${avisoDeAprobarSinSoporte(ajuste)}${causas}`;
}

/** «2 faltantes con soporte y 1 sin soporte», lo que el servidor cuenta al aprobar; vacío si no hubo faltantes. */
export function resumenDeSoportes({ faltantesConSoporte, faltantesSinSoporte }: Ajuste): string {
  const con = faltantesConSoporte ?? 0;
  const sin = faltantesSinSoporte ?? 0;
  if (con + sin === 0) return '';
  return `Faltantes con soporte: ${con}; sin soporte: ${sin}.`;
}

/**
 * Lo que se confirma al anular: el de una venta anulada vuelve a subir la existencia (J-P1) y, con factura anotada, la
 * corrección tiene plazo.
 */
export function resumenDeAnulacionDeAjuste(ajuste: Ajuste): string {
  const { origen, bodegaNombre: bodega, fecha } = ajuste;
  const resumen =
    origen === 'venta_anulada' ? avisoAlAnularUnaReclasificacion({ bodega, fecha }) : RESUMEN_DE_ANULACION;
  const facturadas = ajuste.lineas.filter((linea) => linea.factura.estado === 'anotada').length;
  if (!facturadas) return resumen;
  return `${resumen} Tiene factura anotada en ${facturadas} línea(s). Consulte pronto a su contador: la corrección tiene plazo.`;
}

/** Los avisos del servidor, el de los faltantes sin número y el de que no hay datos fiscales. */
export function avisosDeLaFicha(ajuste: Ajuste): string[] {
  const sinNumero = admiteSoportes(ajuste) ? avisoDeSoporteSinNumero(ajuste) : null;
  const hayFaltantes = ajuste.lineas.some((linea) => linea.cantidad.startsWith('-'));
  const sinDatos = ajuste.sinDatosFiscales && hayFaltantes && !ajuste.avisos.some((a) => a.includes('datos fiscales'));
  return [...ajuste.avisos, ...(sinNumero ? [sinNumero] : []), ...(sinDatos ? [AVISO_SIN_DATOS_FISCALES] : [])];
}
