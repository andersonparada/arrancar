import { diasEntre, mesesCumplidos } from './edad.js';
import {
  diasAbiertos,
  serviciosPorConcepcion,
  type DiagnosticoParaIndicadores,
  type IndicadoresDeLaHembra,
} from './indicadores-reproductivos.js';
import { cuentaComoParto, type TipoDeParto } from './reglas-del-parto.js';

/** Los días que una hembra estuvo en una finca dentro del período (cuenta el día de entrada y no el de salida). */
export interface TramoDeFinca {
  localidadId: string;
  dias: number;
}

/** La finca donde estaba la hembra el día del evento (nula si ese día no tenía ubicación). */
export interface DeFinca {
  localidadId: string | null;
}

export type ServicioDeFinca = DeFinca & { fecha: string };
export type DiagnosticoDeFinca = DeFinca & DiagnosticoParaIndicadores;
export type PartoDeFinca = DeFinca & { fecha: string; tipo: TipoDeParto; criasVivas: number };

export interface HistoriaPorFinca {
  fechaDeNacimiento: string | null;
  tramos: readonly TramoDeFinca[];
  servicios: readonly ServicioDeFinca[];
  diagnosticos: readonly DiagnosticoDeFinca[];
  partos: readonly PartoDeFinca[];
}

export type Fincas = ReadonlySet<string>;
export type IndicadoresPorFinca = Pick<
  IndicadoresDeLaHembra,
  'diasAbiertos' | 'intervaloEntrePartosDias' | 'serviciosPorConcepcion' | 'edadAlPrimerPartoMeses'
>;

/** Lo que se atribuye a las fincas elegidas: se suma y después se divide, nunca se promedian porcentajes. */
export const enLasFincas = <T extends DeFinca>(eventos: readonly T[], fincas: Fincas): T[] =>
  eventos.filter((evento) => evento.localidadId !== null && fincas.has(evento.localidadId));

/** Los hembra-días que estuvo en las fincas elegidas. */
export const diasEnLasFincas = (tramos: readonly TramoDeFinca[], fincas: Fincas): number =>
  tramos.filter((tramo) => fincas.has(tramo.localidadId)).reduce((suma, tramo) => suma + tramo.dias, 0);

/** La hembra que estuvo en las fincas elegidas y también en otra (propia o ajena) dentro del período. */
export const estuvoEnOtraFinca = (tramos: readonly TramoDeFinca[], fincas: Fincas): boolean =>
  diasEnLasFincas(tramos, fincas) > 0 && tramos.some((tramo) => tramo.dias > 0 && !fincas.has(tramo.localidadId));

const porFecha = <T extends { fecha: string }>(eventos: readonly T[]): T[] =>
  [...eventos].sort((a, b) => a.fecha.localeCompare(b.fecha));

const estaEn = (evento: DeFinca | undefined, fincas: Fincas): boolean =>
  evento !== undefined && enLasFincas([evento], fincas).length > 0;

/** Intervalo entre partos: cada intervalo es de la finca del parto que lo cierra. */
function intervaloDeLasFincas(partos: readonly PartoDeFinca[], fincas: Fincas): number | null {
  const dias = partos.flatMap((parto, i) =>
    i > 0 && estaEn(parto, fincas) ? [diasEntre((partos[i - 1] as PartoDeFinca).fecha, parto.fecha)] : [],
  );
  if (dias.length === 0) return null;
  return Math.round(dias.reduce((suma, valor) => suma + valor, 0) / dias.length);
}

/** Edad al primer parto, si ese parto fue en las fincas elegidas. */
function edadAlPrimerPartoEn(historia: HistoriaPorFinca, primero: PartoDeFinca | undefined, fincas: Fincas) {
  if (!historia.fechaDeNacimiento || !estaEn(primero, fincas)) return null;
  return mesesCumplidos(historia.fechaDeNacimiento, (primero as PartoDeFinca).fecha);
}

/**
 * Los indicadores de la hembra que se atribuyen a las fincas elegidas, con lo que se sabía al fin del período:
 * intervalo entre partos, finca del parto que cierra el intervalo; días abiertos, finca del último parto; servicios por
 * concepción, fincas de los servicios y de los diagnósticos; edad al primer parto, finca de ese parto.
 */
export function indicadoresEnLasFincas(historia: HistoriaPorFinca, hasta: string, fincas: Fincas): IndicadoresPorFinca {
  const partos = porFecha(historia.partos.filter((parto) => cuentaComoParto(parto.tipo) && parto.fecha <= hasta));
  const diagnosticos = historia.diagnosticos.filter((d) => d.fecha <= hasta);
  const servicios = enLasFincas(historia.servicios, fincas).filter((s) => s.fecha <= hasta);
  return {
    diasAbiertos: estaEn(partos.at(-1), fincas)
      ? diasAbiertos({ partos: partos.map((p) => p.fecha), diagnosticos, hoy: hasta })
      : null,
    intervaloEntrePartosDias: intervaloDeLasFincas(partos, fincas),
    serviciosPorConcepcion: serviciosPorConcepcion({
      servicios: servicios.map((s) => s.fecha),
      diagnosticos: enLasFincas(diagnosticos, fincas),
    }),
    edadAlPrimerPartoMeses: edadAlPrimerPartoEn(historia, partos[0], fincas),
  };
}
