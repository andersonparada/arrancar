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
  type ServicioDeFinca,
  type TramoDeFinca,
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
  /** Promedios entre los vientres que tienen el dato, con un decimal; al lado, cuántas hembras lo dieron. */
  intervaloEntrePartosDias: number | null;
  hembrasConIntervalo: number;
  diasAbiertos: number | null;
  hembrasConDiasAbiertos: number;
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
  /** El reporte se pidió para una finca: solo entonces se cuentan las hembras trasladadas. */
  filtraPorFinca: boolean;
}

const CATEGORIA_DE_VACA = 'vaca';
const CATEGORIA_DE_NOVILLA = 'novilla';
const NOTA_DE_NATALIDAD = 'La natalidad se interpreta sobre 12 meses: la cifra de un período menor no se anualiza.';
const ROTULO_BOVINO = 'Parición con cría viva';
const ROTULOS: Readonly<Partial<Record<Especie, string>>> = { bovino: ROTULO_BOVINO, bubalino: ROTULO_BOVINO };

interface Periodo {
  desde: string;
  hasta: string;
  fincas: Fincas;
}

const promedio = (valores: readonly number[]): number | null =>
  valores.length === 0
    ? null
    : Math.round((valores.reduce((suma, valor) => suma + valor, 0) / valores.length) * 10) / 10;

const presentes = (valores: readonly (number | null)[]): number[] =>
  valores.filter((valor): valor is number => valor !== null);

const enElPeriodo = (fecha: string, { desde, hasta }: Periodo): boolean => fecha >= desde && fecha <= hasta;

const conEventos = (hembra: HembraParaIndicadores): boolean =>
  hembra.servicios.length + hembra.diagnosticos.length + hembra.partos.length > 0;

/** Vientre: la vaca, o la novilla que ya tiene la edad de vientre o algún servicio, diagnóstico o parto hasta el fin del período. */
function esVientre(hembra: HembraParaIndicadores, entrada: EntradaDeIndicadores): boolean {
  if (hembra.categoria === CATEGORIA_DE_VACA) return true;
  if (hembra.categoria !== CATEGORIA_DE_NOVILLA) return false;
  const meses = entrada.mesesParaVientre.get(hembra.especie) ?? null;
  const edad = hembra.fechaDeNacimiento === null ? null : mesesCumplidos(hembra.fechaDeNacimiento, entrada.hasta);
  return conEventos(hembra) || (meses !== null && edad !== null && edad >= meses);
}

function promediosDe(calculados: readonly IndicadoresPorFinca[]) {
  const de = (dato: (c: IndicadoresPorFinca) => number | null) => presentes(calculados.map(dato));
  const [intervalo, abiertos] = [de((c) => c.intervaloEntrePartosDias), de((c) => c.diasAbiertos)];
  const [servicios, edad] = [de((c) => c.serviciosPorConcepcion), de((c) => c.edadAlPrimerPartoMeses)];
  return {
    ...{ intervaloEntrePartosDias: promedio(intervalo), hembrasConIntervalo: intervalo.length },
    ...{ diasAbiertos: promedio(abiertos), hembrasConDiasAbiertos: abiertos.length },
    ...{ serviciosPorConcepcion: promedio(servicios), hembrasConServiciosPorConcepcion: servicios.length },
    ...{ edadAlPrimerPartoMeses: promedio(edad), hembrasConEdadAlPrimerParto: edad.length },
  };
}

function deUnaEspecie(especie: Especie, vientres: readonly HembraParaIndicadores[], periodo: Periodo) {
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
    rotuloDeNatalidad: ROTULOS[especie] ?? 'Crías vivas por vientre',
    natalidadPorcentaje: natalidad(conCriaViva, hembraDias / diasDelPeriodo),
    ...promediosDe(vientres.map((hembra) => indicadoresEnLasFincas(hembra, periodo.hasta, fincas))),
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
    porEspecie: [...porEspecie.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([especie, hembras]) => deUnaEspecie(especie, hembras, entrada)),
  };
}
