import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import { renglonDe, renglonLeido, type DependenciasDeRenglones } from './dependencias-de-renglones.js';

export class EliminarRenglon {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /** Queda en la auditoría del presupuesto. @throws PresupuestoNoEditable o RecursoNoEncontrado. */
  ejecutar(operador: Operador, ids: { presupuestoId: string; renglonId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, renglones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      (await presupuestoExistente(repositorio, ids.presupuestoId)).exigirBorrador();
      const renglon = await renglonDe(this.dependencias, ids);
      const anterior = await renglonLeido(this.dependencias, ids.presupuestoId, ids.renglonId);
      await renglones.eliminar(renglon);
      await auditoria.registrar({
        recurso: 'presupuestos.presupuestos',
        registroId: ids.presupuestoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
