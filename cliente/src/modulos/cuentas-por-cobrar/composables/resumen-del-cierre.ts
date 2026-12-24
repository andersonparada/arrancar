import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Arqueo, MedioDePago, Turno } from '../servicios/tipos-de-caja';
import { tituloDeTurno } from './turnos/detalles-de-turno';

/** Lo que la pantalla sigue mostrando de un turno recién cerrado. */
export interface ResumenDeCierre {
  cajaId: string;
  detalles: { etiqueta: string; valor: string }[];
  /** Nulo: quien cerró no puede ver el resultado (arqueo ciego). */
  diferencia: string | null;
}

/** La diferencia de un conteo dicha en palabras; sin permiso para verla solo se dice quién la revisa. */
export function textoDeLaDiferencia(diferencia: string | null): string {
  if (diferencia === null) return 'La revisa el encargado';
  const monto = Number(diferencia);
  if (monto === 0) return 'Cuadra';
  return `${monto < 0 ? 'Faltante' : 'Sobrante'} de ${formatearMonto(Math.abs(monto))}`;
}

/**
 * Lo declarado por otros medios. Los que quedaron en cero no se listan: el servidor los incluye cuando se esperaba algo,
 * y nombrarlos le diría a quien contó a ciegas que no cuadró.
 */
function otrosMediosContados({ otrosMedios }: Arqueo, medios: readonly MedioDePago[]) {
  return otrosMedios
    .filter(({ declarado }) => Number(declarado) !== 0)
    .map(({ medioId, declarado }) => ({
      etiqueta: medios.find((medio) => medio.id === medioId)?.nombre ?? 'Otro medio',
      valor: formatearMonto(declarado),
    }));
}

/** El turno, la caja, la hora de cierre, lo contado y quién contó: nunca insinúa si cuadró a quien no puede verlo. */
export function resumenDeCierre(turno: Turno, arqueo: Arqueo, medios: readonly MedioDePago[]): ResumenDeCierre {
  const cheques = Number(arqueo.chequesContados)
    ? [{ etiqueta: 'Cheques contados', valor: formatearMonto(arqueo.chequesContados) }]
    : [];
  return {
    cajaId: turno.cajaId,
    diferencia: arqueo.diferencia,
    detalles: [
      { etiqueta: 'Turno', valor: tituloDeTurno(turno) },
      { etiqueta: 'Caja', valor: turno.cajaNombre },
      { etiqueta: 'Cerrado', valor: formatearFechaHora(turno.cerradoEn) },
      { etiqueta: 'Efectivo contado', valor: formatearMonto(arqueo.efectivoContado) },
      ...cheques,
      ...otrosMediosContados(arqueo, medios),
      { etiqueta: 'Contó', valor: arqueo.arqueadoPorNombre },
    ],
  };
}
