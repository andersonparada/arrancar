import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Animal } from '../../../dominio/animal.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirHembraQueSeReproduce } from '../../../dominio/hembra-que-se-reproduce.js';
import { JornadaCerrada, JornadaInvalida } from '../../../dominio/jornada.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { jornadaExistente } from '../jornadas/dependencias-de-jornadas.js';
import type { DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';

type ParaPreparar = Pick<DependenciasDeReproduccion, 'animales' | 'jornadas' | 'reloj'>;

/** Lo que dice el evento que se va a registrar. */
export interface EventoDeHembra {
  hembraId: string;
  fecha: string;
  jornadaId: string | null;
  /** Cómo se nombra al evento en los mensajes («El servicio»). */
  nombre: string;
}

/**
 * Revisa lo común a un servicio, un diagnóstico, un parto o un secado: la hembra se ve y es apta (hembra, del hato, de
 * una especie que se reproduce), la fecha no es futura ni cae fuera de su vida y la jornada, si la hay, está abierta y
 * es de su finca. Devuelve la hembra leída por su repositorio.
 * @throws RecursoNoEncontrado si la hembra o la jornada no existen o el operador no las ve.
 * @throws FechaFutura, EventoFueraDeLaVida, EventoSoloParaHembras, EspecieSinReproduccion o AnimalDadoDeBaja.
 * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el evento.
 */
export async function prepararEventoDeHembra(
  dependencias: ParaPreparar,
  operador: Operador,
  evento: EventoDeHembra,
): Promise<Animal> {
  const hembra = await animalExistente(dependencias.animales, evento.hembraId);
  exigirFechaNoFutura(evento.fecha, await dependencias.reloj.hoy(operador), `Fecha de ${evento.nombre.toLowerCase()}`);
  exigirHembraQueSeReproduce(hembra.instantanea(), evento);
  if (evento.jornadaId !== null) await exigirJornadaAbierta(dependencias, hembra, evento.jornadaId);
  return hembra;
}

async function exigirJornadaAbierta(dependencias: ParaPreparar, hembra: Animal, jornadaId: string): Promise<void> {
  const jornada = (await jornadaExistente(dependencias.jornadas, jornadaId)).instantanea();
  if (jornada.cerrada) throw new JornadaCerrada('La jornada está cerrada: no admite más eventos.');
  if (jornada.localidadId !== hembra.instantanea().localidadId)
    throw new JornadaInvalida('El animal está en otra finca que la jornada.');
}

/** Lo que se sabe de un evento ya guardado con la misma clave de captura. */
export interface GuardadoParaReintento {
  id: string;
  registradoPor: string | null;
  coincide: boolean;
}

/**
 * El id del evento que ya creó la clave de captura, si quien lo registró y el contenido son los mismos; `null` si la
 * clave es nueva.
 * @throws ClaveDeCapturaReutilizada si la clave ya creó algo distinto o de otra persona.
 */
export function idDelReintento(guardado: GuardadoParaReintento | null, operadorId: string): string | null {
  if (guardado === null) return null;
  if (guardado.registradoPor !== operadorId || !guardado.coincide) throw new ClaveDeCapturaReutilizada();
  return guardado.id;
}
