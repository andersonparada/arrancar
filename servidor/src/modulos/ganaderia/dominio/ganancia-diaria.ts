/** Un peso (de un animal o el promedio de un lote) en una fecha `AAAA-MM-DD`. */
export interface PuntoDePeso {
  fecha: string;
  pesoKg: number;
}

/** Con menos días entre dos pesajes la ganancia no se informa: es ruido de la báscula (`diseno-ganaderia.md` §7). */
export const DIAS_MINIMOS_PARA_GANANCIA = 7;

const MILISEGUNDOS_POR_DIA = 86400000;

const aTresDecimales = (valor: number): number => Math.round(valor * 1000) / 1000;

const aDosDecimales = (valor: number): number => Math.round(valor * 100) / 100;

const instante = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`);

/** Los días que pasan de `desde` a `hasta` (negativos si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((instante(hasta) - instante(desde)) / MILISEGUNDOS_POR_DIA);
}

/** La fecha que cae `dias` días después de `fecha`. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(instante(fecha) + dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);
}

/** El peso promedio de las cabezas pesadas, con dos decimales. */
export function pesoPromedio(pesoTotalKg: number, cabezasPesadas: number): number {
  return aDosDecimales(pesoTotalKg / cabezasPesadas);
}

/**
 * Ganancia diaria de peso entre dos pesajes: `(p2 − p1) / días`, en kg por día con tres decimales. Es nula si entre
 * ellos pasaron menos de 7 días. Puede ser negativa (el animal perdió peso).
 */
export function gananciaDiaria(anterior: PuntoDePeso, posterior: PuntoDePeso): number | null {
  const dias = diasEntre(anterior.fecha, posterior.fecha);
  if (dias < DIAS_MINIMOS_PARA_GANANCIA) return null;
  return aTresDecimales((posterior.pesoKg - anterior.pesoKg) / dias);
}

/** Cada punto con su ganancia respecto del punto anterior de la serie (nula en el primero o si hay poca distancia). */
export function gananciasDeLaSerie(puntos: readonly PuntoDePeso[]): (number | null)[] {
  return puntos.map((punto, i) => (i === 0 ? null : gananciaDiaria(puntos[i - 1]!, punto)));
}

/**
 * La ganancia más reciente que se puede informar: entre el último punto y el más cercano anterior a él que esté a 7
 * días o más. Así dos pesajes seguidos (de la misma semana) no la dejan en blanco. Los puntos van ordenados por fecha.
 */
export function gananciaReciente(puntos: readonly PuntoDePeso[]): number | null {
  const ultimo = puntos.at(-1);
  if (!ultimo) return null;
  const base = puntos
    .slice(0, -1)
    .reverse()
    .find((punto) => diasEntre(punto.fecha, ultimo.fecha) >= DIAS_MINIMOS_PARA_GANANCIA);
  return base ? gananciaDiaria(base, ultimo) : null;
}

/** Cuándo llegaría a la meta si sigue al ritmo de la ganancia. */
export interface ProyeccionALaMeta {
  dias: number;
  fecha: string;
}

export interface EntradaDeProyeccion {
  actual: PuntoDePeso;
  gananciaKgPorDia: number | null;
  pesoMetaKg: number | null;
}

/**
 * «A este ritmo llega a 450 kg el 14-mar». Es nula sin meta, sin ganancia o si la ganancia no es positiva; si ya
 * alcanzó la meta, los días son cero y la fecha es la del peso.
 */
export function proyeccionALaMeta({
  actual,
  gananciaKgPorDia,
  pesoMetaKg,
}: EntradaDeProyeccion): ProyeccionALaMeta | null {
  if (pesoMetaKg === null) return null;
  if (actual.pesoKg >= pesoMetaKg) return { dias: 0, fecha: actual.fecha };
  if (gananciaKgPorDia === null || gananciaKgPorDia <= 0) return null;
  const dias = Math.ceil((pesoMetaKg - actual.pesoKg) / gananciaKgPorDia);
  return { dias, fecha: sumarDias(actual.fecha, dias) };
}
