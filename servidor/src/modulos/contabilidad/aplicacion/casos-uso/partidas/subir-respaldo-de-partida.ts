import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { cargarPartidaParaCambiar } from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** El archivo que se sube: lo que mandó el navegador (aún sin revisar) y el nombre con que lo mandó. */
export interface PedidoDeRespaldo {
  partidaId: string;
  contenido: Buffer;
  nombre: string | null;
}

/**
 * Guarda o reemplaza el documento de respaldo (PDF o foto) de un borrador (`partidas.crear`; C. Com. art. 381). Va en
 * tres tiempos para no retener una conexión mientras qpdf revisa el PDF: una unidad corta que falla rápido, la
 * revisión fuera de toda transacción y la unidad que bloquea la partida y guarda. Si ya había un archivo, se borra y la
 * auditoría `adjuntar` lo deja anotado.
 */
export class SubirRespaldoDePartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido si ya no es borrador, y los errores de PDF o de foto (400) o
   * RevisionDePdfSaturada (429) si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeRespaldo): Promise<PartidaDto> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      (await cargarPartidaParaCambiar(this.dependencias, pedido.partidaId)).exigirBorrador('adjuntar un respaldo a');
    });
    const revisado = await documentos.revisar(operador, pedido.contenido, pedido.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { partidas, consultas, auditoria } = this.dependencias;
      const partida = await cargarPartidaParaCambiar(this.dependencias, pedido.partidaId);
      const anterior = partida.respaldoArchivoId;
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_PARTIDAS });
      partida.ponerRespaldo(guardado.id);
      await partidas.guardar(partida);
      if (anterior) {
        await documentos.eliminar(anterior, RECURSO_DE_PARTIDAS);
        await auditoria.registrar({
          recurso: RECURSO_DE_PARTIDAS,
          registroId: pedido.partidaId,
          accion: 'adjuntar',
          anterior: { habiaArchivo: true },
        });
      }
      return consultas.obtener(pedido.partidaId);
    });
  }
}
