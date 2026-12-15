import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { asuetoDeEmpresaExistente, type DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

export class EliminarAsuetoDeEmpresa {
  constructor(private readonly dependencias: DependenciasDeAsuetosDeEmpresa) {}

  /**
   * Queda en la auditoría con cómo estaba. Todavía no hay planillas calculadas que usen el asueto; cuando existan
   * (PL-5) las que la usaron impiden eliminarla y queda inactivarla.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad.
   */
  ejecutar(operador: Operador, asuetoDeEmpresaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const asuetoDeEmpresa = await asuetoDeEmpresaExistente(repositorio, asuetoDeEmpresaId);
      const anterior = await consultas.obtener(asuetoDeEmpresaId);
      await repositorio.eliminar(asuetoDeEmpresa);
      await auditoria.registrar({
        recurso: 'planilla.asuetos-de-empresa',
        registroId: asuetoDeEmpresaId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
