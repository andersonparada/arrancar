import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { sobreLoPropio } from '../aplicacion/casos-uso/ajustes/sobre-lo-propio.js';
import { politicaDeAjustes } from './ajustes.js';

/**
 * Si quien entra puede aprobar lo que él mismo registre (la empresa lo permite o es el dueño), para que la pantalla
 * le ofrezca hacerlo en vez de pedirle a otra persona.
 */
export async function valoresDeSesionDeAjustes(contexto: ContextoEmpresa): Promise<Record<string, unknown>> {
  const { permitido } = await sobreLoPropio(politicaDeAjustes(), contexto, contexto.usuarioId);
  return permitido ? { 'inventarios.ajustes.puede_aprobar_lo_propio': true } : {};
}
