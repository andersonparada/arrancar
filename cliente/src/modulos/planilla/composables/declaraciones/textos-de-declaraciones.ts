import { textoDelAvisoDePago } from '../pagos/textos-de-pagos';
import type { AvisoDeDeclaracion, EstadoDeDeclaracion, EstadoDelPagoDeIsr } from '../../servicios/declaraciones.tipos';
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

const plural = (n: string, uno: string, varios: string): string => (n === '1' ? uno : varios);

/** Cómo se dice cada aviso; `detalle` es el mes o la cantidad que manda el servidor. */
const TEXTOS: Record<string, (detalle: string) => string> = {
  afiliacion_sin_numero: (d) =>
    `${d} ${plural(d, 'persona declarada no tiene', 'personas declaradas no tienen')} número de afiliación al IGSS. Anótelo en su ficha antes de presentar.`,
  planillas_sin_aprobar: (d) =>
    `${d} ${plural(d, 'planilla de este mes sigue', 'planillas de este mes siguen')} sin aprobar y no ${plural(d, 'suma', 'suman')} en estas cifras. Apruébela antes de presentar o irá en el mes siguiente.`,
  declaracion_igss_pendiente: (d) =>
    `La declaración del IGSS de ${nombreDelMes(d)} sigue sin pagarse. El plazo legal vence el día 20.`,
  isr_retenido_pendiente: (d) =>
    `El ISR retenido de ${nombreDelMes(d)} sigue sin pagarse a la SAT. El plazo es de diez días hábiles del mes siguiente.`,
  isr_retenido_con_diferencia: (d) =>
    `Lo pagado a la SAT por ${nombreDelMes(d)} ya no es lo retenido: se aprobó o anuló una planilla después de pagar. Anule el pago y pague el total vigente.`,
};

/** Los avisos cuyo detalle ya es una frase completa del servidor. */
const CODIGOS_CON_FRASE = new Set(['isr_con_recibos_sin_pagar', 'isr_pagado_antes_del_cierre']);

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
