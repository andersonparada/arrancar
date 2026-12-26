/** Lo que se muestra antes de autorizar una liberación, y qué liberaciones se pueden autorizar juntas. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Autorizacion, LoRevisado } from '../../servicios/embargos.tipos';
import { porQueNoLaResuelve } from './textos-de-autorizaciones';
import { NOMBRES_DE_ENTREGA } from './textos-del-oficio';

export function detallesDeLoRevisado(revisado: LoRevisado): DetalleDeRegistro[] {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, fijadoPorNombre } = revisado;
  return [
    { etiqueta: 'Se entrega', valor: entregaOrdenada ? NOMBRES_DE_ENTREGA[entregaOrdenada] : 'No lo dice' },
    { etiqueta: 'Quién recibe', valor: receptorOrdenado ?? 'El beneficiario', largo: true },
    ...(cuentaDeEntrega ? [{ etiqueta: 'Cuenta', valor: cuentaDeEntrega }] : []),
    { etiqueta: 'Lo anotó', valor: fijadoPorNombre ?? 'No consta' },
  ];
}

export const AVISO_TRAS_EL_CESE =
  'Se retuvo después de que la orden dejó de regir: confirme que la resolución habla de ese período.';

export function textosDeOtrasOrdenes({ otrasOrdenes }: LoRevisado): string[] {
  return otrasOrdenes.map(
    ({ registradaPorNombre }) =>
      `Otra orden de la persona, registrada por ${registradaPorNombre ?? 'quien no consta'}.`,
  );
}

export interface LoteDeLiberaciones {
  resolucionId: string;
  solicitudes: Autorizacion[];
}

/** Las liberaciones por autorizar de una misma resolución que quien mira puede resolver, de dos en adelante. */
export function lotesDeLiberaciones(solicitudes: readonly Autorizacion[]): LoteDeLiberaciones[] {
  const porResolucion = new Map<string, Autorizacion[]>();
  for (const solicitud of solicitudes) {
    const { tipo, estado, resolucionId } = solicitud;
    if (tipo !== 'liberar' || estado !== 'solicitada' || !resolucionId || porQueNoLaResuelve(solicitud)) continue;
    porResolucion.set(resolucionId, [...(porResolucion.get(resolucionId) ?? []), solicitud]);
  }
  return [...porResolucion]
    .filter(([, suyas]) => suyas.length > 1)
    .map(([resolucionId, suyas]) => ({ resolucionId, solicitudes: suyas }));
}
