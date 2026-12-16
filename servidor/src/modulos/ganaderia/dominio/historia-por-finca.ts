import type { DiagnosticoParaIndicadores } from './indicadores-reproductivos.js';
import type { TipoDeParto } from './reglas-del-parto.js';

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

/** La historia reproductiva de toda la vida de la hembra hasta el fin del período, cada evento con su finca. */
export interface HistoriaPorFinca {
  fechaDeNacimiento: string | null;
  tramos: readonly TramoDeFinca[];
  /** La finca donde está al fin del período; nula si ya no estaba en el hato ese día. */
  localidadAlCierre: string | null;
  servicios: readonly ServicioDeFinca[];
  diagnosticos: readonly DiagnosticoDeFinca[];
  partos: readonly PartoDeFinca[];
}

export type Fincas = ReadonlySet<string>;

/** Lo que se atribuye a las fincas elegidas: se suma y después se divide, nunca se promedian porcentajes. */
export const enLasFincas = <T extends DeFinca>(eventos: readonly T[], fincas: Fincas): T[] =>
  eventos.filter((evento) => evento.localidadId !== null && fincas.has(evento.localidadId));

/** Los hembra-días que estuvo en las fincas elegidas. */
export const diasEnLasFincas = (tramos: readonly TramoDeFinca[], fincas: Fincas): number =>
  tramos.filter((tramo) => fincas.has(tramo.localidadId)).reduce((suma, tramo) => suma + tramo.dias, 0);

/** La hembra que estuvo en las fincas elegidas y también en otra (propia o ajena) dentro del período. */
export const estuvoEnOtraFinca = (tramos: readonly TramoDeFinca[], fincas: Fincas): boolean =>
  diasEnLasFincas(tramos, fincas) > 0 && tramos.some((tramo) => tramo.dias > 0 && !fincas.has(tramo.localidadId));

export const estaEn = (evento: DeFinca | undefined, fincas: Fincas): boolean =>
  evento !== undefined && enLasFincas([evento], fincas).length > 0;
