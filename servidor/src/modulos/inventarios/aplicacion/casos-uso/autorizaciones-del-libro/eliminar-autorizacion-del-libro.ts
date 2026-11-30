import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  autorizacionDelLibroExistente,
  type DependenciasDeAutorizacionesDelLibro,
} from './dependencias-de-autorizaciones-del-libro.js';

export class EliminarAutorizacionDelLibro {
  constructor(private readonly dependencias: DependenciasDeAutorizacionesDelLibro) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si otros datos lo usan (la base de datos lo impide).
   */
  ejecutar(operador: Operador, autorizacionDelLibroId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const autorizacionDelLibro = await autorizacionDelLibroExistente(repositorio, autorizacionDelLibroId);
      const anterior = await consultas.obtener(autorizacionDelLibroId);
      await repositorio.eliminar(autorizacionDelLibro);
      await auditoria.registrar({
        recurso: 'inventarios.autorizaciones-del-libro',
        registroId: autorizacionDelLibroId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
