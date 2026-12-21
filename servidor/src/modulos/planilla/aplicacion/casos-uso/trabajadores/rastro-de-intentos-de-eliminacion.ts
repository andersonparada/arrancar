import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TrabajadorConRegistrosQueConservar } from '../../../dominio/errores-de-trabajador.js';
import { RECURSO_DE_PROTECCION } from '../proteccion-de-maternidad/dependencias-de-proteccion.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/**
 * Cada rechazo de eliminar una ficha con protección registrada deja su rastro en `core.auditoria` (recurso
 * `planilla.embarazo-y-lactancia`, acción `intento_de_eliminar`, una entrada por protección), aunque la eliminación se haya
 * deshecho. Va en una unidad de trabajo aparte, abierta después del rollback, y solo lleva a la persona, sin datos médicos.
 */
export class RastroDeIntentosDeEliminacion {
  constructor(private readonly dependencias: Pick<DependenciasDeTrabajadores, 'unidadDeTrabajo' | 'auditoria'>) {}

  /** Ejecuta la eliminación; si la rechaza una protección, anota el intento y vuelve a lanzar el mismo error. */
  async conRastro(operador: Operador, trabajadorId: string, eliminacion: () => Promise<void>): Promise<void> {
    try {
      await eliminacion();
    } catch (error) {
      if (error instanceof TrabajadorConRegistrosQueConservar && error.proteccionIds.length > 0) {
        await this.anotar(operador, trabajadorId, error.proteccionIds);
      }
      throw error;
    }
  }

  private async anotar(operador: Operador, trabajadorId: string, proteccionIds: string[]): Promise<void> {
    await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      for (const registroId of proteccionIds) {
        await this.dependencias.auditoria.registrar({
          recurso: RECURSO_DE_PROTECCION,
          registroId,
          accion: 'intento_de_eliminar',
          anterior: { trabajadorId },
        });
      }
    });
  }
}
