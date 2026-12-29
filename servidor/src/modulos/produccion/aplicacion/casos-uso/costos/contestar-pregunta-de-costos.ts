import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PreguntaYaContestada } from '../../../dominio/errores-de-costos.js';
import type { DependenciasDeLaPregunta } from './consultar-pregunta-de-costos.js';

/**
 * La primera respuesta a «¿Quiere sumar los sueldos y el gas al costo?». Los cambios posteriores los hace soporte en
 * Configuración, con su motivo.
 */
export class ContestarPreguntaDeCostos {
  constructor(private readonly dependencias: DependenciasDeLaPregunta) {}

  /** @throws PreguntaYaContestada si ya hay respuesta o no hay contabilidad que la use. */
  ejecutar(operador: Operador, { incluir }: { incluir: boolean }): Promise<void> {
    const { unidadDeTrabajo, pregunta } = this.dependencias;
    // Solo empresa, cuenta y usuario: es el contexto con el que la configuración guarda y audita en la misma transacción.
    const { cuentaId, empresaId, usuarioId } = operador;
    return unidadDeTrabajo.ejecutar({ cuentaId, empresaId, usuarioId }, async () => {
      await pregunta.bloquear(operador);
      const seCumple = (await pregunta.llevaContabilidad(operador)) && !(await pregunta.contestada(operador));
      if (!seCumple) throw new PreguntaYaContestada();
      await pregunta.guardar(operador, incluir);
    });
  }
}
