import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { TipoDeLabor } from '../../../dominio/tipo-de-labor.js';
import { datosDeTipoDeLabor } from '../../datos-de-tipo-de-labor.js';
import type { TipoDeLaborDto, SolicitudDeTipoDeLabor } from '../../dto/tipo-de-labor.dto.js';
import type { DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

export class CrearTipoDeLabor {
  constructor(private readonly dependencias: DependenciasDeTiposDeLabor) {}

  /**
   * @throws TipoDeLaborInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeTipoDeLabor): Promise<TipoDeLaborDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const tipoDeLabor = TipoDeLabor.crear(Identificador.desde(operador.empresaId), datosDeTipoDeLabor(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultas.exigirReferencias(solicitud);
      await repositorio.agregar(tipoDeLabor);
      return consultas.obtener(tipoDeLabor.id.valor);
    });
  }
}
