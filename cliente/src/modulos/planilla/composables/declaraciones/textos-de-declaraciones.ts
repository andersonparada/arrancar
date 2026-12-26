import { textoDelAvisoDePago } from '../pagos/textos-de-pagos';
import type {
  AvisoDeDeclaracion,
  EstadoDeDeclaracion,
  EstadoDelPagoDeIsr,
  IsrDelMes,
} from '../../servicios/declaraciones.tipos';
import { nombreDelMes } from './mes-de-declaracion';

type Tono = 'campo' | 'trigo' | 'tierra' | 'rojo';

export const NOMBRES_DE_ESTADO_DE_DECLARACION: Record<EstadoDeDeclaracion, string> = {
  preparada: 'Preparada',
  presentada: 'Presentada',
  pagada: 'Pagada',
  anulada: 'Anulada',
};

export const TONOS_DE_ESTADO_DE_DECLARACION: Record<EstadoDeDeclaracion, Tono> = {
  preparada: 'trigo',
  presentada: 'tierra',
  pagada: 'campo',
  anulada: 'rojo',
};

export const NOMBRES_DE_ESTADO_DE_PAGO_DE_ISR: Record<EstadoDelPagoDeIsr, string> = {
  vigente: 'Pagado',
  anulado: 'Anulado',
};

export const TONOS_DE_ESTADO_DE_PAGO_DE_ISR: Record<EstadoDelPagoDeIsr, Tono> = { vigente: 'campo', anulado: 'rojo' };

/** El aviso que explica por qué no se ven las cifras; se muestra como nota, no como algo por revisar. */
export const CODIGO_DE_ALCANCE_PARCIAL = 'declaraciones_con_alcance_parcial';

/** La insignia del ISR de un mes: sin las cifras no se sabe si hubo retención, solo si hay un pago. */
export function estadoDelIsr(isr: Pick<IsrDelMes, 'retenido' | 'pago' | 'cifrasOcultas'>): {
  texto: string;
  tono: Tono;
} {
  if (isr.pago) return { texto: 'Pagado a la SAT', tono: 'campo' };
  if (isr.cifrasOcultas) return { texto: 'Sin pago registrado', tono: 'tierra' };
  const sinRetencion = isr.retenido !== null && Number(isr.retenido) <= 0;
  return sinRetencion ? { texto: 'Sin retención', tono: 'tierra' } : { texto: 'Por pagar', tono: 'trigo' };
}

const plural = (n: string, uno: string, varios: string): string => (n === '1' ? uno : varios);

/** Cómo se dice cada aviso; `detalle` es el mes o la cantidad que manda el servidor. */
const TEXTOS: Record<string, (detalle: string) => string> = {
  afiliacion_sin_numero: (d) =>
    d === ''
      ? 'Hay personas declaradas sin número de afiliación al IGSS. Anótelo en sus fichas antes de que se presente.'
      : `${d} ${plural(d, 'persona declarada no tiene', 'personas declaradas no tienen')} número de afiliación al IGSS. Anótelo en su ficha antes de presentar.`,
  planillas_sin_aprobar: (d) =>
    d === ''
      ? 'Hay planillas de este mes sin aprobar, que no suman en las cifras. Si se aprueban después de presentar, irán en el mes siguiente.'
      : `${d} ${plural(d, 'planilla de este mes sigue', 'planillas de este mes siguen')} sin aprobar y no ${plural(d, 'suma', 'suman')} en estas cifras. Apruébela antes de presentar o irá en el mes siguiente.`,
  cuota_minima_sin_estimar: () =>
    'Faltan planillas de este mes por aprobar: no se estimó la cuota mínima del IGSS. Apruébelas, anule esta declaración y prepárela otra vez; si no, escriba la cifra del portal y su motivo al presentar.',
  declaracion_igss_pendiente: (d) =>
    `La declaración del IGSS de ${nombreDelMes(d)} sigue sin pagarse. El plazo legal vence el día 20.`,
  isr_retenido_pendiente: (d) =>
    `El ISR retenido de ${nombreDelMes(d)} sigue sin pagarse a la SAT. El plazo es de diez días hábiles del mes siguiente.`,
  isr_pagado_de_mas: (d) =>
    `Por ${nombreDelMes(d)} se pagó a la SAT más de lo que hoy aparece retenido: después de pagar se corrigió, anuló o aprobó algo. No anule este pago si el dinero ya salió del banco. Su contador decide si rectifica el mes y cómo se usa lo pagado de más.`,
  isr_pagado_de_menos: (d) =>
    `Por ${nombreDelMes(d)} se pagó a la SAT menos de lo que hoy aparece retenido. Falta pagar solo la diferencia, no el total otra vez. Avise a su contador para rectificar el mes.`,
};

/** Los avisos cuyo detalle ya es una frase completa del servidor. */
const CODIGOS_CON_FRASE = new Set([
  'isr_con_recibos_sin_pagar',
  'isr_pagado_en_otro_mes',
  'isr_pagado_antes_del_cierre',
  'isr_mes_sin_terminar',
  CODIGO_DE_ALCANCE_PARCIAL,
]);

/** El texto de un aviso; los de Bancos usan el de los pagos y un código desconocido muestra lo que mandó el servidor. */
export function textoDelAvisoDeDeclaracion(aviso: AvisoDeDeclaracion): string {
  if (CODIGOS_CON_FRASE.has(aviso.codigo)) return aviso.detalle;
  const texto = TEXTOS[aviso.codigo];
  return texto ? texto(aviso.detalle) : textoDelAvisoDePago(aviso);
}

/** Los textos de los avisos, sin repetir. */
export const textosDeAvisosDeDeclaracion = (avisos: readonly AvisoDeDeclaracion[]): string[] => [
  ...new Set(avisos.map(textoDelAvisoDeDeclaracion)),
];
