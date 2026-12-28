import { AsuetoDeEmpresaUsado } from '../../../dominio/asueto-de-empresa.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { asuetoDeEmpresaExistente, type DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

export class EliminarAsuetoDeEmpresa {
  constructor(private readonly dependencias: DependenciasDeAsuetosDeEmpresa) {}

  /**
   * Queda en la auditoría con cómo estaba. El que ya pagó una planilla aprobada no se elimina: se inactiva.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad.
   * @throws AsuetoDeEmpresaUsado
   */
  ejecutar(operador: Operador, asuetoDeEmpresaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const asuetoDeEmpresa = await asuetoDeEmpresaExistente(repositorio, asuetoDeEmpresaId);
      const anterior = await consultas.obtener(asuetoDeEmpresaId);
      if (await consultas.usadoEnPlanilla(asuetoDeEmpresaId)) throw new AsuetoDeEmpresaUsado();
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
