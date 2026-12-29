import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { CalendarioContable } from '../../puertos/puertos-de-hechos.js';
import type {
  BasesFiscalesDeLosModulos,
  ConstanciasDeCierre,
  ConsultasDelEjercicio,
} from '../../puertos/puertos-de-ejercicios.js';
import type { ConsultasDeEstados } from '../../puertos/puertos-de-estados.js';
import type { ConsultasPartidas, RepositorioPartidas, RepositorioPeriodos } from '../../puertos/puertos-de-partidas.js';
import type { DependenciasDeCierre } from '../cierre/dependencias-de-cierre.js';

/** Lo que usan el cierre y la reapertura del año, además de lo del cierre mensual. */
export interface DependenciasDeEjercicios extends DependenciasDeCierre {
  estados: ConsultasDeEstados;
  delEjercicio: ConsultasDelEjercicio;
  constancias: ConstanciasDeCierre;
  /** Los bienes cuya base contable y fiscal no coinciden, según los módulos que las lleven (CT-P18). */
  bases: BasesFiscalesDeLosModulos;
  calendario: Pick<CalendarioContable, 'primerDiaAbierto'>;
  partidas: RepositorioPartidas;
  consultasDePartidas: ConsultasPartidas;
  /** Crea y bloquea el período en que se escribe. */
  periodosDePartidas: RepositorioPeriodos;
  correlativos: Correlativos;
}
