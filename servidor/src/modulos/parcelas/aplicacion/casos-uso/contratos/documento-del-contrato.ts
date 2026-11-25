import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Contrato } from '../../../dominio/contrato.js';
import { ContratoNoVigente } from '../../../dominio/errores-de-contrato.js';
import type { FichaDeContratoDto } from '../../dto/contrato.dto.js';
import { contratoExistente, RECURSO_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { fichaDelContrato } from './ficha-del-contrato.js';

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDeDocumentoDeContrato {
  contratoId: string;
  contenido: Buffer;
  nombre: string | null;
}

/** El documento del contrato como destino: se comprueba que el contrato se ve y que no está anulado. */
class DocumentoComoDestino implements DestinoDeDocumento<FichaDeContratoDto> {
  readonly recurso = RECURSO_DE_CONTRATOS;
  private contrato: Contrato | null = null;

  constructor(
    private readonly dependencias: DependenciasDeContratos,
    private readonly operador: Operador,
    readonly registroId: string,
  ) {}

  /** El contrato siempre se lee con su fila bloqueada (así lo carga `contratoExistente`). */
  async cargar(): Promise<string | null> {
    const contrato = await contratoExistente(this.dependencias.contratos, this.registroId);
    if (contrato.instantanea().estado === 'anulado') throw new ContratoNoVigente();
    this.contrato = contrato;
    return contrato.instantanea().archivoId;
  }

  async poner(archivoId: string): Promise<void> {
    if (!this.contrato) throw new Error('Se puso el documento antes de leer el contrato.');
    this.contrato.adjuntarDocumento(archivoId);
    await this.dependencias.contratos.guardar(this.contrato);
  }

  describir(): Record<string, unknown> {
    return { documento: 'contrato' };
  }

  resultado(): Promise<FichaDeContratoDto> {
    return fichaDelContrato(this.dependencias, this.operador, this.registroId);
  }
}

/**
 * Guarda o reemplaza el documento (PDF o foto) de un contrato vigente o terminado; el anterior se borra y la auditoría
 * `adjuntar` lo anota. Un contrato anulado (registrado por error) no recibe archivos.
 */
export class SubirDocumentoDeContrato {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeContratos) {
    this.adjuntador = new AdjuntadorDeDocumento(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws ContratoNoVigente si está anulado (qpdf ni se llama).
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  ejecutar(operador: Operador, { contratoId, contenido, nombre }: PedidoDeDocumentoDeContrato) {
    const destino = new DocumentoComoDestino(this.dependencias, operador, contratoId);
    return this.adjuntador.adjuntar(operador, { contenido, nombre }, destino);
  }
}

/** Abre el documento de un contrato (también terminado o anulado); solo se llega a él por aquí, con `contratos.ver`. */
export class AbrirDocumentoDeContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve; DocumentoAdjuntoInexistente si aún no tiene documento. */
  ejecutar(operador: Operador, contratoId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, consultasDeContratos, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contrato = await consultasDeContratos.obtener(contratoId);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: contrato.archivoId,
        recurso: RECURSO_DE_CONTRATOS,
        nombre: 'documento-del-contrato',
        descripcion: 'El documento del contrato',
      });
    });
  }
}
