import { RecursoEnUso } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LoteConAnimales } from '../../../dominio/errores-de-lotes.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';
import { historiaDelLote } from './historia-del-lote.js';

export class EliminarLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LoteConAnimales si todavía tiene animales.
   * @throws RecursoEnUso si ya tiene historia (animales que pasaron, traslados o jornadas): se cierra, no se borra.
   */
  ejecutar(operador: Operador, loteId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, movimientos, registros, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lote = await loteExistente(repositorio, loteId);
      await movimientos.bloquear([loteId]);
      const { cabezas } = await historiaDelLote(this.dependencias, loteId);
      if (cabezas > 0)
        throw new LoteConAnimales(`El lote todavía tiene ${cabezas} cabezas: sáquelas antes de eliminarlo.`);
      if ((await movimientos.delLote(loteId)).length > 0)
        throw new RecursoEnUso('El lote ya tiene movimientos de cabezas: ciérrelo en vez de eliminarlo.');
      if ((await registros.delLote(loteId)).length > 0)
        throw new RecursoEnUso('El lote ya tiene registros diarios: ciérrelo en vez de eliminarlo.');
      const anterior = await consultas.ficha(loteId);
      await repositorio.eliminar(lote);
      await auditoria.registrar({ recurso: 'ganaderia.lotes', registroId: loteId, accion: 'eliminar', anterior });
    });
  }
}
