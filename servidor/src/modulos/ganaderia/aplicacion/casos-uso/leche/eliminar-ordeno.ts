import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ordenoExistente, type DependenciasDeOrdenos } from './dependencias-de-leche.js';
import { publicarLecheCorregida } from './eventos-de-leche.js';

export class EliminarOrdeno {
  constructor(private readonly dependencias: DependenciasDeOrdenos) {}

  /**
   * Elimina un ordeño capturado por error, con sus entregas; queda en la auditoría con cómo estaba (el ordeño con sus
   * entregas) y se anuncia como una corrección a nada.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha del ordeño cae dentro del cierre de Ganadería.
   */
  ejecutar(operador: Operador, ordenoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ordeno = await ordenoExistente(repositorio, ordenoId);
      const anterior = await consultas.obtenerOrdeno(ordenoId);
      await cierre.exigirAbierto(anterior.fecha);
      await repositorio.eliminar(ordeno);
      await auditoria.registrar({ recurso: 'ganaderia.leche', registroId: ordenoId, accion: 'eliminar', anterior });
      await publicarLecheCorregida(this.dependencias, operador, { anterior, nuevo: null });
    });
  }
}
