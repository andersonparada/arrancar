/** Lo que se muestra antes de autorizar una liberación, y qué liberaciones se pueden autorizar juntas. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Autorizacion, DetalleDeAutorizacion, LoRevisado } from '../../servicios/embargos.tipos';
import type { ClaseRevisada } from '../../servicios/embargos-de-clase.tipos';
import type { DevolucionRevisada } from '../../servicios/embargos-de-mas.tipos';
import { detallesDeLaResolucion } from './detalles-de-autorizacion';
import { porQueNoLaResuelve } from './textos-de-autorizaciones';
import { NOMBRES_DE_ENTREGA } from './textos-del-oficio';

/** Lo revisado de una devolución de más trae líneas; lo de una liberación o un traslado, a quién se entrega. */
export const esDevolucionRevisada = (
  revisado: NonNullable<DetalleDeAutorizacion['loRevisado']>,
): revisado is DevolucionRevisada => 'lineas' in revisado;

export const esClaseRevisada = (
  revisado: NonNullable<DetalleDeAutorizacion['loRevisado']>,
): revisado is ClaseRevisada => 'aClase' in revisado;

/** Lo retenido por la orden y a dónde fue, y a quién se le entrega hoy. */
export function detallesDeLaClaseRevisada(revisado: ClaseRevisada): DetalleDeRegistro[] {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, beneficiarioNombre } = revisado;
  return [
    { etiqueta: 'Expediente', valor: revisado.expediente ?? '—' },
    { etiqueta: 'Oficio', valor: revisado.oficioNumero ?? 'sin número' },
    { etiqueta: 'Beneficiario', valor: beneficiarioNombre ?? 'No consta', largo: true },
    { etiqueta: 'Se entrega', valor: entregaOrdenada ? NOMBRES_DE_ENTREGA[entregaOrdenada] : 'No lo dice' },
    { etiqueta: 'Quién recibe', valor: receptorOrdenado ?? 'El beneficiario', largo: true },
    ...(cuentaDeEntrega ? [{ etiqueta: 'Cuenta', valor: cuentaDeEntrega }] : []),
    { etiqueta: 'Retenido', valor: formatearMonto(revisado.retenido) },
    { etiqueta: 'Entregado', valor: formatearMonto(revisado.entregado) },
    { etiqueta: 'Sin entregar', valor: formatearMonto(revisado.sinEntregar) },
    { etiqueta: 'Devuelto al trabajador', valor: formatearMonto(revisado.devuelto) },
  ];
}

export function detallesDeLoRevisado(revisado: LoRevisado): DetalleDeRegistro[] {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, fijadoPorNombre, periodoDesde, periodoHasta } = revisado;
  const { beneficiarioNombre } = revisado;
  return [
    ...(beneficiarioNombre ? [{ etiqueta: 'Beneficiario', valor: beneficiarioNombre, largo: true }] : []),
    { etiqueta: 'Período', valor: `del ${formatearFecha(periodoDesde)} al ${formatearFecha(periodoHasta)}` },
    { etiqueta: 'Se entrega', valor: entregaOrdenada ? NOMBRES_DE_ENTREGA[entregaOrdenada] : 'No lo dice' },
    { etiqueta: 'Quién recibe', valor: receptorOrdenado ?? 'El beneficiario', largo: true },
    ...(cuentaDeEntrega ? [{ etiqueta: 'Cuenta', valor: cuentaDeEntrega }] : []),
    { etiqueta: 'Lo anotó', valor: fijadoPorNombre ?? 'No consta' },
  ];
}

/** En un traslado, quién recibe y quién pierde el dinero tienen que distinguirse a simple vista. */
export function rotulosDeLaDecision(tipo: Autorizacion['tipo']): { entrega: string; orden: string } {
  return tipo === 'reasignar'
    ? { entrega: 'Se entregará a', orden: 'La orden que pierde el dinero' }
    : { entrega: 'A quién iría el dinero', orden: 'La orden' };
}

export const AVISO_TRAS_EL_CESE =
  'Este dinero es de un período posterior al cese de la orden. Autorice solo si la resolución alcanza también ese ' +
  'período.';

export function textosDeOtrasOrdenes({ otrasOrdenes }: LoRevisado): string[] {
  return otrasOrdenes.map(
    ({ registradaPorNombre }) =>
      `Otra orden de la persona, registrada por ${registradaPorNombre ?? 'quien no consta'}.`,
  );
}

/** La resolución de un lote, una sola vez: es la misma para todas sus solicitudes. */
export function detallesDeLaResolucionDelLote(detalles: readonly DetalleDeAutorizacion[]): DetalleDeRegistro[] {
  const resolucion = detalles[0]?.resolucion;
  if (!resolucion) return [];
  const ordenes = detalles.flatMap(({ orden, otrasOrdenes }) => [orden, ...otrasOrdenes]);
  return detallesDeLaResolucion(resolucion, { orden: null, otrasOrdenes: ordenes });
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
