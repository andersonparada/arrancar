import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { DocumentoYaEnCartera } from '../../../dominio/errores.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import { DESTINO_PROPIO } from './destino-propio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentos;
}

/** Lo que trae el aviso `libro-de-ventas.documento_por_eliminar`. */
export interface AvisoDeEliminacion {
  /** El id del documento en Libro de ventas. */
  documentoId: string;
  destino: string;
}

/**
 * Responde al aviso `libro-de-ventas.documento_por_eliminar`. Lo que se registra en la cartera no se borra (sus tablas
 * no admiten `delete`, y la llave hacia Libro de ventas impediría borrar la fila del libro): un documento que ya está
 * aquí solo se anula. Es idempotente: sin documento aquí, no hace nada.
 */
export class EliminarPorAviso {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws DocumentoYaEnCartera si el documento ya está en la cartera. */
  ejecutar(operador: Operador, aviso: AvisoDeEliminacion): Promise<void> {
    if (aviso.destino !== DESTINO_PROPIO) return Promise.resolve();
    const { unidadDeTrabajo, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentos.buscarPorDocumentoDeLibro(aviso.documentoId, true);
      if (documento) throw new DocumentoYaEnCartera(etiquetaDe(documento));
    });
  }
}
