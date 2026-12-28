import type { Sexo } from './datos-del-animal.js';
import { EspecieSinReproduccion, EventoSoloParaHembras } from './errores-de-reproduccion.js';
import { AnimalDadoDeBaja } from './errores-de-lotes.js';
import {
  CATALOGO_DE_ESPECIES,
  MENSAJE_DE_REPRODUCCION_PENDIENTE,
  reproduccionPendiente,
  type Especie,
} from './especies.js';
import { exigirDentroDeLaVida } from './vida-del-animal.js';

/** Lo que el dominio revisa del animal antes de un evento de reproducción. */
export interface AnimalParaReproduccion {
  sexo: Sexo;
  especie: Especie;
  estado: 'en_hato' | 'dado_de_baja';
  fechaDeAlta: string;
}

function exigirReproduccionDeLaEspecie(especie: Especie): void {
  if (reproduccionPendiente(especie)) throw new EspecieSinReproduccion(MENSAJE_DE_REPRODUCCION_PENDIENTE);
  if (!CATALOGO_DE_ESPECIES[especie].seReproduce)
    throw new EspecieSinReproduccion('El sistema no lleva la reproducción de esta especie.');
}

/**
 * El servicio, el diagnóstico, el parto y el secado son de una hembra que sigue en el hato, de una especie cuya
 * reproducción lleva el sistema, y no caen antes de su alta (`diseno-ganaderia.md` §6.4).
 * @throws EventoSoloParaHembras si es macho.
 * @throws EspecieSinReproduccion si la especie no se reproduce en el sistema.
 * @throws AnimalDadoDeBaja si ya salió del hato.
 * @throws EventoFueraDeLaVida si la fecha es anterior al alta.
 */
export function exigirHembraQueSeReproduce(
  animal: AnimalParaReproduccion,
  evento: { fecha: string; nombre: string },
): void {
  if (animal.sexo !== 'hembra') throw new EventoSoloParaHembras(`${evento.nombre} es solo para hembras.`);
  exigirReproduccionDeLaEspecie(animal.especie);
  if (animal.estado !== 'en_hato') throw new AnimalDadoDeBaja('El animal ya salió del hato.');
  exigirDentroDeLaVida(evento.fecha, animal, evento.nombre);
}
