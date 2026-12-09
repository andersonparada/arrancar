import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnimalDto, CabezasPorCategoriaDto, FiltroDeAnimales } from '../../dto/animal.dto.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

type Necesarias = Pick<DependenciasDeAnimales, 'unidadDeTrabajo' | 'consultas'>;

/** Máximo de animales por página: el hato puede tener miles y el buscador se pide desde el celular. */
export const MAXIMO_POR_PAGINA = 1000;

/** Los animales que el operador ve (los de sus fincas), filtrados y ordenados por arete. */
export class ListarAnimales {
  constructor(private readonly dependencias: Necesarias) {}

  ejecutar(operador: Operador, filtro: FiltroDeAnimales = {}): Promise<AnimalDto[]> {
    const limite = Math.min(filtro.limite ?? MAXIMO_POR_PAGINA, MAXIMO_POR_PAGINA);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.consultas.listar({ estado: 'en_hato', ...filtro, limite }),
    );
  }

  /** Cuántas cabezas hay de cada categoría con los filtros del hato (sin paginar: cuenta todo el hato visible). */
  cabezasPorCategoria(operador: Operador, filtro: FiltroDeAnimales = {}): Promise<CabezasPorCategoriaDto[]> {
    const { limite: _limite, desplazamiento: _desplazamiento, ...sinPagina } = filtro;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.consultas.cabezasPorCategoria({ estado: 'en_hato', ...sinPagina }),
    );
  }

  /** Todo el hato en el hato, sin el límite de las páginas: es lo que se lleva el Excel (permiso `exportar`). */
  paraExcel(operador: Operador): Promise<AnimalDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.consultas.listar({ estado: 'en_hato' }),
    );
  }
}
