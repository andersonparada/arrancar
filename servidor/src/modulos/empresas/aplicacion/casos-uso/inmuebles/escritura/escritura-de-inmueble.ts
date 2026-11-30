import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DependenciasDelAdjuntador,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../../core/compartido/dominio/identificador.js';
import type { Inmueble, InmuebleId } from '../../../../dominio/inmueble.js';
import type { InmuebleDto } from '../../../dto/inmueble.dto.js';
import type { ConsultasInmuebles } from '../../../puertos/consultas-inmuebles.js';
import type { RepositorioInmuebles } from '../../../puertos/repositorio-inmuebles.js';
import { RECURSO_DE_INMUEBLES } from '../dependencias-de-inmuebles.js';

/** Lo que usan los casos de uso de la escritura del inmueble. */
export interface DependenciasDeEscritura extends DependenciasDelAdjuntador {
  repositorio: RepositorioInmuebles;
  consultas: Pick<ConsultasInmuebles, 'obtener'>;
}

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDeEscritura {
  inmuebleId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** La escritura del inmueble como destino del documento: se lee el inmueble, se le pone el archivo y se guarda. */
class EscrituraComoDestino implements DestinoDeDocumento<InmuebleDto> {
  readonly recurso = RECURSO_DE_INMUEBLES;
  private inmueble: Inmueble | null = null;

  constructor(
    private readonly dependencias: DependenciasDeEscritura,
    readonly registroId: string,
  ) {}

  async cargar(bloqueando: boolean): Promise<string | null> {
    const { repositorio } = this.dependencias;
    const id = Identificador.desde(this.registroId) as InmuebleId;
    const inmueble = bloqueando ? await repositorio.buscarBloqueando(id) : await repositorio.buscar(id);
    if (!inmueble) throw new RecursoNoEncontrado('El inmueble');
    this.inmueble = inmueble;
    return inmueble.instantanea().escrituraArchivoId;
  }

  async poner(archivoId: string): Promise<void> {
    if (!this.inmueble) throw new Error('Se puso la escritura antes de leer el inmueble.');
    this.inmueble.adjuntarEscritura(archivoId);
    await this.dependencias.repositorio.guardar(this.inmueble);
  }

  describir(): Record<string, unknown> {
    return { documento: 'escritura' };
  }

  resultado(): Promise<InmuebleDto> {
    return this.dependencias.consultas.obtener(this.registroId);
  }
}

/**
 * Guarda o reemplaza la escritura del inmueble (PDF o foto). Si ya había una, se borra y la auditoría `adjuntar` deja
 * constancia de que la había.
 */
export class SubirEscrituraDeInmueble {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeEscritura) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si el inmueble no existe o el operador no lo ve.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { inmuebleId, contenido, nombre }: PedidoDeEscritura): Promise<InmuebleDto> {
    return this.adjuntador.adjuntar(
      operador,
      { contenido, nombre },
      new EscrituraComoDestino(this.dependencias, inmuebleId),
    );
  }
}

/** Abre la escritura del inmueble; solo se llega a ella por aquí, con el permiso de ver inmuebles. */
export class AbrirEscrituraDeInmueble {
  constructor(
    private readonly dependencias: Pick<DependenciasDeEscritura, 'unidadDeTrabajo' | 'consultas' | 'documentos'>,
  ) {}

  /** @throws RecursoNoEncontrado si el inmueble no existe o no se ve; DocumentoAdjuntoInexistente si aún no tiene escritura. */
  ejecutar(operador: Operador, inmuebleId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, consultas, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inmueble = await consultas.obtener(inmuebleId);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: inmueble.escrituraArchivoId,
        recurso: RECURSO_DE_INMUEBLES,
        nombre: 'escritura-del-inmueble',
        descripcion: 'La escritura del inmueble',
      });
    });
  }
}
