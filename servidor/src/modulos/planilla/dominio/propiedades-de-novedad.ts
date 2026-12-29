import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeNovedad, EstadoDeNovedad, OrigenDeNovedad, PagoDeVacaciones } from './datos-de-novedad.js';
import type { UbicacionDeNovedad } from './datos-de-novedades-generadas.js';

export type NovedadId = Identificador<'Novedad'>;

/** Dónde cae la novedad: la localidad y el grupo de la condición vigente de la persona en la fecha (alcance). */
export interface PropiedadesDeNovedad extends DatosDeNovedad, UbicacionDeNovedad {
  id: NovedadId;
  empresaId: Identificador<'Empresa'>;
  origen: OrigenDeNovedad;
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  /** La fila del reparto de una cuadrilla; nula en las demás. */
  asistenteId: string | null;
  /** Precio copiado al guardar el día (PL-DIA): con valor, manda sobre el pactado. */
  precio: string | null;
  /** Fracción de día que aporta una tarea o unas horas ordinarias; nula: la de siempre. */
  parteDelDia: string | null;
  /** Parte del día que se debe aunque no se trabajara, porque la cortó la empresa. */
  parteGarantizada: string | null;
  /** La asistencia del día de la que nació; nula en las demás. */
  asistenciaDelDiaId: string | null;
  /** La planilla que la tomó al calcular. */
  planillaId: string | null;
  estado: EstadoDeNovedad;
  /** Solo en el goce de vacaciones. */
  diasHabiles?: string | null;
  pagoDeVacaciones?: PagoDeVacaciones | null;
  /** «Descansó otro día de esa semana»: con ella, el día anotado en su descanso es común (BONI-1). */
  descansoMovidoA?: string | null;
  /** En las horas con recargo de un destajo: lo producido y su unidad. */
  producido?: string | null;
  unidadProducida?: string | null;
  /** En las horas con recargo: los días comunes anulados al anotarlas; nulo si no se guardó. */
  comunesAnuladas?: string[] | null;
  mananaAgregadaId?: string | null;
  /** Solo en un monto: la respuesta a «¿es el recargo de la tarde?»; nula sin responder. */
  esRecargoDeLaTarde?: boolean | null;
}

/** Lo que un recargo reemplazó, para restituirlo tal cual. */
export interface Reemplazo {
  anuladas: string[];
  mananaId: string | null;
}
