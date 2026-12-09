import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FormacionDePlantacionVigente } from '../../../dominio/errores-de-ciclos.js';
import { CicloConCiclosLigados, CicloConMovimientos, CicloNoPlanificado } from '../../../dominio/errores-de-labores.js';
import type { ResultadoDeEliminarSinHistoria } from '../../puertos/repositorio-ciclos.js';
import { cicloExistente, type DependenciasDeCiclos } from './dependencias-de-ciclos.js';

/** Traduce lo que respondió la función de la base al error de negocio que corresponde. */
function exigirEliminado(resultado: ResultadoDeEliminarSinHistoria): void {
  if (resultado === 'ok') return;
  if (resultado === 'formacion_vigente') throw new FormacionDePlantacionVigente();
  if (resultado === 'no_planificado') throw new CicloNoPlanificado();
  if (resultado === 'con_ciclos_ligados') throw new CicloConCiclosLigados();
  if (resultado === 'con_movimientos') throw new CicloConMovimientos('eliminar');
  throw new RecursoNoEncontrado('El ciclo');
}

export class EliminarCiclo {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Elimina un ciclo planificado y sin nada registrado (ni costos, ni labores, ni presupuesto con monto), con sus
   * parcelas. Deja en la auditoría el ciclo como estaba, en la misma transacción.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws FormacionDePlantacionVigente si es el ciclo de formación de una plantación en formación (se elimina la plantación).
   * @throws CicloNoPlanificado si ya empezó, se cerró o se anuló.
   * @throws CicloConMovimientos si tiene labores, costos o un presupuesto con monto.
   * @throws CicloConCiclosLigados si otros ciclos son asociados o divididos de él.
   */
  ejecutar(operador: Operador, cicloId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(repositorio, cicloId);
      const anterior = await consultas.obtener(cicloId);
      exigirEliminado(await repositorio.eliminarSinHistoria(ciclo.id));
      await auditoria.registrar({ recurso: 'cultivos.ciclos', registroId: cicloId, accion: 'eliminar', anterior });
    });
  }
}
