import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlantacionConMovimientos } from '../../../dominio/errores-de-labores.js';
import type { ResultadoDeEliminarSinHistoria } from '../../puertos/repositorio-ciclos.js';
import { plantacionExistente, type DependenciasDePlantaciones } from './dependencias-de-plantaciones.js';

function exigirEliminada(resultado: ResultadoDeEliminarSinHistoria): void {
  if (resultado === 'ok') return;
  if (resultado === 'no_encontrado') throw new RecursoNoEncontrado('La plantación');
  throw new PlantacionConMovimientos();
}

export class EliminarPlantacion {
  constructor(private readonly dependencias: DependenciasDePlantaciones) {}

  /**
   * Elimina una plantación que sigue en formación y sin nada registrado, con su ciclo de formación y sus parcelas.
   * Deja en la auditoría la plantación como estaba, en la misma transacción.
   * @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve.
   * @throws PlantacionConMovimientos si ya salió de formación o su ciclo tiene labores o costos.
   */
  ejecutar(operador: Operador, plantacionId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const plantacion = await plantacionExistente(repositorio, plantacionId);
      const anterior = await consultas.obtener(plantacionId);
      exigirEliminada(await repositorio.eliminarSinHistoria(plantacion.id));
      await auditoria.registrar({
        recurso: 'cultivos.plantaciones',
        registroId: plantacionId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
