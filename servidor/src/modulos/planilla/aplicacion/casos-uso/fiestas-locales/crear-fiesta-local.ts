import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FiestaLocal } from '../../../dominio/fiesta-local.js';
import { datosDeFiestaLocal } from '../../datos-de-fiesta-local.js';
import type { FiestaLocalDto, SolicitudDeFiestaLocal } from '../../dto/fiesta-local.dto.js';
import { exigirLocalidadActiva, type DependenciasDeFiestasLocales } from './dependencias-de-fiestas-locales.js';

export class CrearFiestaLocal {
  constructor(private readonly dependencias: DependenciasDeFiestasLocales) {}

  /**
   * @throws RecursoNoEncontrado si la localidad no existe o el operador no la ve.
   * @throws LocalidadInactiva si la localidad está inactiva.
   * @throws FiestaLocalInvalido si la fecha no corresponde a su repetición.
   * @throws RecursoDuplicado si la localidad ya tiene su fiesta anual o una fiesta en esa fecha.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeFiestaLocal): Promise<FiestaLocalDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const fiestaLocal = FiestaLocal.crear(Identificador.desde(operador.empresaId), datosDeFiestaLocal(solicitud));
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirLocalidadActiva(consultas, solicitud.localidadId);
      await repositorio.agregar(fiestaLocal);
      return consultas.obtener(fiestaLocal.id.valor);
    });
  }
}
