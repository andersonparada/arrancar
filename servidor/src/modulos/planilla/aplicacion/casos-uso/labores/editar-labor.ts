import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import type { LaborDto, SolicitudDeLabor, VistaDeLabores } from '../../dto/labor.dto.js';
import { datosDeLaLabor } from './datos-de-la-labor.js';
import {
  laborExistente,
  laborVisible,
  RECURSO_DE_LABORES,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';

interface CambioDeLabor {
  laborId: string;
  solicitud: SolicitudDeLabor;
  vista: VistaDeLabores;
}

export class EditarLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** @throws RecursoNoEncontrado, LaborInvalida o RecursoDuplicado. */
  ejecutar(operador: Operador, { laborId, solicitud, vista }: CambioDeLabor): Promise<LaborDto> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await laborExistente(this.dependencias, laborId);
      const antes = await consultas.obtener(laborId);
      const actual = labor.instantanea();
      labor.cambiarDatos(await datosDeLaLabor(this.dependencias, operador, { solicitud, actual }));
      await labores.guardar(labor);
      const despues = await consultas.obtener(laborId);
      await auditarEdicion(auditoria, { recurso: RECURSO_DE_LABORES, antes, despues });
      return laborVisible(this.dependencias, operador, { laborId, vista });
    });
  }
}
