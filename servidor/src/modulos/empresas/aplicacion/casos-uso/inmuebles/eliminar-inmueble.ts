import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  borrarArchivosDelInmueble,
  inmuebleExistenteBloqueando,
  inmuebleParaAuditar,
  type DependenciasDeInmuebles,
} from './dependencias-de-inmuebles.js';

export class EliminarInmueble {
  constructor(private readonly dependencias: DependenciasDeInmuebles) {}

  /**
   * Queda en la auditoría el inmueble como estaba, con sus valores; su escritura y los documentos de sus valores se borran.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws InmuebleEnUso si Parcelas o Activos fijos lo usan (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, inmuebleId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inmueble = await inmuebleExistenteBloqueando(repositorio, inmuebleId);
      const anterior = await inmuebleParaAuditar(this.dependencias, inmuebleId);
      await repositorio.eliminar(inmueble);
      await borrarArchivosDelInmueble(documentos, anterior);
      await auditoria.registrar({
        recurso: 'empresas.inmuebles',
        registroId: inmuebleId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
