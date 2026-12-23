import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LaborDto, VistaDeLabores } from '../../dto/labor.dto.js';
import {
  formaExistente,
  laborExistente,
  laborVisible,
  RECURSO_DE_LABORES,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';

interface FormaQueCambia {
  laborId: string;
  formaId: string;
  vista: VistaDeLabores;
}

abstract class CambiarEstadoDeForma {
  protected abstract readonly activo: boolean;

  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, { laborId, formaId, vista }: FormaQueCambia): Promise<LaborDto> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await laborExistente(this.dependencias, laborId);
      const forma = await formaExistente(this.dependencias, { laborId, formaId });
      const anterior = await consultas.obtener(laborId);
      const activoAntes = forma.instantanea().activo;
      forma.cambiarEstado(this.activo);
      await labores.guardarForma(forma);
      await auditarCambioDeEstado(auditoria, {
        recurso: RECURSO_DE_LABORES,
        registroId: formaId,
        anterior,
        activoAntes,
        activoDespues: this.activo,
      });
      return laborVisible(this.dependencias, operador, { laborId, vista });
    });
  }
}

export class InactivarForma extends CambiarEstadoDeForma {
  protected readonly activo = false;
}

export class ReactivarForma extends CambiarEstadoDeForma {
  protected readonly activo = true;
}
