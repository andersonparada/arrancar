import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { DocumentoYaEnCartera } from '../../../dominio/errores.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import { DESTINO_PROPIO } from '../../apoyo/avisos/destino-propio.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
}

/** Lo que trae el aviso `libro-de-ventas.documento_por_eliminar`. */
export interface AvisoDeEliminacion {
  /** El id del documento en Libro de ventas. */
  documentoId: string;
  destino: string | null;
}

/**
 * Responde al aviso `libro-de-ventas.documento_por_eliminar`. Lo que se registra en la cartera no se borra (sus tablas
 * no admiten `delete`, y la llave hacia Libro de ventas impediría borrar la fila del libro): un documento que ya está
 * aquí solo se anula. Es idempotente: sin documento aquí, no hace nada.
 */
export class EliminarPorAviso extends CasoDeUsoConFuncion<AvisoDeEliminacion, void> {
  readonly requisito = exento('Atiende el aviso del dueño del dato: debe funcionar con las funciones apagadas (S-21)');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws DocumentoYaEnCartera si el documento ya está en la cartera. */
  protected async correr(operador: Operador, aviso: AvisoDeEliminacion): Promise<void> {
    if (aviso.destino !== DESTINO_PROPIO) return Promise.resolve();
    const { documentos } = this.dependencias;
    const documento = await documentos.buscarPorDocumentoDeLibro(aviso.documentoId, true);
    if (documento) throw new DocumentoYaEnCartera(etiquetaDe(documento));
  }
}
