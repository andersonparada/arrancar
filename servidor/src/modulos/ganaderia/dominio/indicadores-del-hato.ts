import type { Propiedad, Proposito } from './datos-del-animal.js';
import { diasEntre, mesesCumplidos } from './edad.js';
import type { Especie } from './especies.js';
import {
  indicadoresDeLaHembra,
  natalidad,
  type DiagnosticoParaIndicadores,
  type IndicadoresDeLaHembra,
} from './indicadores-reproductivos.js';
import type { TipoDeParto } from './reglas-del-parto.js';

/** La historia reproductiva de una hembra que estuvo en el hato en el período, en bruto: de aquí salen los indicadores del hato. */
export interface HembraParaIndicadores {
  id: string;
  especie: Especie;
  /** La que tenía al final del período o el día de su baja. */
  categoria: string;
  proposito: Proposito;
  propiedad: Propiedad;
  fechaDeNacimiento: string | null;
  /** Los días del período que estuvo en el hato (cuenta el día de entrada y no el de la baja). */
  diasEnElHato: number;
  /** Las fincas donde estuvo en el período. */
  localidadIds: string[];
  servicios: string[];
  diagnosticos: DiagnosticoParaIndicadores[];
  /** Solo los partos vigentes. */
  partos: { fecha: string; tipo: TipoDeParto; criasVivas: number }[];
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
}

const CATEGORIA_DE_VACA = 'vaca';
const CATEGORIA_DE_NOVILLA = 'novilla';
const NOTA_DE_NATALIDAD = 'La natalidad se interpreta sobre 12 meses: la cifra de un período menor no se anualiza.';
const ROTULO_BOVINO = 'Parición con cría viva';
const ROTULOS: Readonly<Partial<Record<Especie, string>>> = { bovino: ROTULO_BOVINO, bubalino: ROTULO_BOVINO };

interface Periodo {
  desde: string;
  hasta: string;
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

/** Los indicadores de la hembra con lo que se sabía al último día del período (nada posterior cuenta). */
function indicadoresAlCorte(hembra: HembraParaIndicadores, hasta: string): IndicadoresDeLaHembra {
  const lactancia = hembra.lactancias.filter((l) => l.desde <= hasta).at(-1) ?? null;
  return indicadoresDeLaHembra({
    fechaDeNacimiento: hembra.fechaDeNacimiento,
    partos: hembra.partos.filter((p) => p.fecha <= hasta).map((p) => p.fecha),
    servicios: hembra.servicios.filter((fecha) => fecha <= hasta),
    diagnosticos: hembra.diagnosticos.filter((d) => d.fecha <= hasta),
    ultimaLactancia: lactancia ? { desde: lactancia.desde, hasta: lactancia.hasta } : null,
    hoy: hasta,
  });
}

function promediosDe(calculados: readonly IndicadoresDeLaHembra[]) {
  const de = (dato: (c: IndicadoresDeLaHembra) => number | null) => presentes(calculados.map(dato));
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
  const partos = vientres.flatMap((h) => h.partos).filter((p) => enElPeriodo(p.fecha, periodo));
  const conCriaViva = partos.filter((p) => p.criasVivas > 0 && p.tipo !== 'aborto').length;
  const diasDelPeriodo = diasEntre(periodo.desde, periodo.hasta) + 1;
  const hembraDias = vientres.reduce((suma, h) => suma + h.diasEnElHato, 0);
  return {
    especie,
    vientres: vientres.length,
    vientresPromedio: Math.round((hembraDias / diasDelPeriodo) * 100) / 100,
    partosConCriaViva: conCriaViva,
    abortos: partos.filter((p) => p.tipo === 'aborto').length,
    rotuloDeNatalidad: ROTULOS[especie] ?? 'Crías vivas por vientre',
    natalidadPorcentaje: natalidad(conCriaViva, hembraDias / diasDelPeriodo),
    ...promediosDe(vientres.map((hembra) => indicadoresAlCorte(hembra, periodo.hasta))),
  };
}

/**
 * Natalidad sobre los vientres promedio, intervalo entre partos, días abiertos, servicios por concepción, abortos y edad al
 * primer parto, por especie. Quedan fuera las hembras que no son vientres y, si la configuración lo pide, las de sociedad.
 */
export function armarIndicadoresDelHato(entrada: EntradaDeIndicadores): IndicadoresDelHato {
  const porEspecie = new Map<Especie, HembraParaIndicadores[]>();
  const candidatas = entrada.hembras.filter((h) => entrada.incluirEnSociedad || h.propiedad !== 'en_sociedad');
  for (const hembra of candidatas.filter((h) => esVientre(h, entrada))) {
    porEspecie.set(hembra.especie, [...(porEspecie.get(hembra.especie) ?? []), hembra]);
  }
  return {
    desde: entrada.desde,
    hasta: entrada.hasta,
    notaDeNatalidad: diasEntre(entrada.desde, entrada.hasta) + 1 < 365 ? NOTA_DE_NATALIDAD : null,
    porEspecie: [...porEspecie.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([especie, hembras]) => deUnaEspecie(especie, hembras, entrada)),
  };
}
