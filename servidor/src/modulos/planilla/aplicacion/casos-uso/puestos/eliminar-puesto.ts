import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { puestoExistente, RECURSO_DE_PUESTOS, type DependenciasDePuestos } from './dependencias-de-puestos.js';

export class EliminarPuesto {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePuestos,
      'unidadDeTrabajo' | 'repositorio' | 'consultas' | 'auditoria'
    >,
  ) {}

  /**
   * Solo sin condiciones: la llave foránea de `condiciones` (PL-3) es `no action` y la base lo rechaza como recurso en
   * uso; entonces solo queda inactivarlo. Queda en la auditoría permanente con el puesto completo, montos incluidos.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si una condición lo usa.
   */
  ejecutar(operador: Operador, puestoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const puesto = await puestoExistente(repositorio, puestoId);
      const anterior = await consultas.obtener(puestoId);
      await repositorio.eliminar(puesto);
      await auditoria.registrar({ recurso: RECURSO_DE_PUESTOS, registroId: puestoId, accion: 'eliminar', anterior });
    });
  }
}
