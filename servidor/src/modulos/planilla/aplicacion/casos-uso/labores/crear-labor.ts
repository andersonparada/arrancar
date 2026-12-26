import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Labor } from '../../../dominio/labor.js';
import type { LaborDto, SolicitudDeLabor, VistaDeLabores } from '../../dto/labor.dto.js';
import { datosDeLaLabor } from './datos-de-la-labor.js';
import { enlazarConCultivos } from './enlazar-con-cultivos.js';
import { laborVisible, type DependenciasDeLabores } from './dependencias-de-labores.js';

export class CrearLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * La labor nace sin formas de pago; se le agregan después.
   * @throws LaborInvalida o LaborDeCultivosYaEnlazada.
   * @throws RecursoDuplicado si la empresa ya tiene una labor con ese nombre.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeLabor, vista: VistaDeLabores): Promise<LaborDto> {
    const { unidadDeTrabajo, labores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const datos = await datosDeLaLabor(this.dependencias, operador, { solicitud, actual: null });
      const labor = Labor.crear(Identificador.desde(operador.empresaId), datos);
      await labores.agregar(labor);
      const { tipoDeLaborId } = solicitud;
      await enlazarConCultivos(this.dependencias, operador, { laborId: labor.id.valor, tipoDeLaborId });
      return laborVisible(this.dependencias, operador, { laborId: labor.id.valor, vista });
    });
  }
}
