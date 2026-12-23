import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { FechaDeInicioContable, InicioDeLaContabilidad } from '../aplicacion/puertos/fecha-de-inicio-contable.js';

/**
 * Pregunta a Contabilidad por el mediador (`preguntarATodos`): este módulo no la conoce. Sin Contabilidad activa no hay
 * respuesta y no hay inicio contable que comparar.
 */
export class FechaDeInicioContableEnMediador implements FechaDeInicioContable {
  async obtener(operador: Operador): Promise<InicioDeLaContabilidad | null> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.fecha_de_inicio', {});
    const inicio = respuestas.find(({ respuesta }) => respuesta !== null)?.respuesta;
    if (!inicio) return null;
    const { fecha, aperturaArmadaEn } = inicio;
    return { fecha, aperturaArmadaEn: aperturaArmadaEn ? new Date(aperturaArmadaEn) : null };
  }
}
