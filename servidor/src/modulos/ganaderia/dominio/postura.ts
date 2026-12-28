import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { esEntrada, type PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { CATEGORIAS_PONEDORAS } from './ponedoras.js';
import { saldoAl } from './saldo-diario.js';

/** Con más días seguidos que estos sin anotar, la postura sale «incompleta» y no se compara. */
const MAXIMO_DE_DIAS_SEGUIDOS_SIN_ANOTAR = 3;

export interface HuevosDelDia {
  fecha: string;
  buenos: number;
  sucios: number;
  rotos: number;
}

export interface AlimentoDelDia {
  fecha: string;
  /** Kilos en centésimas, para sumar sin decimales. */
  centikilos: number;
}

export interface DatosDePostura {
  /** Los movimientos vigentes del lote. */
  libro: readonly PropiedadesDeMovimiento[];
  /** Solo lo que anotó huevos (0 cuenta). */
  huevos: readonly HuevosDelDia[];
  alimento: readonly AlimentoDelDia[];
}

export interface Postura {
  /** Del primer al último día con huevos anotados; nulos si no hay ninguno. */
  desde: string | null;
  hasta: string | null;
  buenos: number;
  sucios: number;
  rotos: number;
  puestos: number;
  /** Suma de las ponedoras de cada día del período. */
  gallinasDia: number;
  porcentaje: number | null;
  porcentajeDeSucios: number | null;
  porcentajeDeRotos: number | null;
  diasSinAnotar: number;
  incompleto: boolean;
  alimentoKg: number;
  /** Solo si hay alimento anotado en la mitad de los días. */
  gramosPorAveDia: number | null;
  kilosPorDocena: number | null;
}

const redondear = (valor: number, decimales: number): number => Number(valor.toFixed(decimales));
const razon = (parte: number, total: number, decimales = 2): number | null =>
  total > 0 ? redondear((parte * 100) / total, decimales) : null;

/** Las aves del día: las que había al cierre del anterior o, si no había, las que entraron ese día. */
function avesDelDia(libro: readonly PropiedadesDeMovimiento[], fecha: string, categorias: readonly string[]): number {
  const propias = libro.filter((m) => categorias.includes(m.categoria));
  const antes = saldoAl(propias, sumarDias(fecha, -1));
  if (antes > 0) return antes;
  return propias.filter((m) => m.fecha === fecha && esEntrada(m.tipo)).reduce((total, m) => total + m.cabezas, 0);
}

function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias.push(dia);
  return dias;
}

function sinAnotar(dias: readonly { anotado: boolean; base: number }[]) {
  let total = 0;
  let seguidos = 0;
  let mayor = 0;
  for (const { anotado, base } of dias) {
    seguidos = anotado || base === 0 ? 0 : seguidos + 1;
    if (seguidos > 0) total += 1;
    mayor = Math.max(mayor, seguidos);
  }
  return { diasSinAnotar: total, incompleto: mayor > MAXIMO_DE_DIAS_SEGUIDOS_SIN_ANOTAR };
}

const sumar = <T>(filas: readonly T[], valor: (fila: T) => number): number =>
  filas.reduce((total, fila) => total + valor(fila), 0);

/** El alimento del período y, con al menos la mitad de sus días anotados, cuánto comió cada ave y cada docena. */
function alimentoDe({ libro, alimento }: DatosDePostura, dias: string[], puestos: number) {
  const delPeriodo = dias.length ? alimento.filter((a) => dias.includes(a.fecha)) : alimento;
  const kilos = sumar(delPeriodo, (a) => a.centikilos) / 100;
  const conAlimento = new Set(delPeriodo.map((a) => a.fecha)).size;
  const basta = dias.length > 0 && conAlimento * 2 >= dias.length;
  const categorias = [...new Set(libro.map((m) => m.categoria))];
  const avesDia = sumar(dias, (dia) => avesDelDia(libro, dia, categorias));
  return {
    alimentoKg: kilos,
    gramosPorAveDia: basta && avesDia > 0 ? redondear((kilos * 1000) / avesDia, 1) : null,
    kilosPorDocena: basta && puestos > 0 ? redondear(kilos / (puestos / 12), 2) : null,
  };
}

function totalesDe(huevos: readonly HuevosDelDia[]) {
  const buenos = sumar(huevos, (h) => h.buenos);
  const sucios = sumar(huevos, (h) => h.sucios);
  const rotos = sumar(huevos, (h) => h.rotos);
  return { buenos, sucios, rotos, puestos: buenos + sucios + rotos };
}

/**
 * El porcentaje de postura de un lote: huevos puestos entre las gallinas-día del primer al último día anotado, contando
 * los días sin anotar (§ dictamen: quien recoge cada dos días no sale con más de 100 %).
 */
export function posturaDe(datos: DatosDePostura): Postura {
  const fechas = datos.huevos.map((h) => h.fecha).sort();
  const desde = fechas[0] ?? null;
  const hasta = fechas.at(-1) ?? null;
  const dias = desde && hasta ? diasEntre(desde, hasta) : [];
  const anotados = new Set(fechas);
  const conBase = dias.map((dia) => ({
    anotado: anotados.has(dia),
    base: avesDelDia(datos.libro, dia, CATEGORIAS_PONEDORAS),
  }));
  const totales = totalesDe(datos.huevos);
  const gallinasDia = sumar(conBase, (d) => d.base);
  return {
    desde,
    hasta,
    ...totales,
    gallinasDia,
    porcentaje: razon(totales.puestos, gallinasDia),
    porcentajeDeSucios: razon(totales.sucios, totales.puestos),
    porcentajeDeRotos: razon(totales.rotos, totales.puestos),
    ...sinAnotar(conBase),
    ...alimentoDe(datos, dias, totales.puestos),
  };
}
