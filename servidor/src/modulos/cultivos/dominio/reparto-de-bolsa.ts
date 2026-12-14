export type BaseDeReparto = 'superficie_util_por_dias' | 'solo_sembrado' | 'manual';

/** Una parcela de un ciclo con lo que cuenta para el reparto: área en centésimas de m² y factor en centésimas (0 a 100). */
export interface ParcelaParaReparto {
  parcelaId: string;
  areaCentesimas: number;
  factorCentesimas: number;
}

/** Un ciclo abierto en el mes con los días que estuvo vivo en él. */
export interface CicloParaReparto {
  cicloId: string;
  /** El ciclo principal al que está asociado (intercalado); nulo si es principal. */
  asociadoACicloId: string | null;
  dias: number;
  parcelas: ParcelaParaReparto[];
}

export interface EntradaDeReparto {
  montoCentavos: number;
  /** Con `solo_sembrado` el denominador es lo sembrado; con la otra, la superficie útil por los días del mes. */
  base: Exclude<BaseDeReparto, 'manual'>;
  superficieUtilCentesimas: number;
  diasDelMes: number;
  ciclos: CicloParaReparto[];
}

export interface LineaCalculada {
  cicloId: string;
  /** m² × factor × días, con cuatro decimales. */
  baseCalculada: string;
  montoCentavos: number;
}

export interface RepartoCalculado {
  lineas: LineaCalculada[];
  montoNoAbsorbidoCentavos: number;
}

/** Lo que ocupa un asociado en una parcela de su principal: su área por su factor, que el principal deja de contar. */
function descuentoDelAsociado(parcela: ParcelaParaReparto): bigint {
  return (BigInt(parcela.areaCentesimas) * BigInt(parcela.factorCentesimas)) / 100n;
}

/** Cuánto descuentan los asociados de cada principal en cada parcela: `principal|parcela` → centésimas de m². */
function descuentosDeAsociados(ciclos: CicloParaReparto[]): Map<string, bigint> {
  const descuentos = new Map<string, bigint>();
  for (const ciclo of ciclos.filter((c) => c.asociadoACicloId !== null)) {
    for (const parcela of ciclo.parcelas) {
      const llave = `${ciclo.asociadoACicloId}|${parcela.parcelaId}`;
      descuentos.set(llave, (descuentos.get(llave) ?? 0n) + descuentoDelAsociado(parcela));
    }
  }
  return descuentos;
}

/**
 * La base de un ciclo: Σ (área × factor) × días. Un principal deja fuera lo que ocupan sus asociados, para no repartir
 * dos veces el mismo m² (§3.3). En unidades de 0.0001 (centésimas de m² por centésimas de factor).
 */
function baseDeCiclo(ciclo: CicloParaReparto, descuentos: Map<string, bigint>): bigint {
  let suma = 0n;
  for (const parcela of ciclo.parcelas) {
    const llave = `${ciclo.cicloId}|${parcela.parcelaId}`;
    const area = BigInt(parcela.areaCentesimas) - (descuentos.get(llave) ?? 0n);
    suma += (area > 0n ? area : 0n) * BigInt(parcela.factorCentesimas);
  }
  return suma * BigInt(ciclo.dias);
}

/** Unidades de base como texto con cuatro decimales. */
function textoDeBase(unidades: bigint): string {
  const texto = unidades.toString().padStart(5, '0');
  return `${texto.slice(0, -4)}.${texto.slice(-4)}`;
}

/** `monto × parte ÷ total`, redondeado hacia abajo. */
function proporcion(monto: bigint, parte: bigint, total: bigint): bigint {
  return total === 0n ? 0n : (monto * parte) / total;
}

/** Lo que va a gasto por la parte de la superficie útil que nadie sembró; con `solo_sembrado`, nada. */
function noAbsorbidoDe(entrada: EntradaDeReparto, sumaDeBases: bigint): bigint {
  if (entrada.base === 'solo_sembrado') return 0n;
  const util = BigInt(entrada.superficieUtilCentesimas) * 100n * BigInt(entrada.diasDelMes);
  const denominador = util > sumaDeBases ? util : sumaDeBases;
  return proporcion(BigInt(entrada.montoCentavos), denominador - sumaDeBases, denominador);
}

/**
 * Reparte la bolsa de un mes entre los ciclos abiertos (`diseno-cultivos.md` §5.12). Con la superficie útil por días
 * (NIIF para las Pymes 13.9), cada ciclo recibe `monto × base ÷ (superficie útil × días del mes)` y lo no sembrado va
 * a gasto como no absorbido; con `solo_sembrado` se reparte todo entre lo sembrado. El último renglón absorbe el
 * redondeo, así que Σ renglones + no absorbido = monto, siempre.
 */
export function repartirBolsa(entrada: EntradaDeReparto): RepartoCalculado {
  const descuentos = descuentosDeAsociados(entrada.ciclos);
  const bases = entrada.ciclos
    .map((ciclo) => ({ cicloId: ciclo.cicloId, base: baseDeCiclo(ciclo, descuentos) }))
    .filter((ciclo) => ciclo.base > 0n);
  const suma = bases.reduce((total, ciclo) => total + ciclo.base, 0n);
  if (suma === 0n) return { lineas: [], montoNoAbsorbidoCentavos: entrada.montoCentavos };
  const noAbsorbido = noAbsorbidoDe(entrada, suma);
  const absorbido = BigInt(entrada.montoCentavos) - noAbsorbido;
  let restante = absorbido;
  const lineas = bases.map(({ cicloId, base }, posicion) => {
    const monto = posicion === bases.length - 1 ? restante : proporcion(absorbido, base, suma);
    restante -= monto;
    return { cicloId, baseCalculada: textoDeBase(base), montoCentavos: Number(monto) };
  });
  return { lineas: lineas.filter((linea) => linea.montoCentavos > 0), montoNoAbsorbidoCentavos: Number(noAbsorbido) };
}
