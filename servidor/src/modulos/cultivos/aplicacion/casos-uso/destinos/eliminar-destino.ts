import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DestinoEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { destinoExistente, type DependenciasDeDestinos } from './dependencias-de-destinos.js';

export class EliminarDestino {
  constructor(private readonly dependencias: DependenciasDeDestinos) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws DestinoEnUso si otros registros lo usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, destinoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const destino = await destinoExistente(repositorio, destinoId);
      if (await repositorio.enUso(destino.id)) throw new DestinoEnUso();
      const anterior = await consultas.obtener(destinoId);
      await repositorio.eliminar(destino.id);
      await auditoria.registrar({ recurso: 'cultivos.destinos', registroId: destinoId, accion: 'eliminar', anterior });
    });
  }
}
