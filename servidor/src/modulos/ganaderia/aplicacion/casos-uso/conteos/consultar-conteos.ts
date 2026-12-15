import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConteoDto, FaltanteDelConteoDto, FichaDeConteoDto, FiltroDeConteos } from '../../dto/conteo.dto.js';
import { conteoExistente, type DependenciasDeConteos } from './dependencias-de-conteos.js';
import { faltantesDelConteo } from './faltantes-del-conteo.js';

type Lectura = Pick<DependenciasDeConteos, 'unidadDeTrabajo' | 'consultas'>;

export class ListarConteos {
  constructor(private readonly dependencias: Lectura) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeConteos): Promise<ConteoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerConteo {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, conteoId: string): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(conteoId));
  }
}

export class ListarFaltantesDelConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Los animales que faltaron en un conteo cerrado por arete.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws ConteoSinCerrar si el conteo no está cerrado.
   */
  ejecutar(operador: Operador, conteoId: string): Promise<FaltanteDelConteoDto[]> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoExistente(repositorio, conteoId);
      conteo.exigirCerrado();
      return faltantesDelConteo(this.dependencias, conteo);
    });
  }
}
