import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DuenoDeDocumento } from '../../../dominio/documento-de-respaldo.js';
import type { DocumentoDeRespaldoDto } from '../../dto/documento-de-respaldo.dto.js';
import type { DocumentosDeRespaldo } from '../../puertos/consultas-de-salidas.js';
import { RECURSO_DE_DOCUMENTOS, type DependenciasDeDocumentos } from './documentos-de-respaldo.js';

/** Cuál documento de cuál dueño (baja, compra, venta o traslado). */
export interface DocumentoPedido {
  dueno: DuenoDeDocumento;
  documentoId: string;
}

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDeArchivoDeDocumento extends DocumentoPedido {
  contenido: Buffer;
  nombre: string | null;
}

/**
 * El documento del dueño indicado, visible para el operador (la RLS lo limita a las fincas que ve).
 * @throws RecursoNoEncontrado si no existe, no se ve o es de otro dueño.
 */
async function documentoDelDueno(documentos: DocumentosDeRespaldo, pedido: DocumentoPedido, bloqueando = false) {
  const encontrado = await documentos.buscar(pedido.documentoId, bloqueando);
  const { dueno } = pedido;
  if (!encontrado || encontrado.dueno.tipo !== dueno.tipo || encontrado.dueno.id !== dueno.id)
    throw new RecursoNoEncontrado('El documento');
  return encontrado.documento;
}

/** El archivo del documento de respaldo como destino del adjuntador. */
class ArchivoComoDestino implements DestinoDeDocumento<DocumentoDeRespaldoDto> {
  readonly recurso = RECURSO_DE_DOCUMENTOS;
  private documento: DocumentoDeRespaldoDto | null = null;

  constructor(
    private readonly dependencias: DependenciasDeDocumentos,
    private readonly pedido: DocumentoPedido,
  ) {}

  get registroId(): string {
    return this.pedido.documentoId;
  }

  async cargar(bloqueando: boolean): Promise<string | null> {
    this.documento = await documentoDelDueno(this.dependencias.documentos, this.pedido, bloqueando);
    return this.documento.archivoId;
  }

  async poner(archivoId: string): Promise<void> {
    await this.dependencias.documentos.ponerArchivo(this.pedido.documentoId, archivoId);
  }

  describir(): Record<string, unknown> {
    const { clase, numero } = this.documento ?? { clase: null, numero: null };
    return { clase, numero, dueno: this.pedido.dueno };
  }

  async resultado(): Promise<DocumentoDeRespaldoDto> {
    return documentoDelDueno(this.dependencias.documentos, this.pedido);
  }
}

/** Guarda o reemplaza el archivo (PDF o foto) de un documento de respaldo; el anterior se borra y la auditoría `adjuntar` lo anota. */
export class SubirArchivoDeDocumento {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeDocumentos) {
    this.adjuntador = new AdjuntadorDeDocumento({ ...dependencias, documentos: dependencias.archivos });
  }

  /**
   * @throws RecursoNoEncontrado si el documento no existe, no se ve o no es de ese dueño.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { contenido, nombre, ...documento }: PedidoDeArchivoDeDocumento) {
    const destino = new ArchivoComoDestino(this.dependencias, documento);
    return this.adjuntador.adjuntar(operador, { contenido, nombre }, destino);
  }
}

/** Abre el archivo de un documento de respaldo; solo se llega a él por la ruta de su dueño, con el `ver` del dueño. */
export class AbrirArchivoDeDocumento {
  constructor(private readonly dependencias: DependenciasDeDocumentos) {}

  /** @throws RecursoNoEncontrado si no se ve o es de otro dueño; DocumentoAdjuntoInexistente si aún no tiene archivo. */
  ejecutar(operador: Operador, pedido: DocumentoPedido): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, documentos, archivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentoDelDueno(documentos, pedido);
      return abrirDocumentoAdjunto(archivos, {
        archivoId: documento.archivoId,
        recurso: RECURSO_DE_DOCUMENTOS,
        nombre: `${documento.clase.replaceAll('_', '-')}-${pedido.documentoId.slice(0, 8)}`,
        descripcion: 'El archivo del documento',
      });
    });
  }
}
