import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

export class EliminarPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /**
   * Borra un borrador con sus renglones; queda en la auditoría cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws PresupuestoNoEditable si ya se aprobó.
   */
  ejecutar(operador: Operador, presupuestoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, presupuestoId);
      presupuesto.exigirBorrador();
      const anterior = await consultas.obtener(presupuestoId);
      await repositorio.eliminar(presupuesto);
      await auditoria.registrar({
        recurso: 'presupuestos.presupuestos',
        registroId: presupuestoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
