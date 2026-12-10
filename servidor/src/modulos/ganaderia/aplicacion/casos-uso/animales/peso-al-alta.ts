import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { Pesaje } from '../../../dominio/pesaje.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

/**
 * Si el alta trae el peso del día, lo guarda como el primer pesaje del animal (método `estimado` si no se dice otro).
 * Devuelve el peso para el evento del alta. Corre dentro de la unidad de trabajo del alta.
 * @throws PesajeInvalido si el peso no es mayor que cero.
 */
export async function registrarPesoAlAlta(
  { pesajes }: Pick<DependenciasDeAnimales, 'pesajes'>,
  { operador, animal, solicitud }: { operador: Operador; animal: Animal; solicitud: SolicitudDeAltaDeAnimal },
): Promise<string | null> {
  const pesoKg = solicitud.pesoAlAltaKg ?? null;
  if (pesoKg === null) return null;
  const { id, fechaDeAlta: fecha } = animal.instantanea();
  const metodo = solicitud.metodoDelPesoAlAlta ?? 'estimado';
  const datos = { fecha, pesoKg, metodo, condicionCorporal: null, jornadaId: null, claveDeCaptura: null };
  await pesajes.agregar(Pesaje.registrar(Identificador.desde(operador.empresaId), id.valor, datos));
  return pesoKg;
}
