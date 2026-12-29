import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import { auditarRenglonQuitado } from './auditar-renglon-quitado.js';
import { renglonDe, renglonLeido, type DependenciasDeRenglones } from './dependencias-de-renglones.js';

export class EliminarRenglon {
  constructor(private readonly dependencias: DependenciasDeRenglones) {}

  /** Queda en la auditoría. @throws PresupuestoNoEditable o RecursoNoEncontrado. */
  ejecutar(operador: Operador, ids: { presupuestoId: string; renglonId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, renglones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      (await presupuestoExistente(repositorio, ids.presupuestoId)).exigirBorrador();
      const renglon = await renglonDe(this.dependencias, ids);
      const anterior = await renglonLeido(this.dependencias, ids.presupuestoId, ids.renglonId);
      await renglones.eliminar(renglon);
      await auditarRenglonQuitado(auditoria, ids.presupuestoId, anterior);
    });
  }
}
