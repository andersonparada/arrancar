import type { DocumentoAbierto } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { PartidaId } from '../../../dominio/partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Abre el documento de respaldo de una partida (`partidas.ver`); solo se sirve desde aquí, nunca por `/archivos`. */
export class AbrirRespaldoDePartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** @throws RecursoNoEncontrado si la partida no existe o no tiene archivo de respaldo. */
  ejecutar(operador: Operador, partidaId: string): Promise<DocumentoAbierto> {
    const { unidadDeTrabajo, partidas, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await partidas.buscar(Identificador.desde(partidaId) as PartidaId);
      if (!partida?.respaldoArchivoId) throw new RecursoNoEncontrado('El respaldo de la partida');
      return documentos.abrir(partida.respaldoArchivoId, RECURSO_DE_PARTIDAS);
    });
  }
}
