import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PlantacionDto, SolicitudDeEdicionDePlantacion } from '../../dto/plantacion.dto.js';
import {
  exigirVariedadDelCultivo,
  plantacionExistente,
  type DependenciasDePlantaciones,
} from './dependencias-de-plantaciones.js';

export class EditarPlantacion {
  constructor(private readonly dependencias: DependenciasDePlantaciones) {}

  /**
   * Cambia los datos descriptivos (variedad, plantas, distanciamiento y observaciones). El código, la localidad, el
   * cultivo, la siembra y las parcelas no cambian.
   * @throws RecursoNoEncontrado si la plantación o la variedad no existen o el operador no las ve.
   * @throws PlantacionInvalida o VariedadDeOtroCultivo si no cumple las reglas.
   */
  ejecutar(
    operador: Operador,
    entrada: { plantacionId: string; solicitud: SolicitudDeEdicionDePlantacion },
  ): Promise<PlantacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, referencias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const plantacion = await plantacionExistente(repositorio, entrada.plantacionId);
      await exigirVariedadDelCultivo(referencias, {
        variedadId: entrada.solicitud.variedadId,
        cultivoId: plantacion.instantanea().cultivoId,
      });
      plantacion.cambiarDatos(entrada.solicitud);
      await repositorio.guardar(plantacion);
      return consultas.obtener(entrada.plantacionId);
    });
  }
}
