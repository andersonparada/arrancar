import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConteoDto, FaltanteDelConteoDto, FichaDeConteoDto, FiltroDeConteos } from '../../dto/conteo.dto.js';
import { conteoExistente, type DependenciasDeConteos } from './dependencias-de-conteos.js';
import { diferenciaPendiente } from './diferencia-de-lote.js';
import { faltantesDelConteo } from './faltantes-del-conteo.js';

type Lectura = Pick<DependenciasDeConteos, 'unidadDeTrabajo' | 'consultas'>;

async function conLoQueFaltaPorAnotar(
  dependencias: Pick<DependenciasDeConteos, 'repositorio' | 'libro'>,
  ficha: FichaDeConteoDto,
): Promise<FichaDeConteoDto> {
  const conteo = await conteoExistente(dependencias.repositorio, ficha.id);
  const lineas: FichaDeConteoDto['lineas'] = [];
  for (const linea of ficha.lineas) {
    const { loteId, categoria, diferencia } = linea;
    if (!loteId || !diferencia) {
      lineas.push(linea);
      continue;
    }
    const clase = diferencia < 0 ? 'faltante' : 'sobrante';
    const porAnotar = await diferenciaPendiente(dependencias, conteo, { loteId, categoria, clase });
    lineas.push({ ...linea, porAnotar });
  }
  return { ...ficha, lineas };
}

export class ListarConteos {
  constructor(private readonly dependencias: Lectura) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeConteos): Promise<ConteoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerConteo {
  constructor(private readonly dependencias: Lectura & Pick<DependenciasDeConteos, 'repositorio' | 'libro'>) {}

  /**
   * La ficha; en un conteo cerrado, cada diferencia de un lote trae lo que falta por anotar.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, conteoId: string): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ficha = await consultas.obtener(conteoId);
      return ficha.estado === 'cerrado' ? conLoQueFaltaPorAnotar(this.dependencias, ficha) : ficha;
    });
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
