import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { JornaleroEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { jornaleroExistente, type DependenciasDeJornaleros } from './dependencias-de-jornaleros.js';

export class EliminarJornalero {
  constructor(private readonly dependencias: DependenciasDeJornaleros) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws JornaleroEnUso si otros registros lo usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, jornaleroId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornalero = await jornaleroExistente(repositorio, jornaleroId);
      if (await repositorio.enUso(jornalero.id)) throw new JornaleroEnUso();
      const anterior = await consultas.obtener(jornaleroId);
      await repositorio.eliminar(jornalero.id);
      await auditoria.registrar({
        recurso: 'cultivos.jornaleros',
        registroId: jornaleroId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
