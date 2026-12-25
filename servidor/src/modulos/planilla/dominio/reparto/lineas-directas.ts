import type { LineaCalculada } from '../calculo/salida.js';
import { CLASE_EN_DESCANSO } from '../datos-de-novedad.js';
import { acumular, totalDe } from './por-pesos.js';
import { DE_LA_PERSONA, type Bolsa, type NovedadParaRepartir, type RenglonParaRepartir } from './tipos.js';
import { porParte, type TrabajoOrdenado } from './trabajo-ordenado.js';

const DIEZMILESIMAS = 10_000;

/**
 * Los renglones que paga una novedad: por día, según las partes (lo pagado de más es tiempo perdido); por hora o destajo,
 * su único renglón.
 */
function pesosDeLosRenglones(linea: LineaCalculada, renglones: readonly RenglonParaRepartir[]): Bolsa {
  if (renglones[0]!.forma !== 'dia') return new Map(renglones.map(({ tarjeta }) => [tarjeta.tarjetaId, 1]));
  const pesos = porParte(renglones);
  const perdido = Math.round(Number(linea.cantidad ?? 0) * DIEZMILESIMAS) - totalDe(pesos);
  if (perdido > 0) acumular(pesos, new Map([[DE_LA_PERSONA, perdido]]));
  return pesos;
}

/**
 * La novedad que nace de la asistencia y no de un renglón: las horas extra van a la tarjeta de mayor parte (si empatan,
 * a la primera); lo pagado aparte o con recargo, según las partes; el día sin labor, a la persona.
 */
function pesosDeLaAsistencia(novedad: NovedadParaRepartir, trabajo: TrabajoOrdenado): Bolsa {
  const renglones = trabajo.deLaAsistencia(novedad.asistenciaId!);
  if (novedad.clase === 'monto' || novedad.clase === CLASE_EN_DESCANSO) return porParte(renglones);
  if (novedad.clase !== 'horas' || renglones.length === 0) return new Map();
  const mayor = renglones.reduce((elegido, otro) => (otro.parte > elegido.parte ? otro : elegido));
  return new Map([[mayor.tarjeta.tarjetaId, 1]]);
}

/**
 * Cómo se reparte la línea de una novedad; sin tarjetas, todo es de la persona. La extra de una labor por hora no la tiene
 * apuntada su renglón (apunta a las ordinarias): va a la tarjeta del renglón del que nació.
 */
export function pesosDeLaNovedad(linea: LineaCalculada, trabajo: TrabajoOrdenado): Bolsa {
  const renglones = trabajo.deLaNovedad(linea.novedadId!);
  if (renglones.length > 0) return pesosDeLosRenglones(linea, renglones);
  const novedad = trabajo.novedad(linea.novedadId!);
  const origen = trabajo.renglon(novedad?.documentoDeOrigenId ?? null);
  if (origen) return new Map([[origen.tarjeta.tarjetaId, 1]]);
  return novedad?.asistenciaId ? pesosDeLaAsistencia(novedad, trabajo) : new Map();
}
