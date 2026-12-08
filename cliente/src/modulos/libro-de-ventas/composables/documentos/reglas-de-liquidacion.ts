import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import type { ClaseDeLiquidacion } from '../../servicios/liquidaciones.tipos';
import { CLASES_DE_LIQUIDACION, REFLEJAR_ANULACION } from '../../textos-de-documentos';

/** Lo que entra de contado: al anular, el usuario decide si se devuelve o queda a favor del cliente. */
const CLASES_DE_CONTADO: readonly ClaseDeLiquidacion[] = [
  'contado_caja',
  'valores_por_depositar',
  'contado_banco',
  'tarjeta_por_liquidar',
];

/** Cómo se liquidó el documento y, si ya se anuló, la contrapartida de cada fila. */
export function detallesDeLiquidaciones(ficha: FichaDeDocumento): DetalleDeRegistro[] {
  return ficha.liquidaciones.map((fila) => {
    const nombre = CLASES_DE_LIQUIDACION[fila.clase];
    const etiqueta = fila.momento === 'anulacion' ? `${nombre} (al anular)` : nombre;
    const referencia = fila.referencia ? ` · ${fila.referencia}` : '';
    return { etiqueta, valor: `${formatearMonto(fila.monto)}${referencia}` };
  });
}

/** La anulación que la SAT hizo y la cartera aún no resuelve; no aparece si no hay nada pendiente. */
export function detallesDeAnulacionPendiente(ficha: FichaDeDocumento): DetalleDeRegistro[] {
  if (!ficha.anulacionPendienteEnDestinoEn) return [];
  const desde = formatearFecha(ficha.anulacionPendienteEnDestinoEn.slice(0, 10));
  return [{ etiqueta: REFLEJAR_ANULACION.pendiente, valor: `Desde el ${desde}`, largo: true }];
}

/** Anular pregunta qué hacer con el dinero solo si el documento se cobró de contado y no está anulado. */
export const recibioDeContado = (ficha: FichaDeDocumento): boolean =>
  ficha.estado === 'vigente' &&
  ficha.liquidaciones.some((fila) => fila.momento === 'registro' && CLASES_DE_CONTADO.includes(fila.clase));

/**
 * Se ofrece reflejar la anulación de la SAT cuando el documento vigente fue a un destino cuyo **módulo** está
 * desactivado (el servidor solo acepta ese caso); con el módulo activo y la cartera apagada toca la anulación normal.
 */
export const puedeReflejarAnulacion = (ficha: FichaDeDocumento, moduloActivo: (clave: string) => boolean): boolean =>
  ficha.estado === 'vigente' && ficha.destino !== null && !moduloActivo(ficha.destino);
