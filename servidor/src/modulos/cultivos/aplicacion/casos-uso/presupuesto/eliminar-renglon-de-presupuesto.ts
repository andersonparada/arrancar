import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  cicloAbiertoParaPresupuesto,
  renglonDelCiclo,
  type DependenciasDePresupuesto,
} from './dependencias-de-presupuesto.js';

export class EliminarRenglonDePresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuesto) {}

  /**
   * Quita un renglón del presupuesto (queda en la auditoría de los ciclos con cómo estaba).
   * @throws RecursoNoEncontrado si el ciclo o el renglón no existen o el operador no los ve.
   * @throws CicloNoAbierto si el ciclo está cerrado o anulado.
   */
  ejecutar(operador: Operador, entrada: { cicloId: string; renglonId: string }): Promise<void> {
    const { unidadDeTrabajo, ciclos, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cicloAbiertoParaPresupuesto(ciclos, entrada.cicloId);
      await renglonDelCiclo(repositorio, entrada);
      const anterior = await consultas.obtener(entrada.renglonId);
      await repositorio.eliminar(Identificador.desde(entrada.renglonId));
      await auditoria.registrar({
        recurso: 'cultivos.ciclos',
        registroId: entrada.cicloId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
