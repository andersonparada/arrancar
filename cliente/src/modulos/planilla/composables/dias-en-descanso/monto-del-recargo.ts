import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  ArregloDeDiasEnDescanso,
  FechaConUnidadesSinSeparar,
  PersonaConUnidades,
} from '../../servicios/revision.api';

/**
 * El monto de salario extraordinario anotado en la fecha de un medio asueto a destajo: hasta que se diga si es el recargo de
 * la tarde no se sabe qué falta pagar, y no se adivina.
 */
export const MOTIVO_DEL_MONTO = 'Se dijo si el monto es el recargo de la tarde.';

const CANTIDAD = /^\d{1,8}(\.\d{1,2})?$/;

export interface RespuestaEscrita {
  esElRecargo: 'si' | 'no' | '';
  cantidad: string;
  horas: string;
}

/** Las fechas partidas entre quienes tienen un monto por responder y quienes ya pueden repartir. */
export function separarPorMonto(fechas: readonly FechaConUnidadesSinSeparar[]) {
  const soloDe = (conMonto: boolean) =>
    fechas.flatMap(({ fecha, personas }) => {
      const suyas = personas.filter(({ montoPorResponder }) => Boolean(montoPorResponder) === conMonto);
      return suyas.length > 0 ? [{ fecha, personas: suyas }] : [];
    });
  return { porResponder: soloDe(true), porRepartir: soloDe(false) };
}

export function preguntaDelMonto({ montoPorResponder }: PersonaConUnidades): string {
  const monto = montoPorResponder?.monto;
  return `¿Este monto ${monto ? `de ${formatearMonto(monto)} ` : ''}es el recargo de la tarde?`;
}

export const respuestasVacias = ({ personas }: FechaConUnidadesSinSeparar): Record<string, RespuestaEscrita> =>
  Object.fromEntries(
    personas.map(({ trabajadorId, jornada }) => [
      trabajadorId,
      { esElRecargo: '', cantidad: '', horas: String(Number(jornada) / 2) },
    ]),
  );

/** Qué falta en una respuesta empezada; nulo si está completa o ni se ha empezado. */
export function problemaDeLaRespuesta(persona: PersonaConUnidades, respuesta: RespuestaEscrita): string | null {
  if (respuesta.esElRecargo !== 'si') return null;
  const cantidad = respuesta.cantidad.trim();
  if (!CANTIDAD.test(cantidad) || !(Number(cantidad) > 0)) return 'Escriba cuántas unidades fueron de la tarde.';
  if (Number(cantidad) > Number(persona.unidades ?? '0')) return `No pueden pasar de ${persona.unidades}.`;
  return Number(respuesta.horas) > 0 ? null : 'Escriba las horas trabajadas en la tarde.';
}

const contestadas = ({ personas }: FechaConUnidadesSinSeparar, respuestas: Record<string, RespuestaEscrita>) =>
  personas.filter(({ trabajadorId }) => respuestas[trabajadorId]?.esElRecargo);

/** Se responde por las personas contestadas, si ninguna quedó a medias. */
export const sePuedeResponder = (
  fecha: FechaConUnidadesSinSeparar,
  respuestas: Record<string, RespuestaEscrita>,
): boolean => {
  const lista = contestadas(fecha, respuestas);
  return lista.length > 0 && lista.every((p) => !problemaDeLaRespuesta(p, respuestas[p.trabajadorId]!));
};

export function arregloDelMonto(
  fecha: FechaConUnidadesSinSeparar,
  respuestas: Record<string, RespuestaEscrita>,
): ArregloDeDiasEnDescanso {
  return {
    accion: 'responder_el_monto',
    fecha: fecha.fecha,
    motivo: MOTIVO_DEL_MONTO,
    personas: contestadas(fecha, respuestas).map(({ trabajadorId }) => {
      const { esElRecargo, cantidad, horas } = respuestas[trabajadorId]!;
      const si = esElRecargo === 'si';
      return {
        trabajadorId,
        horas: si ? horas.trim() : null,
        esElRecargo: si,
        ...(si && { cantidad: cantidad.trim() }),
      };
    }),
  };
}
