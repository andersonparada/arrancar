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
  categoria: string;
  fechaDeNacimiento: string | null;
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
  /** Las hembras en edad reproductiva: las que ya tuvieron servicio, diagnóstico o parto, y las vacas. */
  hembras: number;
  partosConCriaViva: number;
  abortos: number;
  /** Por cada cien hembras, las que parieron cría viva en el período. */
  natalidadPorcentaje: number | null;
  /** Promedios entre las hembras que tienen el dato, con un decimal. */
  intervaloEntrePartosDias: number | null;
  diasAbiertos: number | null;
  serviciosPorConcepcion: number | null;
  edadAlPrimerPartoMeses: number | null;
}

export interface IndicadoresDelHato {
  desde: string;
  hasta: string;
  porEspecie: IndicadoresDeUnaEspecie[];
}

export interface EntradaDeIndicadores {
  hembras: readonly HembraParaIndicadores[];
  desde: string;
  hasta: string;
}

const CATEGORIA_DE_VACA = 'vaca';

const promedio = (valores: readonly (number | null)[]): number | null => {
  const presentes = valores.filter((valor): valor is number => valor !== null);
  if (presentes.length === 0) return null;
  return Math.round((presentes.reduce((suma, valor) => suma + valor, 0) / presentes.length) * 10) / 10;
};

const enElPeriodo = (fecha: string, { desde, hasta }: { desde: string; hasta: string }): boolean =>
  fecha >= desde && fecha <= hasta;

const esReproductiva = (hembra: HembraParaIndicadores): boolean =>
  hembra.categoria === CATEGORIA_DE_VACA ||
  hembra.servicios.length + hembra.diagnosticos.length + hembra.partos.length > 0;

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

function deUnaEspecie(especie: Especie, hembras: readonly HembraParaIndicadores[], periodo: EntradaDeIndicadores) {
  const partos = hembras.flatMap((h) => h.partos).filter((p) => enElPeriodo(p.fecha, periodo));
  const conCriaViva = partos.filter((p) => p.criasVivas > 0 && p.tipo !== 'aborto').length;
  const calculados = hembras.map((hembra) => indicadoresAlCorte(hembra, periodo.hasta));
  return {
    especie,
    hembras: hembras.length,
    partosConCriaViva: conCriaViva,
    abortos: partos.filter((p) => p.tipo === 'aborto').length,
    natalidadPorcentaje: natalidad(conCriaViva, hembras.length),
    intervaloEntrePartosDias: promedio(calculados.map((c) => c.intervaloEntrePartosDias)),
    diasAbiertos: promedio(calculados.map((c) => c.diasAbiertos)),
    serviciosPorConcepcion: promedio(calculados.map((c) => c.serviciosPorConcepcion)),
    edadAlPrimerPartoMeses: promedio(calculados.map((c) => c.edadAlPrimerPartoMeses)),
  };
}

/** Natalidad, intervalo entre partos, días abiertos, servicios por concepción, abortos y edad al primer parto, por especie. */
export function armarIndicadoresDelHato(entrada: EntradaDeIndicadores): IndicadoresDelHato {
  const porEspecie = new Map<Especie, HembraParaIndicadores[]>();
  for (const hembra of entrada.hembras.filter(esReproductiva)) {
    porEspecie.set(hembra.especie, [...(porEspecie.get(hembra.especie) ?? []), hembra]);
  }
  return {
    desde: entrada.desde,
    hasta: entrada.hasta,
    porEspecie: [...porEspecie.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([especie, hembras]) => deUnaEspecie(especie, hembras, entrada)),
  };
}
