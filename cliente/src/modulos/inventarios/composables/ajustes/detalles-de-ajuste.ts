import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { ETIQUETAS_DE_ESTADO_DE_AJUSTE } from './textos-de-ajuste';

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
};

/** El de una venta anulada no se anula desde Inventarios: la venta ya terminó y no mandará otra orden. */
export const sePuedeAnularElAjuste = (ajuste: Pick<Ajuste, 'estado' | 'origen'>): boolean =>
  ajuste.estado === 'aprobado' && ajuste.origen !== 'venta_anulada';

/** Quien lo aprobó; en una venta anulada es quien autorizó la anulación. */
function detalleDeLaAprobacion({ origen, aprobadoPorNombre, autoaprobada }: Ajuste): [string, string | null] {
  const etiqueta = origen === 'venta_anulada' ? 'Autorizó' : 'Aprobado por';
  if (!aprobadoPorNombre) return [etiqueta, null];
  return [etiqueta, autoaprobada ? `${aprobadoPorNombre} (autoaprobada)` : aprobadoPorNombre];
}

/** Lo que muestra la tarjeta de la lista. */
export const detallesDeLaTarjetaDeAjuste = (ajuste: Ajuste): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(ajuste.fecha) },
  { etiqueta: 'Bodega', valor: formatearTexto(ajuste.bodegaNombre) },
  { etiqueta: 'Contenido', valor: resumenDeLineas(ajuste.lineas) },
  ...(ajuste.origen === 'manual' ? [] : [{ etiqueta: 'Origen', valor: ETIQUETAS_DE_ORIGEN[ajuste.origen] }]),
  ...(ajuste.requiereFactura ? [{ etiqueta: 'Requiere factura', valor: formatearSiNo(true) }] : []),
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
  if (ajuste.requiereFactura) detalles.push({ etiqueta: 'Requiere factura', valor: formatearSiNo(true) });
  return detalles;
}

/** ¿Se pueden subir soportes? Solo mientras el ajuste espera su aprobación (lo dice el estado que manda el servidor). */
export const admiteSoportes = (ajuste: Pick<Ajuste, 'estado'>): boolean => ajuste.estado === 'por_aprobar';

/** Las líneas de un faltante sin archivo de soporte, para recordar adjuntarlo antes de aprobar. */
export const lineasSinArchivo = (ajuste: Ajuste): LineaDeAjuste[] =>
  ajuste.lineas.filter((linea) => linea.soporteNumero && !linea.tieneArchivo);

const CAUSAS_EXENTAS = ['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto'];

/** Un faltante de causa exceptuada: solo con número y archivo de soporte queda exento de IVA (lo decide el servidor). */
const esFaltanteExceptuado = (linea: LineaDeAjuste): boolean =>
  linea.cantidad.startsWith('-') && CAUSAS_EXENTAS.includes(linea.causa);

/** Faltantes exceptuados sin número de acta o denuncia: el número no se agrega después, hay que rechazar y registrar de nuevo. */
export const lineasSinNumeroDeSoporte = (ajuste: Ajuste): LineaDeAjuste[] =>
  ajuste.lineas.filter((linea) => esFaltanteExceptuado(linea) && !linea.soporteNumero);

/** Aviso de la ficha para las líneas sin número de soporte, o `null` si no hay. */
export function avisoDeSoporteSinNumero(ajuste: Ajuste): string | null {
  const cuantas = lineasSinNumeroDeSoporte(ajuste).length;
  if (!cuantas) return null;
  return `Falta el número del acta en ${cuantas} línea(s): rechace y registre de nuevo para que quede exento. Sin el número, el faltante lleva IVA aunque se adjunte el archivo.`;
}

/** Los avisos del servidor y, mientras espera aprobación, el de los faltantes sin número de soporte. */
export function avisosDeLaFicha(ajuste: Ajuste): string[] {
  const aviso = admiteSoportes(ajuste) ? avisoDeSoporteSinNumero(ajuste) : null;
  return aviso ? [...ajuste.avisos, aviso] : ajuste.avisos;
}
