import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { razaExistente, type DependenciasDeRazas } from './dependencias-de-razas.js';

export class EliminarRaza {
  constructor(private readonly dependencias: DependenciasDeRazas) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si algo lo usa (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, razaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const raza = await razaExistente(repositorio, razaId);
      const anterior = await consultas.obtener(razaId);
      await repositorio.eliminar(raza);
      // Aunque borre la última de la especie, su lista sugerida no vuelve.
      await repositorio.marcarSembradas([raza.instantanea().especie]);
      await auditoria.registrar({
        recurso: 'ganaderia.razas',
        registroId: razaId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
