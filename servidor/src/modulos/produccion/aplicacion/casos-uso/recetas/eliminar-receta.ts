import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { articuloDe, ultimaPublicada } from '../../../dominio/receta.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';

export class EliminarReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * Elimina una receta que nunca se usó. Con lotes (o si otra se copió de ella) la base lo impide.
   * @throws RecursoNoEncontrado, RecursoEnUso.
   */
  ejecutar(operador: Operador, recetaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, inventario, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      const anterior = await consultas.obtener(recetaId);
      const marcada =
        receta.activa && receta.seHace === 'al_vender' && ultimaPublicada(await repositorio.versiones(recetaId));
      await repositorio.eliminar(recetaId);
      if (marcada) await inventario.marcarSiLlevaExistencia(operador, articuloDe(receta), true);
      await auditoria.registrar({ recurso: RECURSO_DE_RECETAS, registroId: recetaId, accion: 'eliminar', anterior });
    });
  }
}
