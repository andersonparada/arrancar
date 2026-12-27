import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LibroDeLoteDto } from '../../dto/movimiento-de-lote.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { libroDe } from './libro-del-lote.js';

export class ListarMovimientosDeLote {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /** @throws RecursoNoEncontrado si el lote no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, loteId: string): Promise<LibroDeLoteDto> {
    const { unidadDeTrabajo, lotes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await loteExistente(lotes, loteId);
      return libroDe(this.dependencias, loteId);
    });
  }
}
