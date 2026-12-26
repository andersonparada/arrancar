import type { HorarioQueRige } from '../horarios-cortos/horario-corto.js';
import { diaDeLaSemana } from '../../../core/calendario/dominio/fecha-iso.js';
import { DiaNoSePuedeGuardar } from './errores-de-dia.js';

const SABADO = 6;

export interface HorarioDelEnvio {
  fecha: string;
  /** Las horas cortas con que llega el día; nulas, día corriente. */
  horas: string | null;
  /** Alguien viene con «Así es nuestro sábado» sin horas fijadas. */
  dijoElSabado: boolean;
}

export interface LoQueSeAceptaDelHorario {
  rige: HorarioQueRige;
  puedeResponder: boolean;
  /** Al corregir, con lo que se anotó el día: eso no se vuelve a revisar. */
  guardado?: { horas: string | null; dijoElSabado: boolean } | undefined;
}

export const horarioCambiado = () =>
  new DiaNoSePuedeGuardar('horario_cambiado', 'El horario de ese día cambió. Vuelva a abrirlo.');

const soloLaOficina = () =>
  new DiaNoSePuedeGuardar(
    'horario_solo_la_oficina',
    'Si así es su horario, avise a la oficina. Mientras tanto, marque «Faltó material o lo mandó la empresa».',
  );

const iguales = (a: string | null, b: string | null) => (a === null || b === null ? a === b : Number(a) === Number(b));

/** Sin horario definido se pregunta, solo en sábado y a quien puede responder. */
function exigirRespuesta(envio: HorarioDelEnvio, { puedeResponder, guardado }: LoQueSeAceptaDelHorario): void {
  const responde = envio.horas !== null || (envio.dijoElSabado && !guardado?.dijoElSabado);
  if (!responde) return;
  if (envio.horas !== null && diaDeLaSemana(envio.fecha) !== SABADO) throw horarioCambiado();
  if (!puedeResponder) throw soloLaOficina();
}

const esElDelDia = ({ horas, dijoElSabado }: HorarioDelEnvio, { guardado }: LoQueSeAceptaDelHorario) =>
  guardado !== undefined && iguales(horas, guardado.horas) && (!dijoElSabado || guardado.dijoElSabado);

/** Con «todo el día» nadie puede decir que ese sábado se termina antes. */
const esElQueRige = ({ horas, dijoElSabado }: HorarioDelEnvio, rige: HorarioQueRige) =>
  iguales(horas, rige.modo === 'corto' ? rige.horas : null) && !(dijoElSabado && rige.modo === 'todo_el_dia');

/**
 * El horario con que se anota el día tiene que ser el que el servidor conoce: el que rige, o el que el día ya tenía.
 * @throws DiaNoSePuedeGuardar `horario_cambiado` u `horario_solo_la_oficina`.
 */
export function exigirElHorarioDelDia(envio: HorarioDelEnvio, acepta: LoQueSeAceptaDelHorario): void {
  if (esElDelDia(envio, acepta)) return;
  if (acepta.rige.modo === 'se_pregunta') return exigirRespuesta(envio, acepta);
  if (!esElQueRige(envio, acepta.rige)) throw horarioCambiado();
}
