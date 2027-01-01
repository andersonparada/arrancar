import {
  abrirDocumentoAdjunto,
  AdjuntadorDeDocumento,
  type DestinoDeDocumento,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_FOTO_REPETIDA } from '../../../dominio/entrada-por-facturar.js';
import { FaltaElMotivoDeLaFoto } from '../../../dominio/errores-de-por-facturar.js';
import { FotoNoVisible } from './errores.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { EntradaPorFacturarDto } from '../../dto/entrada-por-facturar.dto.js';
import { entradaSegunLaVista, tomarEntrada } from './apoyo.js';
import { RECURSO_DE_ENTRADAS_POR_FACTURAR, type DependenciasDeEntradasPorFacturar } from './dependencias.js';

export interface FotoPorSubir {
  documentoId: string;
  contenido: Buffer;
  nombre: string | null;
  /** Obligatorio al reemplazar la foto que ya había. */
  motivo: string | null;
}

export class SubirFotoDelVale {
  private readonly adjuntador: AdjuntadorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {
    const { unidadDeTrabajo, documentosProtegidos, auditoria } = dependencias;
    this.adjuntador = new AdjuntadorDeDocumento({ unidadDeTrabajo, documentos: documentosProtegidos, auditoria });
  }

  /**
   * Pone o reemplaza la foto del vale; la anterior se conserva con su motivo. Avisa si la misma foto ya se usó.
   * @throws FaltaElMotivoDeLaFoto, DocumentoYaAnulado, RecursoNoEncontrado y lo del archivo.
   */
  async ejecutar(operador: Operador, foto: FotoPorSubir, vista: VistaDelKardex): Promise<EntradaPorFacturarDto> {
    const dto = await this.adjuntador.adjuntar(operador, foto, this.destino(foto));
    return entradaSegunLaVista(dto, vista);
  }

  private destino({ documentoId, motivo }: FotoPorSubir): DestinoDeDocumento<EntradaPorFacturarDto> {
    const avisos: string[] = [];
    let anterior: string | null = null;
    let entrada = { numero: 0, fecha: '' };
    return {
      recurso: RECURSO_DE_ENTRADAS_POR_FACTURAR,
      registroId: documentoId,
      conservaElAnterior: true,
      cargar: async () => {
        entrada = await this.cargar(documentoId);
        anterior = (await this.dependencias.entradas.fotoDe(documentoId))?.archivoId ?? null;
        if (anterior && !motivo?.trim()) throw new FaltaElMotivoDeLaFoto();
        return anterior;
      },
      poner: async (archivoId) => {
        const reemplazada = anterior ? { archivoId: anterior, motivo: motivo!.trim().slice(0, 300) } : null;
        await this.dependencias.entradas.ponerFoto(documentoId, { archivoId, reemplazada });
        if (await this.dependencias.entradas.fotoRepetida(archivoId)) avisos.push(AVISO_DE_FOTO_REPETIDA);
      },
      describir: () => ({ numero: entrada.numero, fecha: entrada.fecha, motivo }),
      resultado: async () => ({ ...(await this.dependencias.consultasPorFacturar.obtener(documentoId)), avisos }),
    };
  }

  private async cargar(documentoId: string) {
    const documento = await tomarEntrada(this.dependencias, documentoId);
    if (documento.estado === 'anulado') throw new DocumentoYaAnulado();
    return { numero: documento.numero, fecha: documento.fecha };
  }
}

export class AbrirFotoDelVale {
  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {}

  /**
   * La ven quienes ven costos y quien la subió: la foto enseña precios.
   * @throws FotoNoVisible, DocumentoAdjuntoInexistente, RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, documentoId: string, vista: VistaDelKardex): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, consultasPorFacturar, entradas, documentosProtegidos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const entrada = await consultasPorFacturar.obtener(documentoId);
      const foto = await entradas.fotoDe(documentoId);
      if (foto && !vista.verCostos && foto.subidaPor !== operador.usuarioId) throw new FotoNoVisible();
      return abrirDocumentoAdjunto(documentosProtegidos, {
        archivoId: foto?.archivoId ?? null,
        recurso: RECURSO_DE_ENTRADAS_POR_FACTURAR,
        nombre: `vale-${entrada.numero}`,
        descripcion: 'La foto del vale',
      });
    });
  }
}
