/** Corregir la clase de una orden aplicada, en los dos sentidos: alimentos o embargo común. */
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type {
  CambioDeClase,
  CorreccionDeLaClase,
  FaltanteDeAlimentos,
  VistaDeLaClase,
} from '../../servicios/embargos-de-clase.tipos';
import type { EdicionDeDescuento } from '../descuentos/edicion-de-descuento';
import { erroresDelRespaldo, type EdicionDeLoRetenido } from './correccion-de-lo-que-se-retiene';
import { datosDelOficio } from './edicion-del-oficio';
import { erroresDelOficio } from './errores-del-oficio';

export interface EdicionDeClase extends EdicionDeLoRetenido {
  descuento: Descuento;
  resolucionId: string | null;
  /** ¿El oficio dice que también se tome de la indemnización? */
  indemnizacion: 'si' | 'no' | null;
}

export const EL_JUEZ_CAMBIO_LA_CLASE =
  'Entonces no se corrige: registre la resolución del juez en «Resoluciones», termine esta orden y registre la nueva.';

/** ¿Se corrige un embargo común que era una pensión? */
export const pasaAAlimentos = ({ clase }: Pick<Descuento, 'clase'>): boolean => clase === 'embargo_comun';

const DEL_OFICIO = [
  'inicioSegunElOficio',
  'rigeDesde',
  'traeAtrasos',
  'alimentosAtrasadosDesde',
  'montoDeAtrasos',
  'alcanzaLoRetenido',
];

function erroresDelOficioDeAlimentos(edicion: EdicionDeDescuento): Record<string, string> {
  const todos = erroresDelOficio(edicion, true);
  return Object.fromEntries(Object.entries(todos).filter(([campo]) => DEL_OFICIO.includes(campo)));
}

export function erroresDeLaClase(datos: EdicionDeClase): Record<string, string> {
  if (!pasaAAlimentos(datos.descuento)) return erroresDelRespaldo(datos);
  if (datos.quePaso !== 'siempre') {
    return { quePaso: datos.quePaso === 'juez' ? EL_JUEZ_CAMBIO_LA_CLASE : 'Responda qué pasó con el oficio.' };
  }
  return {
    ...erroresDelOficioDeAlimentos(datos.edicion),
    ...(datos.indemnizacion ? {} : { indemnizacion: 'Responda sí o no. Si el oficio no lo dice, responda «No».' }),
    ...erroresDelRespaldo(datos),
  };
}

function alimentosDe({ edicion, indemnizacion }: EdicionDeClase) {
  const oficio = datosDelOficio(edicion, true);
  const { inicioSegunElOficio, rigeDesde, alcanzaLoRetenido, traeAtrasos, montoDeAtrasos } = oficio;
  return {
    ...{ inicioSegunElOficio, rigeDesde, alcanzaLoRetenido, traeAtrasos, montoDeAtrasos },
    alimentosAtrasadosDesde: traeAtrasos === 'si' ? textoONulo(edicion.alimentosAtrasadosDesde) : null,
    alcanzaIndemnizacion: indemnizacion === 'si',
  };
}

export const correccionDeClase = (datos: EdicionDeClase): CorreccionDeLaClase => ({
  documentoDeRespaldo: datos.documentoDeRespaldo.trim(),
  motivo: datos.motivo.trim(),
  resolucionId: datos.resolucionId,
  ...(pasaAAlimentos(datos.descuento) ? { alimentos: alimentosDe(datos) } : {}),
});

export const resumenDeLaClase = (persona: string, descuento: Descuento): string =>
  pasaAAlimentos(descuento)
    ? `La orden de ${persona} quedará como pensión de alimentos desde la próxima planilla. Lo ya retenido se guarda para la pensión: no se le devuelve al trabajador. Lo que faltó retener antes no se le descuenta. Lo autoriza otra persona y mientras tanto rige lo de antes.`
    : `La orden de ${persona} dejará de ser de alimentos y será un embargo común, entera. Lo autoriza otra persona y mientras tanto rige lo de antes. Lo que ya se retuvo de más se pide devolver después.`;

/** Lo que faltó retener, o `null` si no faltó nada. */
export function textoDelFaltante({ lineas, total }: FaltanteDeAlimentos): string | null {
  if (!lineas.length) return null;
  const donde = lineas.length === 1 ? 'En 1 planilla' : `En ${lineas.length} planillas`;
  return `${donde} se retuvieron ${formatearMonto(total)} menos de lo que tocaba. No se lo descuente: avise al juzgado y espere lo que ordene.`;
}

const enCentavos = (monto: string): number => Math.round(Number(monto) * 100);

/** Por qué en algún período lo que faltó no es la resta de sus dos cifras; `null` si en todos lo es. */
export function notaDelFaltante({ lineas }: FaltanteDeAlimentos): string | null {
  const recortado = lineas.some(
    ({ retenido, leTocaba, falto }) => enCentavos(leTocaba) - enCentavos(retenido) !== enCentavos(falto),
  );
  return recortado
    ? '«Faltó» ya descuenta lo retenido en otros períodos del mismo mes y no pasa del total que manda la orden.'
    : null;
}

/** En la ficha, lo que faltó antes de que la orden se corrigiera a pensión; `null` si no se corrigió o no faltó. */
export function faltanteDeLaFicha({ cambios, faltante }: VistaDeLaClase, clase: string): FaltanteDeAlimentos | null {
  const corregida = clase === 'embargo_alimentos' && cambios.some(({ a }) => a === clase);
  return corregida && faltante.lineas.length ? faltante : null;
}

const NOMBRES: Record<string, string> = { embargo_comun: 'embargo común', embargo_alimentos: 'pensión de alimentos' };

export const textoDelCambioDeClase = ({ de, a, autorizadoEl, pidio, autorizo }: CambioDeClase): string =>
  `Se corrigió de ${NOMBRES[de] ?? de} a ${NOMBRES[a] ?? a} el ${formatearFecha(autorizadoEl.slice(0, 10))}, pidió ${pidio}, autorizó ${autorizo ?? 'alguien que no consta'}.`;
