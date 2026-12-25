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
}

export const enDescansoCerrado = (): EdicionEnDescanso => ({ abierta: false, fecha: '', horas: '', personas: [] });

/** El concepto de sistema de este trabajo; sin él (o sin permiso de ver conceptos) no se ofrece anotarlo. */
export const conceptoEnDescanso = (conceptos: readonly Concepto[]): Concepto | null =>
  conceptos.find((c) => c.claveDeSistema === 'trabajo_en_descanso_o_asueto' && c.activo) ?? null;

export function problemasEnDescanso(
  { fecha, horas, personas }: EdicionEnDescanso,
  { desde, hasta }: { desde: string; hasta: string },
  hoy: string,
): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!fecha || fecha < desde || fecha > hasta) {
    problemas.fecha = `Elija un día del ${formatearFecha(desde)} al ${formatearFecha(hasta)}.`;
  } else if (fecha > hoy) {
    problemas.fecha = 'Ese día todavía no llega: se anota cuando ya se trabajó.';
  }
  if (cantidadEscrita(horas) === null || !cantidadEsValida(horas)) {
    problemas.horas = 'Escriba las horas trabajadas: mayor que cero, con hasta dos decimales.';
  }
  if (!personas.length) problemas.personas = 'Marque al menos una persona.';
  return problemas;
}

export const novedadEnDescanso = (
  { fecha, horas }: EdicionEnDescanso,
  { trabajadorId, conceptoId }: { trabajadorId: string; conceptoId: string },
): DatosDeNovedad => ({
  trabajadorId,
  fecha,
  clase: CLASE_EN_DESCANSO,
  conceptoId,
  cantidad: cantidadEscrita(horas),
});
