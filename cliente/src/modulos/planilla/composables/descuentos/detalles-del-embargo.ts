import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { SolicitudPendiente } from '../../servicios/embargos.tipos';
import { TITULO_DE_CAMBIO_A_ALIMENTOS, TITULOS_DE_AUTORIZACION } from '../embargos/textos-de-autorizaciones';

/** A favor de quién se retiene y, en un embargo, el oficio y cuándo se recibió: se ve sin abrir nada. */
export function detallesDelTercero({ beneficiario, orden, fechaDeNotificacion }: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (beneficiario) detalles.push({ etiqueta: 'Beneficiario', valor: beneficiario.nombre, largo: true });
  if (!orden) return detalles;
  if (orden.porCompletar) detalles.push({ etiqueta: 'Datos del oficio', valor: 'Sin completar', largo: true });
  if (orden.oficioFecha) {
    const numero = orden.oficioNumero ?? 'sin número';
    detalles.push({ etiqueta: 'Oficio', valor: `${numero} del ${formatearFecha(orden.oficioFecha)}`, largo: true });
  }
  if (fechaDeNotificacion) detalles.push({ etiqueta: 'Recibida el', valor: formatearFecha(fechaDeNotificacion) });
  return detalles;
}

/** Lo que espera a otra persona, dicho por su nombre: «Terminar la orden». */
export const textoDeLoPendiente = (
  pendientes: readonly SolicitudPendiente[] | undefined,
  clase?: Descuento['clase'],
): string => (pendientes ?? []).map(({ tipo }) => tituloDeLoPendiente(tipo, clase)).join(', ');

/** La clase de la orden no cambia mientras se espera: una común que pide cambiarla es para volverla pensión. */
const tituloDeLoPendiente = (tipo: SolicitudPendiente['tipo'], clase?: Descuento['clase']): string =>
  tipo === 'corregir_clase' && clase === 'embargo_comun' ? TITULO_DE_CAMBIO_A_ALIMENTOS : TITULOS_DE_AUTORIZACION[tipo];

export const estaPendiente = (
  descuento: Pick<Descuento, 'solicitudesPendientes'>,
  ...tipos: SolicitudPendiente['tipo'][]
): boolean => (descuento.solicitudesPendientes ?? []).some(({ tipo }) => tipos.includes(tipo));

/** Un alta recibida antes que otra ya retiene: lo que espera es su fecha, no la orden. */
export function vigenciaDeLoPendiente(
  pendientes: readonly SolicitudPendiente[],
  /** Solo si la orden empieza después de hoy: todavía no retiene. */
  empiezaEl?: string,
): string {
  const altas = pendientes.filter(({ tipo }) => tipo === 'alta_anterior').length;
  if (altas === 0) return 'Todavía no rige.';
  const retiene = empiezaEl ? `La orden retendrá desde el ${formatearFecha(empiezaEl)}` : 'La orden ya retiene';
  return altas === pendientes.length
    ? `${retiene}; falta confirmar su fecha de recepción.`
    : `${retiene}; lo demás todavía no rige.`;
}
