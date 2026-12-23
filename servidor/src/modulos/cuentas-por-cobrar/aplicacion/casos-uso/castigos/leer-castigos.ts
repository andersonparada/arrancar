import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { entornoDelAviso, leerCastigo } from '../../apoyo/castigos/leer-castigo.js';
import { castigoDto, type CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { FiltroDeCastigos } from '../../puertos/puertos-de-castigos.js';

export interface PeticionDeLista {
  filtro: FiltroDeCastigos;
  paginacion: { pagina: number; limite: number };
}

/** La lista de castigos, con lo recuperado de cada uno. */
export class ListarCastigos extends CasoDeUsoConFuncion<PeticionDeLista, { filas: CastigoDto[]; total: number }> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { filtro, paginacion }: PeticionDeLista) {
    const { lecturas, castigos } = this.dependencias;
    const { filas, total } = await lecturas.listar(filtro, paginacion);
    const recuperaciones = await castigos.recuperaciones(filas.map(({ id }) => id));
    const entorno = await entornoDelAviso(this.dependencias, operador);
    return { filas: filas.map((fila) => castigoDto(fila, recuperaciones, entorno)), total };
  }
}

/** La ficha de un castigo. */
export class ObtenerCastigo extends CasoDeUsoConFuncion<string, CastigoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected correr(operador: Operador, id: string): Promise<CastigoDto> {
    return leerCastigo(this.dependencias, operador, id);
  }
}
