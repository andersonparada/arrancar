import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { TopeDelCobroDirecto } from '../../servicios/tipos-de-reportes-de-ventas';

type Cambio = NonNullable<TopeDelCobroDirecto['ultimoCambio']>;

function autorizacionDe({ autoaprobado, autorizadoPor }: Cambio): string {
  if (autoaprobado) return 'autoaprobado (nadie más tenía el permiso)';
  return autorizadoPor ? `autorizó ${autorizadoPor}` : 'sin segunda persona';
}

/** El tope vigente del cobro sin caja ni banco y quién lo cambió por última vez, en palabras. */
export function lineasDelTope({ monto, ultimoCambio }: TopeDelCobroDirecto): string[] {
  const vigente = `Tope para cobrar sin otra persona: ${formatearMonto(monto)}`;
  if (!ultimoCambio) return [`${vigente} (nunca se ha cambiado).`];
  const { fecha, cambiadoPor, de, a, motivo } = ultimoCambio;
  return [
    vigente,
    `Último cambio: ${formatearFechaHora(fecha)}, ${cambiadoPor ?? 'sin nombre'}, de ${formatearMonto(de)} a ${formatearMonto(a)}; motivo: ${motivo ?? 'sin motivo'}; ${autorizacionDe(ultimoCambio)}.`,
  ];
}
