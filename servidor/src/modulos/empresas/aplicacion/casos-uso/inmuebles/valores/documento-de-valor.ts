import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DependenciasDelAdjuntador,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { ValorDeInmuebleDto } from '../../../dto/valor-de-inmueble.dto.js';
import type { ConsultasValoresDeInmueble, RepositorioValoresDeInmueble } from '../../../puertos/valores-de-inmueble.js';
import type { RepositorioInmuebles } from '../../../puertos/repositorio-inmuebles.js';
import { inmuebleExistente, RECURSO_DE_INMUEBLES } from '../dependencias-de-inmuebles.js';

/** Lo que usan los casos de uso del documento de un valor. */
export interface DependenciasDeDocumentoDeValor extends DependenciasDelAdjuntador {
  inmuebles: RepositorioInmuebles;
  repositorio: RepositorioValoresDeInmueble;
  consultas: ConsultasValoresDeInmueble;
}

/** El valor y su inmueble; el valor no se edita, solo se le adjunta su documento (avalúo o recibo). */
export interface PedidoDeDocumentoDeValor {
  inmuebleId: string;
  valorId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** El documento del valor como destino: se comprueba que el inmueble se ve y que el valor es suyo. */
class DocumentoComoDestino implements DestinoDeDocumento<ValorDeInmuebleDto> {
  readonly recurso = RECURSO_DE_INMUEBLES;

  constructor(
    private readonly dependencias: DependenciasDeDocumentoDeValor,
    private readonly pedido: Pick<PedidoDeDocumentoDeValor, 'inmuebleId' | 'valorId'>,
  ) {}

  get registroId(): string {
    return this.pedido.valorId;
  }

  async cargar(bloqueando: boolean): Promise<string | null> {
    const { inmuebles, consultas, repositorio } = this.dependencias;
    await inmuebleExistente(inmuebles, this.pedido.inmuebleId);
    const valor = await consultas.obtener(this.pedido);
    return bloqueando ? repositorio.archivoBloqueando(valor.id) : valor.archivoId;
  }

  poner(archivoId: string): Promise<void> {
    return this.dependencias.repositorio.ponerArchivo(this.pedido.valorId, archivoId);
  }

  describir(): Record<string, unknown> {
    return { documento: 'valor', inmuebleId: this.pedido.inmuebleId };
  }

  resultado(): Promise<ValorDeInmuebleDto> {
    return this.dependencias.consultas.obtener(this.pedido);
  }
}

/** Guarda o reemplaza el documento (PDF o foto) de un valor del inmueble; el anterior se borra con rastro. */
export class SubirDocumentoDeValor {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeDocumentoDeValor) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si el inmueble o el valor no existen, o el operador no ve el inmueble.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { contenido, nombre, ...ids }: PedidoDeDocumentoDeValor): Promise<ValorDeInmuebleDto> {
    return this.adjuntador.adjuntar(operador, { contenido, nombre }, new DocumentoComoDestino(this.dependencias, ids));
  }
}

/** Abre el documento del valor; solo se llega a él por aquí, con el permiso de ver inmuebles. */
export class AbrirDocumentoDeValor {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeDocumentoDeValor,
      'unidadDeTrabajo' | 'inmuebles' | 'consultas' | 'documentos'
    >,
  ) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve; DocumentoAdjuntoInexistente si el valor no tiene documento. */
  ejecutar(operador: Operador, ids: { inmuebleId: string; valorId: string }): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, inmuebles, consultas, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inmuebleExistente(inmuebles, ids.inmuebleId);
      const valor = await consultas.obtener(ids);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: valor.archivoId,
        recurso: RECURSO_DE_INMUEBLES,
        nombre: 'documento-del-valor',
        descripcion: 'El documento del valor',
      });
    });
  }
}
