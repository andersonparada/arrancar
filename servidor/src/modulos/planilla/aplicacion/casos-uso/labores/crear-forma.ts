import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import type { LaborDto, SolicitudDeForma, VistaDeLabores } from '../../dto/labor.dto.js';
import { datosDeLaForma } from './datos-de-la-forma.js';
import { laborExistente, laborVisible, type DependenciasDeLabores } from './dependencias-de-labores.js';

interface FormaNueva {
  laborId: string;
  solicitud: SolicitudDeForma;
  vista: VistaDeLabores;
}

export class CrearForma {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * La primera forma activa de una labor queda como la propuesta.
   * @throws RecursoNoEncontrado, FormaDeLaborInvalida o RecursoDuplicado.
   */
  ejecutar(operador: Operador, { laborId, solicitud, vista }: FormaNueva): Promise<LaborDto> {
    const { unidadDeTrabajo, labores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await laborExistente(this.dependencias, laborId);
      const datos = await datosDeLaForma(this.dependencias, operador, { solicitud, actual: null });
      const hayPropuesta = (await labores.formasDe(labor.id)).some((f) => f.instantanea().predeterminada);
      const forma = FormaDeLabor.crear(
        { empresaId: Identificador.desde(operador.empresaId), laborId: labor.id },
        { ...datos, predeterminada: datos.predeterminada || !hayPropuesta },
      );
      if (datos.predeterminada) await labores.quitarPredeterminada(labor.id);
      await labores.agregarForma(forma);
      return laborVisible(this.dependencias, operador, { laborId, vista });
    });
  }
}
