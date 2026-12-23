import type { Readable } from 'node:stream';
import type { Auditoria } from './auditoria.js';
import type { DocumentoGuardado, DocumentosProtegidos } from './documentos-protegidos.js';
import { RecursoNoEncontrado } from './errores.js';
import type { Operador } from './operador.js';
import type { UnidadDeTrabajo } from './unidad-de-trabajo.js';

/** El registro todavía no tiene el documento que se pidió abrir. */
export class DocumentoAdjuntoInexistente extends RecursoNoEncontrado {
  override readonly codigo = 'documento_adjunto_inexistente';
}

/** El archivo listo para servirse, con un nombre armado por el servidor (nunca el que trajo el usuario). */
export interface DocumentoAdjuntoAbierto {
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  contenido: Readable;
}

/** El registro que recibe un documento: lo que el adjuntador necesita saber de él, sin conocer su tabla. */
export interface DestinoDeDocumento<Resultado> {
  /** `<modulo>.<plural>` del dueño del archivo (`core.archivos.recurso_dueno`) y de la auditoría. */
  recurso: string;
  registroId: string;
  /**
   * Lee el registro dentro de la unidad de trabajo (con bloqueo cuando se va a guardar) y comprueba que admita el
   * documento. Devuelve el archivo que tiene ahora, o nulo.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  cargar(bloqueando: boolean): Promise<string | null>;
  /** Deja el archivo nuevo en el registro (el anterior ya no se usa). */
  poner(archivoId: string, documento: DocumentoGuardado): Promise<void>;
  /**
   * El archivo reemplazado sostiene algo (p. ej. una deducción): no se borra, queda desligado del registro y con su
   * dueño. La auditoría que da `describir` debe decir cuál era.
   */
  conservaElAnterior?: boolean;
  /** Qué documento es, para la auditoría (`anterior` lo recibe junto con `habiaArchivo`). */
  describir(): Record<string, unknown>;
  /** Lo que devuelve el caso de uso, ya con el archivo puesto. */
  resultado(): Promise<Resultado>;
}

export interface DependenciasDelAdjuntador {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: DocumentosProtegidos;
  auditoria: Auditoria;
}

/**
 * Guarda o reemplaza el documento (PDF o foto) de un registro. Va en tres tiempos para no retener una conexión
 * mientras qpdf revisa el PDF: (a) una unidad corta que falla rápido, (b) la revisión fuera de toda transacción y
 * (c) la unidad que bloquea el registro, guarda y borra el archivo anterior (salvo que el destino lo conserve). La auditoría `adjuntar` deja el documento
 * como estaba, con `habiaArchivo`.
 */
export class AdjuntadorDeDocumento {
  constructor(private readonly dependencias: DependenciasDelAdjuntador) {}

  /**
   * @throws RecursoNoEncontrado si el registro no existe o no se ve.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  async adjuntar<Resultado>(
    operador: Operador,
    archivo: { contenido: Buffer; nombre: string | null },
    destino: DestinoDeDocumento<Resultado>,
  ): Promise<Resultado> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => destino.cargar(false));
    const revisado = await documentos.revisar(operador, archivo.contenido, archivo.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await destino.cargar(true);
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: destino.recurso });
      await destino.poner(guardado.id, guardado);
      if (anterior && !destino.conservaElAnterior) await documentos.eliminar(anterior, destino.recurso);
      await this.dependencias.auditoria.registrar({
        recurso: destino.recurso,
        registroId: destino.registroId,
        accion: 'adjuntar',
        anterior: { ...destino.describir(), habiaArchivo: anterior !== null },
      });
      return destino.resultado();
    });
  }
}

const EXTENSIONES: Record<string, string> = { 'application/pdf': 'pdf', 'image/webp': 'webp' };

/**
 * Abre el documento de un registro, dentro de la unidad de trabajo de quien llama (el módulo dueño ya comprobó que el
 * operador ve el registro). El nombre lo arma el servidor.
 * @throws DocumentoAdjuntoInexistente si el registro no tiene archivo.
 */
export async function abrirDocumentoAdjunto(
  documentos: DocumentosProtegidos,
  datos: { archivoId: string | null; recurso: string; nombre: string; descripcion: string },
): Promise<DocumentoAdjuntoAbierto> {
  if (datos.archivoId === null) throw new DocumentoAdjuntoInexistente(datos.descripcion);
  const { tipoMime, tamanoBytes, contenido } = await documentos.abrir(datos.archivoId, datos.recurso);
  return { nombre: `${datos.nombre}.${EXTENSIONES[tipoMime] ?? 'bin'}`, tipoMime, tamanoBytes, contenido };
}
