import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fierroExistente, RECURSO_DE_FIERROS, type DependenciasDeFierros } from './dependencias-de-fierros.js';

export class EliminarFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /**
   * Queda en la auditoría con cómo estaba; su imagen y su documento, si los tiene, se borran con él.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si algo lo usa (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, fierroId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fierro = await fierroExistente(repositorio, fierroId);
      const anterior = await consultas.obtener(fierroId);
      await repositorio.eliminar(fierro);
      for (const cual of ['imagen', 'documento'] as const) {
        const archivoId = fierro.archivoDe(cual);
        if (archivoId) await documentos.eliminar(archivoId, RECURSO_DE_FIERROS);
      }
      await auditoria.registrar({
        recurso: RECURSO_DE_FIERROS,
        registroId: fierroId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
