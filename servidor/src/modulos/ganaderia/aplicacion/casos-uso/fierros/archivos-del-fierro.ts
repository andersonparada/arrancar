import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  DocumentoAdjuntoInexistente,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArchivoDeFierro, Fierro } from '../../../dominio/fierro.js';
import type { FierroDto } from '../../dto/fierro.dto.js';
import { fierroExistente, RECURSO_DE_FIERROS, type DependenciasDeFierros } from './dependencias-de-fierros.js';

const NOMBRES: Record<ArchivoDeFierro, { nombre: string; descripcion: string }> = {
  imagen: { nombre: 'imagen-del-fierro', descripcion: 'La imagen del fierro' },
  documento: { nombre: 'documento-del-fierro', descripcion: 'El documento del registro del fierro' },
};

/** Cuál archivo de cuál fierro. */
export interface ArchivoPedido {
  fierroId: string;
  cual: ArchivoDeFierro;
}

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDeArchivoDeFierro extends ArchivoPedido {
  contenido: Buffer;
  nombre: string | null;
}

/** La imagen o el documento del fierro como destino del adjuntador. */
class ArchivoComoDestino implements DestinoDeDocumento<FierroDto> {
  readonly recurso = RECURSO_DE_FIERROS;
  private fierro: Fierro | null = null;

  constructor(
    private readonly dependencias: DependenciasDeFierros,
    private readonly pedido: ArchivoPedido,
  ) {}

  get registroId(): string {
    return this.pedido.fierroId;
  }

  async cargar(bloqueando: boolean): Promise<string | null> {
    this.fierro = await fierroExistente(this.dependencias.repositorio, this.pedido.fierroId, bloqueando);
    return this.fierro.archivoDe(this.pedido.cual);
  }

  async poner(archivoId: string): Promise<void> {
    if (!this.fierro) throw new Error('Se puso el archivo antes de leer el fierro.');
    this.fierro.ponerArchivo(this.pedido.cual, archivoId);
    await this.dependencias.repositorio.guardar(this.fierro);
  }

  describir(): Record<string, unknown> {
    return { documento: this.pedido.cual };
  }

  resultado(): Promise<FierroDto> {
    return this.dependencias.consultas.obtener(this.pedido.fierroId);
  }
}

/** Guarda o reemplaza la imagen o el documento del registro del fierro; el anterior se borra y la auditoría `adjuntar` lo anota. */
export class SubirArchivoDeFierro {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeFierros) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si el fierro no existe o no es de la empresa.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { contenido, nombre, ...destino }: PedidoDeArchivoDeFierro): Promise<FierroDto> {
    return this.adjuntador.adjuntar(
      operador,
      { contenido, nombre },
      new ArchivoComoDestino(this.dependencias, destino),
    );
  }
}

/** Abre la imagen o el documento de un fierro; solo se llega a ellos por aquí, con `fierros.ver`. */
export class AbrirArchivoDeFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /** @throws RecursoNoEncontrado si no existe; DocumentoAdjuntoInexistente si aún no tiene ese archivo. */
  ejecutar(operador: Operador, datos: ArchivoPedido): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, repositorio, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fierro = await fierroExistente(repositorio, datos.fierroId);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: fierro.archivoDe(datos.cual),
        recurso: RECURSO_DE_FIERROS,
        ...NOMBRES[datos.cual],
      });
    });
  }
}

/** Quita la imagen o el documento de un fierro: borra el archivo y deja en la auditoría `quitar` el fierro como estaba. */
export class QuitarArchivoDeFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /**
   * @throws RecursoNoEncontrado si el fierro no existe o no es de la empresa.
   * @throws DocumentoAdjuntoInexistente si no tenía ese archivo.
   */
  ejecutar(operador: Operador, datos: ArchivoPedido): Promise<FierroDto> {
    const { unidadDeTrabajo, repositorio, consultas, documentos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fierro = await fierroExistente(repositorio, datos.fierroId, true);
      const archivoId = fierro.archivoDe(datos.cual);
      if (!archivoId) throw new DocumentoAdjuntoInexistente(NOMBRES[datos.cual].descripcion);
      const anterior = await consultas.obtener(datos.fierroId);
      fierro.ponerArchivo(datos.cual, null);
      await repositorio.guardar(fierro);
      await documentos.eliminar(archivoId, RECURSO_DE_FIERROS);
      await auditoria.registrar({
        recurso: RECURSO_DE_FIERROS,
        registroId: datos.fierroId,
        accion: 'quitar',
        anterior: { ...anterior, quitado: datos.cual },
      });
      return consultas.obtener(datos.fierroId);
    });
  }
}
