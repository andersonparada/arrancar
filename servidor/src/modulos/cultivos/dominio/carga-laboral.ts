/**
 * Costo de los jornales y su carga laboral (`diseno-cultivos.md` §3.9 y §22.1), todo en enteros: los jornales en medios
 * jornales, el dinero en centavos y los porcentajes en centésimas de por ciento (`12.67 %` es `1267`).
 *
 * ```
 * base por jornal   = max(tarifa − bonificación, 0)
 * prestaciones      = jornales × base × factor de prestaciones               (todos)
 * cuotas patronales = jornales con IGSS × base × factor de cuotas patronales (solo afiliados)
 * ```
 */
export interface ParametrosDeJornal {
  tarifaCentavos: number;
  bonificacionCentavos: number;
  /** En centésimas de por ciento. */
  factorDePrestaciones: number;
  /** En centésimas de por ciento. */
  factorDeCuotasPatronales: number;
}

export interface CostoDeJornales {
  costoCentavos: number;
  prestacionesCentavos: number;
  cuotasPatronalesCentavos: number;
}

/** Los jornales de un trabajador del detalle y si cotiza al IGSS. */
export interface JornalesDeTrabajador {
  medios: number;
  afiliado: boolean;
}

/** `numerador / divisor` redondeado al entero más cercano (medios hacia arriba), sin pasar por punto flotante. */
function dividirRedondeando(numerador: bigint, divisor: bigint): number {
  return Number((2n * numerador + divisor) / (2n * divisor));
}

/** La base de las prestaciones y las cuotas: la tarifa sin la bonificación incentivo. */
export function baseDelJornal({ tarifaCentavos, bonificacionCentavos }: ParametrosDeJornal): number {
  return Math.max(tarifaCentavos - bonificacionCentavos, 0);
}

/** Lo que valen `medios` medios jornales a la tarifa, en centavos. */
export function costoDeMedios(medios: number, tarifaCentavos: number): number {
  return dividirRedondeando(BigInt(medios) * BigInt(tarifaCentavos), 2n);
}

/** El porcentaje de la base que corresponde a `medios` medios jornales, en centavos. */
export function cargaDeMedios(medios: number, { base, factor }: { base: number; factor: number }): number {
  return dividirRedondeando(BigInt(medios) * BigInt(base) * BigInt(factor), 20000n);
}

/** El costo y la carga de una labor entera: `mediosConIgss` de sus `medios` medios jornales son de afiliados. */
export function costoDeLabor(
  parametros: ParametrosDeJornal,
  jornales: { medios: number; mediosConIgss: number },
): CostoDeJornales {
  const base = baseDelJornal(parametros);
  return {
    costoCentavos: costoDeMedios(jornales.medios, parametros.tarifaCentavos),
    prestacionesCentavos: cargaDeMedios(jornales.medios, { base, factor: parametros.factorDePrestaciones }),
    cuotasPatronalesCentavos: cargaDeMedios(jornales.mediosConIgss, {
      base,
      factor: parametros.factorDeCuotasPatronales,
    }),
  };
}

/** El factor total que se aplicó a un trabajador: las prestaciones, y las cuotas solo si está afiliado. */
export function factorAplicado(parametros: ParametrosDeJornal, afiliado: boolean): number {
  return parametros.factorDePrestaciones + (afiliado ? parametros.factorDeCuotasPatronales : 0);
}

/** Quita `faltante` de los renglones de `indices` (de atrás hacia adelante) sin dejar ninguno por debajo de cero. */
function descontarDeLosPrevios(
  valores: number[],
  { indices, faltante }: { indices: number[]; faltante: number },
): void {
  let pendiente = faltante;
  for (const indice of [...indices].reverse()) {
    const quitar = Math.min(valores[indice] ?? 0, pendiente);
    valores[indice] = (valores[indice] ?? 0) - quitar;
    pendiente -= quitar;
  }
}

/**
 * Pone en la última posición de `indices` lo que falta para que la suma cuadre con el `total` de la labor. Si el
 * redondeo la dejara negativa, queda en cero y la diferencia se descuenta de los renglones anteriores.
 */
function absorberRedondeo(valores: number[], { indices, total }: { indices: number[]; total: number }): void {
  const ultimo = indices.at(-1);
  if (ultimo === undefined) return;
  const previos = indices.slice(0, -1);
  const otros = previos.reduce((suma, indice) => suma + (valores[indice] ?? 0), 0);
  valores[ultimo] = Math.max(0, total - otros);
  if (total < otros) descontarDeLosPrevios(valores, { indices: previos, faltante: otros - total });
}

/** El costo y la carga de la labor entera, a partir de lo que suman sus trabajadores. */
function totalDelDetalle(
  parametros: ParametrosDeJornal,
  trabajadores: readonly JornalesDeTrabajador[],
): CostoDeJornales {
  return costoDeLabor(parametros, {
    medios: trabajadores.reduce((suma, t) => suma + t.medios, 0),
    mediosConIgss: trabajadores.filter((t) => t.afiliado).reduce((suma, t) => suma + t.medios, 0),
  });
}

/**
 * Reparte el costo y la carga de la labor entre los trabajadores del detalle. Cada uno se redondea por su cuenta y el
 * último renglón (el último afiliado en las cuotas) absorbe la diferencia, así el detalle suma exactamente lo de la labor.
 */
export function repartirEntreTrabajadores(
  parametros: ParametrosDeJornal,
  trabajadores: readonly JornalesDeTrabajador[],
): CostoDeJornales[] {
  const base = baseDelJornal(parametros);
  const total = totalDelDetalle(parametros, trabajadores);
  const costos = trabajadores.map((t) => costoDeMedios(t.medios, parametros.tarifaCentavos));
  const prestaciones = trabajadores.map((t) =>
    cargaDeMedios(t.medios, { base, factor: parametros.factorDePrestaciones }),
  );
  const cuotas = trabajadores.map((t) =>
    t.afiliado ? cargaDeMedios(t.medios, { base, factor: parametros.factorDeCuotasPatronales }) : 0,
  );
  const todos = trabajadores.map((_, indice) => indice);
  const afiliados = todos.filter((indice) => trabajadores[indice]?.afiliado);
  absorberRedondeo(costos, { indices: todos, total: total.costoCentavos });
  absorberRedondeo(prestaciones, { indices: todos, total: total.prestacionesCentavos });
  absorberRedondeo(cuotas, { indices: afiliados, total: total.cuotasPatronalesCentavos });
  return todos.map((i) => ({
    costoCentavos: costos[i] ?? 0,
    prestacionesCentavos: prestaciones[i] ?? 0,
    cuotasPatronalesCentavos: cuotas[i] ?? 0,
  }));
}
