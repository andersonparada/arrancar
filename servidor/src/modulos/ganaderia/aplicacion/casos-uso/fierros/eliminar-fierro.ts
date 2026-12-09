import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fierroExistente, type DependenciasDeFierros } from './dependencias-de-fierros.js';

export class EliminarFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si algo lo usa (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, fierroId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fierro = await fierroExistente(repositorio, fierroId);
      const anterior = await consultas.obtener(fierroId);
      await repositorio.eliminar(fierro);
      await auditoria.registrar({
        recurso: 'ganaderia.fierros',
        registroId: fierroId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
