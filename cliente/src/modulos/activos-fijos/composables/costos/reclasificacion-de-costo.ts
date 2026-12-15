import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Activo } from '../../servicios/activos.api';
import type { Costo } from '../../servicios/costos.api';
import { nombreDeClaseDeCosto } from './edicion-de-costo';

const ORIGENES_QUE_NO_SE_PASAN: ReadonlySet<Costo['origen']> = new Set(['inventario', 'saldo_inicial', 'division']);

/**
 * ¿Se puede pasar este costo a otro activo en construcción (U-7)? No el anulado, el de una salida de Inventarios (allá
 * se devuelve la mercadería), el saldo inicial, el de una división ni el agrupado en una mejora. El servidor valida igual.
 */
export const sePuedeReclasificar = (costo: Costo): boolean =>
  costo.estado === 'vigente' && !ORIGENES_QUE_NO_SE_PASAN.has(costo.origen) && !costo.mejoraId;

/** Los activos que reciben el costo: en construcción y distintos del que lo tiene. */
export const destinosDeReclasificacion = (activos: Activo[], activoId: string): Activo[] =>
  activos.filter((activo) => activo.estado === 'en_construccion' && activo.id !== activoId);

/** Lo que dice la ventana antes de confirmar. */
export const mensajeDeReclasificacion = (costo: Costo): string =>
  `Se pasa el costo de ${formatearMonto(costo.monto)} (${nombreDeClaseDeCosto(costo.claseDeCosto)}) a otro activo ` +
  'en construcción. En este activo queda anulado, con su motivo; en el otro se registra igual, con la misma fecha y clase.';

/** Lo que falta para pasar el costo: el activo de destino y el motivo. */
export function erroresDeReclasificacion(datos: { activoDestinoId: string; motivo: string }): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!datos.activoDestinoId) errores.activoDestinoId = 'Elija el activo al que pasa el costo.';
  if (!datos.motivo) errores.motivo = 'Escriba el motivo: queda en la auditoría.';
  return errores;
}
