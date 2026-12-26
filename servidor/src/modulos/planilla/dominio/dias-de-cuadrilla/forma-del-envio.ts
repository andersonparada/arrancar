import { diaDeLaSemana } from '../../../core/calendario/dominio/fecha-iso.js';
import type { DiaPorAnotar, TarjetaEscrita } from './datos-del-dia.js';
import { diaInvalido } from './errores-de-dia.js';

const SABADO = 6;

const repetidos = (lista: string[]) => new Set(lista).size !== lista.length;

function exigirSuGente({ renglones }: TarjetaEscrita, presentes: Set<string>): void {
  if (renglones.length === 0) throw diaInvalido('Cada labor lleva al menos una persona.');
  if (repetidos(renglones.map(({ persona }) => persona))) {
    throw diaInvalido('Una persona está dos veces en la misma labor.');
  }
  if (renglones.some(({ persona }) => !presentes.has(persona))) {
    throw diaInvalido('En las labores solo va quien está presente.');
  }
}

function exigirSuTotal({ renglones, modoDeCantidad, totalDelGrupo, cadaUnoEnLoSuyo }: TarjetaEscrita): void {
  if (modoDeCantidad !== 'total_del_grupo') {
    if (totalDelGrupo !== null) throw diaInvalido('El total del grupo va con «Total del grupo».');
    return;
  }
  if (cadaUnoEnLoSuyo || renglones.some(({ cantidad }) => cantidad !== null)) {
    throw diaInvalido('Con «Total del grupo» no se escribe la cantidad de cada persona.');
  }
}

/** Cada quien llega con su ficha o como persona nueva, y la nueva solo si vino. */
function exigirFichaOPersonaNueva({ personas }: DiaPorAnotar): void {
  for (const { trabajadorId, personaNueva, situacion } of personas) {
    if ((trabajadorId === undefined) === (personaNueva === undefined)) {
      throw diaInvalido('De cada persona se dice quién es: con su ficha o como persona nueva.');
    }
    if (personaNueva !== undefined && situacion !== 'presente') {
      throw diaInvalido('Solo se da de alta a quien vino.');
    }
  }
}

/** «Vino unas horas» ya dice cuánto trabajó: no va con «Medio día» ni con horas de más, y solo de quien vino. */
function exigirUnasHorasSolas({ personas }: DiaPorAnotar): void {
  for (const { horas, situacion, medioDia, horasExtra } of personas) {
    if (horas === null) continue;
    if (situacion !== 'presente' || medioDia || horasExtra !== null) {
      throw diaInvalido('«Vino unas horas» va solo: sin «Medio día» ni horas extra, y de quien vino.');
    }
  }
}

/** Sin horario corto, la jornada normal corta solo se ofrece en sábado. */
function exigirSabadoSiEsSuHorario({ fecha, personas, horasDelDiaCorto }: DiaPorAnotar): void {
  if (horasDelDiaCorto || diaDeLaSemana(fecha) === SABADO) return;
  if (personas.some((p) => p.causaDelDiaIncompleto === 'horario_normal')) {
    throw diaInvalido('«Así es nuestro sábado» solo va en un día sábado.');
  }
}

function exigirPersonas({ nadieTrabajo, personas, tarjetas }: DiaPorAnotar, presentes: Set<string>): void {
  const conFicha = personas.flatMap(({ trabajadorId }) => trabajadorId ?? []);
  if (repetidos(personas.map(({ ref }) => ref)) || repetidos(conFicha)) {
    throw diaInvalido('Una persona está dos veces en el día.');
  }
  if (nadieTrabajo && (presentes.size > 0 || tarjetas.length > 0)) {
    throw diaInvalido('Marcó que nadie trabajó: quite a los presentes y las labores.');
  }
  if (!nadieTrabajo && personas.length === 0) throw diaInvalido('Anote quién vino, o marque que nadie trabajó.');
}

/**
 * Lo que se revisa sin leer la base: que cada persona esté una vez y que las tarjetas señalen a quienes vinieron.
 * @throws DiaNoSePuedeGuardar
 */
export function exigirEnvioCoherente(dia: DiaPorAnotar): void {
  exigirFichaOPersonaNueva(dia);
  exigirUnasHorasSolas(dia);
  exigirSabadoSiEsSuHorario(dia);
  const presentes = new Set(dia.personas.filter((p) => p.situacion === 'presente').map(({ ref }) => ref));
  exigirPersonas(dia, presentes);
  if (dia.tarjetas.reduce((n, t) => n + t.renglones.length, 0) > 400) {
    throw diaInvalido('Un día admite hasta 400 anotaciones de persona y labor.');
  }
  for (const tarjeta of dia.tarjetas) {
    exigirSuGente(tarjeta, presentes);
    exigirSuTotal(tarjeta);
  }
}
