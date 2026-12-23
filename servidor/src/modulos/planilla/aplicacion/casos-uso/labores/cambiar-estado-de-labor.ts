import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LaborDto, VistaDeLabores } from '../../dto/labor.dto.js';
import {
  laborExistente,
  laborVisible,
  RECURSO_DE_LABORES,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';

interface LaborQueCambia {
  laborId: string;
  vista: VistaDeLabores;
}

abstract class CambiarEstadoDeLabor {
  protected abstract readonly activo: boolean;

  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, { laborId, vista }: LaborQueCambia): Promise<LaborDto> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await laborExistente(this.dependencias, laborId);
      const anterior = await consultas.obtener(laborId);
      labor.cambiarEstado(this.activo);
      await labores.guardar(labor);
      await auditarCambioDeEstado(auditoria, {
        recurso: RECURSO_DE_LABORES,
        registroId: laborId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: this.activo,
      });
      return laborVisible(this.dependencias, operador, { laborId, vista });
    });
  }
}

export class InactivarLabor extends CambiarEstadoDeLabor {
  protected readonly activo = false;
}

export class ReactivarLabor extends CambiarEstadoDeLabor {
  protected readonly activo = true;
}
