import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Concepto } from '../../servicios/conceptos.api';
import { CLASE_EN_DESCANSO, type DatosDeNovedad } from '../../servicios/novedades.api';
import { cantidadEsValida, cantidadEscrita } from './novedades-de-captura';

/** Las horas trabajadas en descanso o asueto que se escriben a mano, a una o varias personas el mismo día. */
export interface EdicionEnDescanso {
  abierta: boolean;
  fecha: string;
  horas: string;
  personas: string[];
  /** Con qué concepto se anota lo producido y cuánto hizo cada quien que va a destajo. */
  conceptoId: string;
  producido: Record<string, string>;
}

export const enDescansoCerrado = (): EdicionEnDescanso => ({
  abierta: false,
  fecha: '',
  horas: '',
  personas: [],
  conceptoId: '',
  producido: {},
});

/** El concepto de sistema de este trabajo; sin él (o sin permiso de ver conceptos) no se ofrece anotarlo. */
export const conceptoEnDescanso = (conceptos: readonly Concepto[]): Concepto | null =>
  conceptos.find((c) => c.claveDeSistema === 'trabajo_en_descanso_o_asueto' && c.activo) ?? null;

/** Lo producido que se escribió de las personas marcadas. */
const producidoDe = ({ personas, producido }: EdicionEnDescanso): string[] =>
  personas.map((id) => producido[id]?.trim() ?? '').filter((texto) => texto !== '');

function problemaDeLoProducido(edicion: EdicionEnDescanso): string | null {
  const escrito = producidoDe(edicion);
  if (escrito.length === 0) return null;
  if (!escrito.every((texto) => cantidadEsValida(texto) && cantidadEscrita(texto) !== null)) {
    return 'Escriba lo producido: mayor que cero, con hasta dos decimales.';
  }
  return edicion.conceptoId ? null : 'Elija qué produjeron.';
}

function problemaDeLaFecha(fecha: string, { desde, hasta }: { desde: string; hasta: string }, hoy: string) {
  if (!fecha || fecha < desde || fecha > hasta) {
    return `Elija un día del ${formatearFecha(desde)} al ${formatearFecha(hasta)}.`;
  }
  return fecha > hoy ? 'Ese día todavía no llega: se anota cuando ya se trabajó.' : null;
}

export function problemasEnDescanso(
  edicion: EdicionEnDescanso,
  periodo: { desde: string; hasta: string },
  hoy: string,
): Record<string, string> {
  const { fecha, horas, personas } = edicion;
  const problemas: Record<string, string> = {};
  const deLaFecha = problemaDeLaFecha(fecha, periodo, hoy);
  if (deLaFecha) problemas.fecha = deLaFecha;
  const deLoProducido = problemaDeLoProducido(edicion);
  if (deLoProducido) problemas.producido = deLoProducido;
  if (cantidadEscrita(horas) === null || !cantidadEsValida(horas)) {
    problemas.horas = 'Escriba las horas trabajadas: mayor que cero, con hasta dos decimales.';
  }
  if (!personas.length) problemas.personas = 'Marque al menos una persona.';
  return problemas;
}

export function novedadEnDescanso(
  edicion: EdicionEnDescanso,
  { trabajadorId, conceptoId }: { trabajadorId: string; conceptoId: string },
): DatosDeNovedad {
  const { fecha, horas } = edicion;
  const cantidad = cantidadEscrita(edicion.producido[trabajadorId]?.trim() ?? '');
  const producido = cantidad === null ? null : { conceptoId: edicion.conceptoId, cantidad };
  const base: DatosDeNovedad = {
    trabajadorId,
    fecha,
    clase: CLASE_EN_DESCANSO,
    conceptoId,
    cantidad: cantidadEscrita(horas),
  };
  return producido ? { ...base, producido } : base;
}
