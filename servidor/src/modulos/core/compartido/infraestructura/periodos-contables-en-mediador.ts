import '../../contratos/contabilidad.contratos.js';
import { mediador } from '../../mediador/contexto.js';
import type { EstadoContableDeLaFecha, PeriodosContables } from '../aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../aplicacion/operador.js';

const ABIERTA: EstadoContableDeLaFecha = { abierta: true, primerDiaAbierto: null, definitiva: false };

/**
 * Pregunta a Contabilidad por el mediador (`preguntarATodos`): quien pregunta no la conoce. La respuesta corre en la
 * transacción de quien pregunta. Si alguien dice que la fecha no está abierta, no lo está.
 */
export class PeriodosContablesEnMediador implements PeriodosContables {
  async estadoDe(operador: Operador, fecha: string): Promise<EstadoContableDeLaFecha> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.estado_de_la_fecha', { fecha });
    const cerrada = respuestas.find(({ respuesta }) => !respuesta.abierta);
    return (cerrada ?? respuestas[0])?.respuesta ?? ABIERTA;
  }
}
