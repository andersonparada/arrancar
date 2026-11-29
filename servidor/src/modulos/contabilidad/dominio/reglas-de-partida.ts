import {
  FechaAnteriorAlInicio,
  FechaFutura,
  PartidaInvalida,
  TipoNoPermitidoEnElPeriodo13,
} from './errores-de-partida.js';
import type { LineaDePartida } from './linea-de-partida.js';
import { periodoDeFecha } from './periodo.js';
import { LARGO_MAXIMO_DE_GLOSA, TIPOS_DEL_PERIODO_13, TIPOS_MANUALES, type TipoDePartida } from './tipos-de-partida.js';

/** Lo que una persona escribe de una partida manual. */
export interface DatosDePartida {
  tipo: TipoDePartida;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** Con fecha 31 de diciembre, la partida va al período 13 de cierre (solo ajuste, cierre y corrección). */
  periodo13: boolean;
  glosa: string;
  referenciaDeRespaldo: string | null;
  lineas: LineaDePartida[];
  /** Verdadero si alguna línea mueve una cuenta de control (con el permiso para hacerlo). */
  esConciliatoria: boolean;
}

/** Lo que las reglas necesitan saber de fuera: qué día es hoy y desde cuándo lleva contabilidad la empresa. */
export interface ContextoDePartida {
  hoy: string;
  inicio: string;
}

function textoDe(texto: string | null, campo: string, maximo: number): string | null {
  const limpio = texto?.trim();
  if (!limpio) return null;
  if (limpio.length > maximo) throw new PartidaInvalida(`"${campo}" admite hasta ${maximo} caracteres.`);
  return limpio;
}

/** La fecha no es futura ni anterior al inicio de la contabilidad, y la apertura cae justo en el inicio. */
function exigirFechaPermitida(datos: DatosDePartida, contexto: ContextoDePartida): void {
  if (datos.fecha > contexto.hoy) throw new FechaFutura();
  if (datos.fecha < contexto.inicio) throw new FechaAnteriorAlInicio(contexto.inicio);
  if (datos.tipo === 'apertura' && datos.fecha !== contexto.inicio) {
    throw new PartidaInvalida('La partida de apertura lleva la fecha de inicio de la contabilidad.');
  }
}

/** Revisa la glosa, el respaldo, el tipo, la fecha y el período de una partida manual y las devuelve limpias. */
export function datosDePartidaValidos(datos: DatosDePartida, contexto: ContextoDePartida): DatosDePartida {
  const glosa = textoDe(datos.glosa, 'Glosa', LARGO_MAXIMO_DE_GLOSA);
  if (!glosa) throw new PartidaInvalida('Escriba la glosa de la partida.');
  if (!(TIPOS_MANUALES as readonly TipoDePartida[]).includes(datos.tipo))
    throw new PartidaInvalida('El tipo de partida no es válido.');
  periodoDeFecha(datos.fecha, datos.periodo13);
  exigirFechaPermitida(datos, contexto);
  if (datos.periodo13 && !TIPOS_DEL_PERIODO_13.includes(datos.tipo)) throw new TipoNoPermitidoEnElPeriodo13();
  return { ...datos, glosa, referenciaDeRespaldo: textoDe(datos.referenciaDeRespaldo, 'Respaldo', 150) };
}
