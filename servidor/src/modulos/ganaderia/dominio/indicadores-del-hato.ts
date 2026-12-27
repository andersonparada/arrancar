import type { Propiedad, Proposito } from './datos-del-animal.js';
import { diasEntre, mesesCumplidos } from './edad.js';
import type { Especie } from './especies.js';
import {
  diasEnLasFincas,
  enLasFincas,
  estuvoEnOtraFinca,
  indicadoresEnLasFincas,
  type DiagnosticoDeFinca,
  type Fincas,
  type IndicadoresPorFinca,
  type PartoDeFinca,
  type PeriodoDeIndicadores,
  type ServicioDeFinca,
  type TramoDeFinca,
  type TopesDeIndicadores,
} from './indicadores-por-finca.js';
import { natalidad } from './indicadores-reproductivos.js';

/** La historia reproductiva de una hembra que estuvo en el hato en el período, en bruto: de aquí salen los indicadores del hato. */
export interface HembraParaIndicadores {
  id: string;
  especie: Especie;
  /** La que tenía al final del período o el día de su baja. */
  categoria: string;
  proposito: Proposito;
  propiedad: Propiedad;
  fechaDeNacimiento: string | null;
  /** Los días del período que estuvo en cada finca (cuenta el día de entrada y no el de la baja). */
  tramos: TramoDeFinca[];
  /** La finca donde está al fin del período; nula si ya no estaba en el hato ese día. */
  localidadAlCierre: string | null;
  /** Cada servicio, diagnóstico y parto trae la finca donde estaba ese día. */
  servicios: ServicioDeFinca[];
  diagnosticos: DiagnosticoDeFinca[];
  /** Solo los partos vigentes. */
  partos: PartoDeFinca[];
  lactancias: { desde: string; hasta: string | null }[];
}

export interface IndicadoresDeUnaEspecie {
  especie: Especie;
  /** Los vientres que hubo en el período (cuántas hembras distintas). */
  vientres: number;
  /** Hembra-días de los vientres ÷ días del período: el denominador de la natalidad, con dos decimales. */
  vientresPromedio: number;
  partosConCriaViva: number;
  abortos: number;
  /** Cómo se llama la natalidad de esta especie. */
  rotuloDeNatalidad: string;
  /** Partos con cría viva por cada cien vientres promedio. */
  natalidadPorcentaje: number | null;
  /**
   * Promedios con un decimal de los eventos del período (no de toda la vida de la vaca); al lado, cuántas hembras lo
   * dieron. Los intervalos y días abiertos que pasan de los topes de la configuración salen aparte, como atípicos.
   */
  intervaloEntrePartosDias: number | null;
  hembrasConIntervalo: number;
  intervalosAtipicos: number;
  /** Promedio de las concepciones del período: del parto a la concepción. */
  diasAbiertos: number | null;
  hembrasConDiasAbiertos: number;
  diasAbiertosAtipicos: number;
  /** Alerta al cierre, no se promedia: vacías con más de `topes.diasDeAlerta` días desde el parto, en la finca donde están. */
  vacasVaciasEnAlerta: number;
  serviciosPorConcepcion: number | null;
  hembrasConServiciosPorConcepcion: number;
  edadAlPrimerPartoMeses: number | null;
  hembrasConEdadAlPrimerParto: number;
}

export interface IndicadoresDelHato {
  desde: string;
  hasta: string;
  /** Con un período menor de 12 meses: «la natalidad se interpreta sobre 12 meses». La cifra no se anualiza. */
  notaDeNatalidad: string | null;
  /** Con filtro de finca: los vientres que estuvieron en las fincas elegidas y también en otra dentro del período; sin filtro, 0. */
  hembrasTrasladadas: number;
  /** Los topes con que se calcularon los atípicos y la alerta de vacías. */
  topes: TopesDeIndicadores;
  porEspecie: IndicadoresDeUnaEspecie[];
}

export interface EntradaDeIndicadores {
  hembras: readonly HembraParaIndicadores[];
  desde: string;
  hasta: string;
  /** Desde cuántos meses una novilla cuenta como vientre, por especie: `meses_hembra_de_reemplazo` + los meses extra. */
  mesesParaVientre: ReadonlyMap<Especie, number | null>;
  /** El ganado en sociedad entra o no (configuración). */
  incluirEnSociedad: boolean;
  /** Las fincas que el reporte recorre (las que el operador ve o la que pidió): a ellas se atribuye cada dato. */
  fincas: Fincas;
  /** El reporte se recortó a unas fincas (la pedida o las que el operador ve): solo entonces se cuentan las hembras trasladadas. */
  filtraPorFinca: boolean;
  topes: TopesDeIndicadores;
  /** Los días de gestación de cada especie; con ellos se saca la concepción de un parto sin diagnóstico. */
  gestacionPorEspecie: ReadonlyMap<Especie, number | null>;
}

/** La categoría adulta, que siempre es vientre, y la de reemplazo, que lo es por edad o por tener eventos. */
type CategoriasDeVientre = { adulta: string; reemplazo: string };
const VIENTRE_BOVINO: CategoriasDeVientre = { adulta: 'vaca', reemplazo: 'novilla' };
const VIENTRES: Readonly<Partial<Record<Especie, CategoriasDeVientre>>> = {
  bovino: VIENTRE_BOVINO,
  bubalino: VIENTRE_BOVINO,
  ovino: { adulta: 'oveja', reemplazo: 'borrega' },
  caprino: { adulta: 'cabra', reemplazo: 'cabra_de_reemplazo' },
  equino: { adulta: 'yegua', reemplazo: 'potranca' },
  asnal: { adulta: 'burra', reemplazo: 'cria_de_burro' },
};
const NOTA_DE_NATALIDAD = 'La natalidad se interpreta sobre 12 meses: la cifra de un período menor no se anualiza.';
const ROTULO_DE_PARICION = 'Parición con cría viva';
const rotuloDeNatalidad = (especie: Especie): string =>
  VIENTRES[especie] ? ROTULO_DE_PARICION : 'Crías vivas por vientre';

type Periodo = Pick<PeriodoDeIndicadores, 'desde' | 'hasta' | 'fincas'>;

const promedio = (valores: readonly number[]): number | null =>
  valores.length === 0
    ? null
    : Math.round((valores.reduce((suma, valor) => suma + valor, 0) / valores.length) * 10) / 10;

const presentes = (valores: readonly (number | null)[]): number[] =>
  valores.filter((valor): valor is number => valor !== null);

const enElPeriodo = (fecha: string, { desde, hasta }: Periodo): boolean => fecha >= desde && fecha <= hasta;

const conEventos = (hembra: HembraParaIndicadores): boolean =>
  hembra.servicios.length + hembra.diagnosticos.length + hembra.partos.length > 0;

function tieneEdadDeVientre(hembra: HembraParaIndicadores, entrada: EntradaDeIndicadores): boolean {
  const meses = entrada.mesesParaVientre.get(hembra.especie) ?? null;
  if (meses === null || hembra.fechaDeNacimiento === null) return false;
  return mesesCumplidos(hembra.fechaDeNacimiento, entrada.hasta) >= meses;
}

/**
 * Vientre: la hembra adulta (la vaca, la oveja…), o la de reemplazo que ya tiene la edad de vientre o algún servicio,
 * diagnóstico o parto hasta el fin del período.
 */
function esVientre(hembra: HembraParaIndicadores, entrada: EntradaDeIndicadores): boolean {
  const { adulta, reemplazo } = VIENTRES[hembra.especie] ?? VIENTRE_BOVINO;
  if (hembra.categoria === adulta) return true;
  if (hembra.categoria !== reemplazo) return false;
  return conEventos(hembra) || tieneEdadDeVientre(hembra, entrada);
}

function promediosDe(calculados: readonly IndicadoresPorFinca[]) {
  const de = (dato: (c: IndicadoresPorFinca) => number[]) => calculados.map(dato);
  const [intervalo, abiertos] = [de((c) => c.intervalosEntrePartos), de((c) => c.diasAbiertos)];
  const [servicios, edad] = [de((c) => c.serviciosPorConcepcion), calculados.map((c) => c.edadAlPrimerPartoMeses)];
  const conDato = (listas: readonly number[][]) => listas.filter((lista) => lista.length > 0).length;
  const suma = (dato: (c: IndicadoresPorFinca) => number) => calculados.reduce((total, c) => total + dato(c), 0);
  return {
    ...{ intervaloEntrePartosDias: promedio(intervalo.flat()), hembrasConIntervalo: conDato(intervalo) },
    ...{ diasAbiertos: promedio(abiertos.flat()), hembrasConDiasAbiertos: conDato(abiertos) },
    ...{
      intervalosAtipicos: suma((c) => c.intervalosAtipicos),
      diasAbiertosAtipicos: suma((c) => c.diasAbiertosAtipicos),
    },
    ...{ serviciosPorConcepcion: promedio(servicios.flat()), hembrasConServiciosPorConcepcion: conDato(servicios) },
    ...{ edadAlPrimerPartoMeses: promedio(presentes(edad)), hembrasConEdadAlPrimerParto: presentes(edad).length },
    vacasVaciasEnAlerta: calculados.filter((c) => c.vaciaEnAlerta).length,
  };
}

const periodoDe = (entrada: EntradaDeIndicadores, especie: Especie): PeriodoDeIndicadores => ({
  ...{ desde: entrada.desde, hasta: entrada.hasta, fincas: entrada.fincas, topes: entrada.topes },
  diasDeGestacion: entrada.gestacionPorEspecie.get(especie) ?? null,
});

function deUnaEspecie(especie: Especie, vientres: readonly HembraParaIndicadores[], entrada: EntradaDeIndicadores) {
  const periodo: Periodo = entrada;
  const { fincas } = periodo;
  const partos = enLasFincas(
    vientres.flatMap((h) => h.partos),
    fincas,
  ).filter((p) => enElPeriodo(p.fecha, periodo));
  const conCriaViva = partos.filter((p) => p.criasVivas > 0 && p.tipo !== 'aborto').length;
  const diasDelPeriodo = diasEntre(periodo.desde, periodo.hasta) + 1;
  const hembraDias = vientres.reduce((suma, h) => suma + diasEnLasFincas(h.tramos, fincas), 0);
  return {
    especie,
    vientres: vientres.length,
    vientresPromedio: Math.round((hembraDias / diasDelPeriodo) * 100) / 100,
    partosConCriaViva: conCriaViva,
    abortos: partos.filter((p) => p.tipo === 'aborto').length,
    rotuloDeNatalidad: rotuloDeNatalidad(especie),
    natalidadPorcentaje: natalidad(conCriaViva, hembraDias / diasDelPeriodo),
    ...promediosDe(vientres.map((hembra) => indicadoresEnLasFincas(hembra, periodoDe(entrada, especie)))),
  };
}

/**
 * Natalidad sobre los vientres promedio, intervalo entre partos, días abiertos, servicios por concepción, abortos y edad al
 * primer parto, por especie. Quedan fuera las hembras que no son vientres y, si la configuración lo pide, las de sociedad.
 */
export function armarIndicadoresDelHato(entrada: EntradaDeIndicadores): IndicadoresDelHato {
  const porEspecie = new Map<Especie, HembraParaIndicadores[]>();
  const candidatas = entrada.hembras.filter(
    (h) =>
      (entrada.incluirEnSociedad || h.propiedad !== 'en_sociedad') && diasEnLasFincas(h.tramos, entrada.fincas) > 0,
  );
  for (const hembra of candidatas.filter((h) => esVientre(h, entrada))) {
    porEspecie.set(hembra.especie, [...(porEspecie.get(hembra.especie) ?? []), hembra]);
  }
  return {
    desde: entrada.desde,
    hasta: entrada.hasta,
    notaDeNatalidad: diasEntre(entrada.desde, entrada.hasta) + 1 < 365 ? NOTA_DE_NATALIDAD : null,
    hembrasTrasladadas: entrada.filtraPorFinca
      ? [...porEspecie.values()].flat().filter((h) => estuvoEnOtraFinca(h.tramos, entrada.fincas)).length
      : 0,
    topes: entrada.topes,
    porEspecie: [...porEspecie.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([especie, hembras]) => deUnaEspecie(especie, hembras, entrada)),
  };
}
