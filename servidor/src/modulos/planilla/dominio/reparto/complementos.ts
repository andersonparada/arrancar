import type { LineaCalculada } from '../calculo/salida.js';
import { acumular, repartirPorPesos, totalDe } from './por-pesos.js';
import { DE_LA_PERSONA, type Bolsa } from './tipos.js';
import { porParte, type TrabajoOrdenado } from './trabajo-ordenado.js';

/** Lo que cada tarjeta deja de ganar para llegar a lo mismo por parte del día que las demás. */
function faltaDeCadaUna(partes: Bolsa, ganado: ReadonlyMap<string, number>, falta: number): Bolsa {
  const ganadas = new Map([...partes.keys()].map((clave) => [clave, ganado.get(clave) ?? 0]));
  const totalDePartes = totalDe(partes);
  if (totalDePartes === 0) return partes;
  const porDia = (totalDe(ganadas) + falta) / totalDePartes;
  const faltas = new Map(
    [...partes].map(([clave, parte]) => [clave, Math.max(0, porDia * parte - ganadas.get(clave)!)]),
  );
  return totalDe(faltas) > 0 ? faltas : partes;
}

/**
 * Un complemento de una fecha: lo que la empresa o la lluvia cortaron es tiempo perdido (de la persona); lo demás va a las
 * labores del día según lo que faltó en cada una.
 */
export function repartirComplemento(
  linea: LineaCalculada,
  trabajo: TrabajoOrdenado,
  ganado: ReadonlyMap<string, number>,
): Bolsa {
  const perdido = linea.tiempoPerdido ?? 0;
  const resto = linea.monto - perdido;
  const partes = porParte(trabajo.deLaFecha(linea.fecha!));
  const bolsa = repartirPorPesos(resto, faltaDeCadaUna(partes, ganado, resto));
  if (perdido > 0) acumular(bolsa, new Map([[DE_LA_PERSONA, perdido]]));
  return trabajo.ordenar(bolsa);
}
