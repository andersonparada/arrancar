import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Variedad } from '../../../dominio/variedad.js';
import type { SolicitudDeVariedad, VariedadDto } from '../../dto/variedad.dto.js';
import type { DependenciasDeVariedades } from './dependencias-de-variedades.js';

interface NuevaVariedad {
  cultivoId: string;
  solicitud: SolicitudDeVariedad;
}

export class CrearVariedad {
  constructor(private readonly dependencias: DependenciasDeVariedades) {}

  /**
   * @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa.
   * @throws VariedadInvalida si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si el cultivo ya tiene una variedad con ese nombre.
   */
  async ejecutar(operador: Operador, { cultivoId, solicitud }: NuevaVariedad): Promise<VariedadDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const variedad = Variedad.crear(
      { empresaId: Identificador.desde(operador.empresaId), cultivoId: Identificador.desde(cultivoId) },
      solicitud,
    );
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultas.exigirCultivo(cultivoId);
      await repositorio.agregar(variedad);
      return consultas.obtener(cultivoId, variedad.id.valor);
    });
  }
}
