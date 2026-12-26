import type { CausaDelDiaIncompleto, SituacionDelDia } from './datos-del-dia.js';
import type { DescansoDelDia } from './descanso-o-asueto.js';
import type { PartesDeLaPersona, RenglonPorPartir } from './partes-del-dia.js';

/** La forma de pago de una tarjeta, con lo que hace falta para pagarla. */
export interface FormaDelDia {
  id: string;
  /** «Corte», para los mensajes. */
  labor: string;
  forma: 'dia' | 'hora' | 'destajo';
  unidad: string | null;
  usaJornalDeLaPersona: boolean;
  seSumaAlDia: boolean;
  conceptoId: string;
  peligrosa: boolean;
}

export interface PrecioDelRenglon {
  id: string;
  precio: string;
}

export interface RenglonDeLaPersona extends RenglonPorPartir {
  /** Posición de su tarjeta en el envío. */
  tarjeta: number;
  deLaForma: FormaDelDia;
  /** Nulo si usa el jornal de la persona o si no hay precio. */
  precio: PrecioDelRenglon | null;
  /** Centésimas; nula si no se escribió. */
  cantidad: number | null;
  /** Las horas de esta labor que pasan de la jornada, en centésimas; se sabe al partir el día. */
  horasExtraDeLaLabor?: number;
}

export interface PersonaDelDia {
  trabajadorId: string;
  nombre: string;
  situacion: SituacionDelDia;
  medioDia: boolean;
  causa: CausaDelDiaIncompleto | null;
  horas: number | null;
  horasExtra: number | null;
  /** Las horas extra que ya tiene anotadas ese día en otro lado, en centésimas. */
  horasExtraYaAnotadas: number;
  jornada: number;
  tipoDePago: 'sueldo' | 'jornal' | 'destajo' | 'mixto';
  /** Si la fecha es su asueto o su descanso; `mas_de_medio_dia` es el medio asueto, que solo cuenta pasado el medio día. */
  descanso: DescansoDelDia;
  /** Las horas del día corto que se le aplican, en centésimas; nulas o sin ellas, el día es de su jornada. */
  horasCortas?: number | null;
  /** Por hora, en el día corto no se completa el día: solo lo protege el mínimo. */
  porHoraSoloMinimo?: boolean;
  /** Centésimas ordinarias que aún caben en la semana antes de este día; solo si la extra espera el límite. */
  libreEnLaSemana?: number;
  /** Con qué concepto se paga su jornal. */
  conceptoDelJornal: string;
  renglones: RenglonDeLaPersona[];
}

export interface PersonaPartida {
  persona: PersonaDelDia;
  partes: PartesDeLaPersona;
}

/** Las horas sobre las que se mide su parte ese día: las del día corto o las de su jornada. */
export const jornadaDelDia = ({ jornada, horasCortas }: Pick<PersonaDelDia, 'jornada' | 'horasCortas'>): number =>
  horasCortas ?? jornada;

export const conSueldo = ({ tipoDePago }: PersonaDelDia) => tipoDePago === 'sueldo';
export const conJornal = ({ tipoDePago }: PersonaDelDia) => tipoDePago === 'jornal' || tipoDePago === 'mixto';
