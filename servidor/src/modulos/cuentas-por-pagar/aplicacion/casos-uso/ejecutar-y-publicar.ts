import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  publicadorEventos: PublicadorEventos;
}

/** Lo que se hace y qué eventos salen de ello. */
export interface TrabajoConEventos<Resultado> {
  trabajo: () => Promise<Resultado>;
  eventos: (resultado: Resultado) => readonly EventoDominio[];
}

/**
 * Hace el trabajo y publica sus eventos **dentro de la misma transacción**: así quedan en el registro de eventos y
 * Contabilidad los contabiliza ahí mismo (si algo falla, se deshace todo).
 */
export function ejecutarYPublicar<Resultado>(
  { unidadDeTrabajo, publicadorEventos }: Dependencias,
  operador: Operador,
  { trabajo, eventos }: TrabajoConEventos<Resultado>,
): Promise<Resultado> {
  return unidadDeTrabajo.ejecutar(operador, async () => {
    const resultado = await trabajo();
    await publicadorEventos.publicar(eventos(resultado));
    return resultado;
  });
}
