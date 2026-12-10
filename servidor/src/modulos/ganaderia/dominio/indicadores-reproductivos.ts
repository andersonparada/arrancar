import { diasEntre, mesesCumplidos } from './edad.js';
import type { ResultadoDeDiagnostico } from './estado-reproductivo.js';

/** Un diagnóstico tal como lo necesitan los indicadores. */
export interface DiagnosticoParaIndicadores {
  fecha: string;
  resultado: ResultadoDeDiagnostico;
  diasDeGestacion: number | null;
}

/** Lo vigente de la historia reproductiva de una hembra (los partos anulados no entran). */
export interface HistoriaReproductiva {
  fechaDeNacimiento: string | null;
  /** Fechas de sus partos que dieron cría viva o no, sin los anulados. */
  partos: readonly string[];
  servicios: readonly string[];
  diagnosticos: readonly DiagnosticoParaIndicadores[];
  /** Su última lactancia (`hasta` nula si sigue abierta). */
  ultimaLactancia: { desde: string; hasta: string | null } | null;
  hoy: string;
}

export interface IndicadoresDeLaHembra {
  diasAbiertos: number | null;
  intervaloEntrePartosDias: number | null;
  serviciosPorConcepcion: number | null;
  edadAlPrimerPartoMeses: number | null;
  duracionDeLaLactanciaDias: number | null;
}

const ordenadas = (fechas: readonly string[]): string[] => [...fechas].sort();

/**
 * Días abiertos: desde el último parto hasta la concepción de la siguiente preñez (el día del diagnóstico menos los
 * días de gestación que llevaba) o, si sigue sin preñez confirmada, hasta hoy. `null` si nunca ha parido.
 */
export function diasAbiertos(historia: Pick<HistoriaReproductiva, 'partos' | 'diagnosticos' | 'hoy'>): number | null {
  const ultimoParto = ordenadas(historia.partos).at(-1);
  if (ultimoParto === undefined) return null;
  const primeraPrenez = historia.diagnosticos
    .filter((d) => d.resultado === 'prenada' && d.fecha > ultimoParto)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  if (primeraPrenez === undefined) return Math.max(0, diasEntre(ultimoParto, historia.hoy));
  const hastaLaConcepcion = diasEntre(ultimoParto, primeraPrenez.fecha) - (primeraPrenez.diasDeGestacion ?? 0);
  return Math.max(0, hastaLaConcepcion);
}

/** El promedio de días entre partos consecutivos, redondeado; `null` con menos de dos partos. */
export function intervaloEntrePartos(partos: readonly string[]): number | null {
  const fechas = ordenadas(partos);
  if (fechas.length < 2) return null;
  const intervalos = fechas.slice(1).map((fecha, i) => diasEntre(fechas[i] as string, fecha));
  return Math.round(intervalos.reduce((suma, dias) => suma + dias, 0) / intervalos.length);
}

/** Servicios dados por cada preñez confirmada, con un decimal; `null` si aún no hay ninguna preñez confirmada. */
export function serviciosPorConcepcion(
  historia: Pick<HistoriaReproductiva, 'servicios' | 'diagnosticos'>,
): number | null {
  const prenezConfirmadas = historia.diagnosticos.filter((d) => d.resultado === 'prenada').length;
  if (prenezConfirmadas === 0) return null;
  return Math.round((historia.servicios.length / prenezConfirmadas) * 10) / 10;
}

/** Los meses que tenía al primer parto; `null` sin fecha de nacimiento o sin partos. */
export function edadAlPrimerParto(nacimiento: string | null, partos: readonly string[]): number | null {
  const primero = ordenadas(partos)[0];
  if (nacimiento === null || primero === undefined) return null;
  return mesesCumplidos(nacimiento, primero);
}

/** Los días que lleva o duró la lactancia (hasta hoy si sigue abierta). */
export function duracionDeLaLactancia(lactancia: { desde: string; hasta: string | null }, hoy: string): number {
  return diasEntre(lactancia.desde, lactancia.hasta ?? hoy) + 1;
}

/**
 * Natalidad: de cada cien hembras en edad reproductiva, cuántas parieron cría viva en el período, con un decimal;
 * `null` sin hembras. Es un indicador del hato (lo usan los reportes).
 */
export function natalidad(partosConCriaViva: number, hembrasEnEdadReproductiva: number): number | null {
  if (hembrasEnEdadReproductiva <= 0) return null;
  return Math.round((partosConCriaViva / hembrasEnEdadReproductiva) * 1000) / 10;
}

/** Los indicadores de una hembra juntos. */
export function indicadoresDeLaHembra(historia: HistoriaReproductiva): IndicadoresDeLaHembra {
  return {
    diasAbiertos: diasAbiertos(historia),
    intervaloEntrePartosDias: intervaloEntrePartos(historia.partos),
    serviciosPorConcepcion: serviciosPorConcepcion(historia),
    edadAlPrimerPartoMeses: edadAlPrimerParto(historia.fechaDeNacimiento, historia.partos),
    duracionDeLaLactanciaDias: historia.ultimaLactancia
      ? duracionDeLaLactancia(historia.ultimaLactancia, historia.hoy)
      : null,
  };
}
