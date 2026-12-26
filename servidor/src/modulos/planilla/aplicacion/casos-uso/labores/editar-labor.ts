import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import type { LaborDto, SolicitudDeLabor, VistaDeLabores } from '../../dto/labor.dto.js';
import { datosDeLaLabor } from './datos-de-la-labor.js';
import { enlazarConCultivos } from './enlazar-con-cultivos.js';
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

  /** @throws RecursoNoEncontrado, LaborInvalida, RecursoDuplicado o LaborDeCultivosYaEnlazada. */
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
      const enlace = { laborId, tipoDeLaborId: solicitud.tipoDeLaborId };
      const enlazada = await enlazarConCultivos(this.dependencias, operador, enlace);
      const visible = await laborVisible(this.dependencias, operador, { laborId, vista });
      if (!enlazada) return visible;
      return { ...visible, diasSinSiembra: await this.dependencias.uso.diasSinSiembra(laborId) };
    });
  }
}
