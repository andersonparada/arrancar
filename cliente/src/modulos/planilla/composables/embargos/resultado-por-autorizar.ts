import type { AvisoDePago } from '../../servicios/pagos.tipos';

/** El código con que el servidor dice que el cambio espera a otra persona. */
export const QUEDA_POR_AUTORIZAR = 'queda_por_autorizar';
/** El código con que dice que para terminar falta la resolución que lo ordena. */
export const RESOLUCION_REQUERIDA = 'resolucion_requerida';

export const RUTA_DE_LA_BANDEJA = '/planilla/autorizaciones-de-embargos';

export const ENLACE_A_LA_BANDEJA = { texto: 'Ver autorizaciones', ruta: RUTA_DE_LA_BANDEJA };

export const quedaPorAutorizar = (advertencias: readonly AvisoDePago[] | undefined): boolean =>
  advertencias?.some(({ codigo }) => codigo === QUEDA_POR_AUTORIZAR) ?? false;

const SOLICITADO: Record<'terminar' | 'anular', string> = {
  terminar: 'Quedó solicitado: el descuento sigue vigente y se sigue reteniendo hasta que otra persona lo autorice.',
  anular: 'Quedó solicitado: el descuento no se ha anulado. Sigue vigente hasta que otra persona lo autorice.',
};

/** Lo que se dice al cerrar: solo se da por hecho lo que de verdad se hizo. */
export const mensajeDelCierre = (
  accion: 'terminar' | 'anular',
  hecho: string,
  advertencias: readonly AvisoDePago[] | undefined,
): string => (quedaPorAutorizar(advertencias) ? SOLICITADO[accion] : hecho);

/** Al guardar: un alta se guarda aunque algo quede por confirmar; una corrección por autorizar todavía no rige. */
export function mensajeDelGuardado(esNuevo: boolean, advertencias: readonly AvisoDePago[] | undefined): string {
  if (esNuevo) return 'Descuento registrado.';
  return quedaPorAutorizar(advertencias) ? 'Enviado para que otra persona lo autorice.' : 'Descuento corregido.';
}
